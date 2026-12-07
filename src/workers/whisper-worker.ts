import { parentPort } from 'node:worker_threads';
import type { WhisperWorkerJob, WhisperWorkerResult } from '../utils/whisper-worker-runner.js';
import { loadWhisperFactory, runWhisperInference } from '../utils/whisper-session.js';

// Worker-thread entry for whisper.cpp inference; spawned by utils/whisper-worker-runner.ts.
// Receives { modelPath, pcm, language, targetDirectory }, loads the whisper.cpp factory in this
// thread (whisper.cpp installed in the session directory is picked up via targetDirectory, exactly
// like the previous in-process path), reads the model file itself so the ~148 MB default model
// never crosses threads or occupies main-thread memory, runs the session, frees the instance, and
// posts { type: 'done', segments } or { type: 'error', message } with the same hint-rich errors
// the in-process path produced.

// Captured once so the null check narrows for every closure below (the imported parentPort
// binding itself is typed nullable and cannot be narrowed across function boundaries).
const port = parentPort;

if (!port) {
  throw new Error('whisper-worker must be spawned as a node:worker_threads worker');
}

const postResult = (result: WhisperWorkerResult): void => {
  port.postMessage(result);
};

const handleJob = async (job: WhisperWorkerJob): Promise<void> => {
  try {
    const whisperFactory = loadWhisperFactory({ targetDirectory: job.targetDirectory });
    const modelData = Buffer.from(await Bun.file(job.modelPath).arrayBuffer());
    const segments = await runWhisperInference({
      whisperFactory,
      modelData,
      pcm: new Float32Array(job.pcm),
      language: job.language,
      resolvedModelPath: job.modelPath,
    });
    postResult({ type: 'done', segments });
  } catch (error) {
    postResult({ type: 'error', message: error instanceof Error ? error.message : String(error) });
  }
};

port.on('message', (job: WhisperWorkerJob) => {
  void handleJob(job);
});
