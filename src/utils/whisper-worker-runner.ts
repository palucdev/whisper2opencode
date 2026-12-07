import { Worker } from 'node:worker_threads';
import type { TranscriptionSegment } from '../types/whisper-types.js';
import { getEnvironmentConfig } from './environment-config.js';

// Main-thread runner that executes whisper.cpp inference in a node:worker_threads worker
// (see src/workers/whisper-worker.ts for the worker entry). CPU-bound WASM inference must never
// run on the OpenCode server thread: a synchronous whisper.full_default() call blocks the event
// loop, stalls every session on the server, and triggers supervisor restarts. The main thread only
// orchestrates here: post the job (transferring the PCM buffer, no copy), await done/error, and
// always terminate the worker.

export interface WhisperWorkerJob {
  modelPath: string;
  pcm: ArrayBuffer;
  language: string;
  targetDirectory: string;
}

export type WhisperWorkerResult = { type: 'done'; segments: TranscriptionSegment[] } | { type: 'error'; message: string };

// Hard ceiling on a single inference job. Bounds a runaway worker even when the calling client
// abandons the tool call, and bounds any leaked CPU to one job instead of a retry storm.
export const DEFAULT_WHISPER_TRANSCRIBE_TIMEOUT_MS = 600_000;

const MILLISECONDS_PER_SECOND = 1000;

const resolveTimeoutMs = (): number => {
  const configured = Number(getEnvironmentConfig().whisperTranscribeTimeoutMs);
  return Number.isFinite(configured) && configured > 0 ? configured : DEFAULT_WHISPER_TRANSCRIBE_TIMEOUT_MS;
};

// ffmpeg-decoded samples may be a Float32Array view into a larger buffer; transfer an exact-sized
// ArrayBuffer so the worker can reconstruct the samples with new Float32Array(job.pcm). Node
// Buffers always wrap a plain ArrayBuffer, never a SharedArrayBuffer, so the cast is safe.
const toTransferablePcm = (pcm: Float32Array): ArrayBuffer =>
  pcm.byteOffset === 0 && pcm.byteLength === pcm.buffer.byteLength ? (pcm.buffer as ArrayBuffer) : new Float32Array(pcm).buffer;

const formatTimeoutError = (timeoutMs: number): string =>
  `whisper.cpp transcription timed out after ${Math.round(timeoutMs / MILLISECONDS_PER_SECOND)}s of inference. Hint: The GGML model is likely too slow ` +
  "for this machine or the audio is very long. Retry with a smaller model (e.g. 'tiny.en' for English, 'tiny' multilingual) via the 'modelPath' argument " +
  'or the download_whisper_cpp tool, or raise the limit with the WHISPER_TRANSCRIBE_TIMEOUT_MS environment variable.';

interface WorkerExecutionPlan {
  job: WhisperWorkerJob;
  timeoutMs: number;
}

const awaitWorkerSegments = (worker: Worker, plan: WorkerExecutionPlan): Promise<TranscriptionSegment[]> =>
  new Promise<TranscriptionSegment[]>((resolve, reject) => {
    const timeout = setTimeout(() => {
      void worker.terminate();
      reject(new Error(formatTimeoutError(plan.timeoutMs)));
    }, plan.timeoutMs);
    const finish = (complete: () => void): void => {
      clearTimeout(timeout);
      complete();
    };

    worker.once('message', (result: WhisperWorkerResult) => {
      if (result.type === 'done') {
        finish(() => resolve(result.segments));
        return;
      }
      finish(() => reject(new Error(result.message)));
    });
    worker.once('error', (error: Error) => {
      finish(() => reject(new Error(`whisper worker thread failed: ${error.message}`)));
    });
    worker.once('exit', (code: number) => {
      if (code !== 0) {
        finish(() => reject(new Error('whisper worker exited before reporting a result.')));
      }
    });

    try {
      worker.postMessage(plan.job, [plan.job.pcm]);
    } catch (error) {
      finish(() => reject(error instanceof Error ? error : new Error(String(error))));
    }
  });

export const runWhisperInferenceInWorker = async (job: {
  modelPath: string;
  pcm: Float32Array;
  language: string;
  targetDirectory: string;
}): Promise<TranscriptionSegment[]> => {
  const worker = new Worker(new URL('../workers/whisper-worker.js', import.meta.url));
  try {
    const pcmBuffer = toTransferablePcm(job.pcm);
    return await awaitWorkerSegments(worker, {
      job: { modelPath: job.modelPath, pcm: pcmBuffer, language: job.language, targetDirectory: job.targetDirectory },
      timeoutMs: resolveTimeoutMs(),
    });
  } finally {
    // Always reap the worker: after done/error/timeout this is a no-op cleanup; on a rejected
    // timeout it kills the runaway inference thread.
    void worker.terminate();
  }
};
