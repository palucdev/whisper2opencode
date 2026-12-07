import { createRequire } from 'node:module';
import path from 'node:path';
import type { TranscribeOptions, TranscriptionMediaResult } from '../types/whisper-types.js';
import { SAMPLE_RATE, decodeAudioToFloat32, getFileType, resolveMediaFile } from './audio.js';
import { resolveModelPath } from './model-resolver.js';
import { formatMsToTimestamp, formatWordLines } from './transcription-formatter.js';
import { loadWhisperFactory, runWhisperInference } from './whisper-session.js';
import { runWhisperInferenceInWorker } from './whisper-worker-runner.js';

export {
  TIMESTAMPED_WORD_LINE_REGEX,
  TRANSCRIPTION_METADATA_REGEX,
  formatTranscriptionWithMetadata,
  stripTranscriptionMetadata,
} from './transcription-formatter.js';

export { saveTranscriptionFile } from './transcription-saver.js';

// Re-exported from whisper-session.ts (where the session core now lives) so the existing public
// import path (utils/transcribe.js) and its tests stay untouched.
export { loadWhisperFactory } from './whisper-session.js';

const require = createRequire(import.meta.url);

const MILLISECONDS_PER_SECOND = 1000;
const DURATION_DECIMAL_PLACES = 2;

export const MAX_TRANSCRIPTION_CACHE_SIZE = 50;

const transcriptionCache = new Map<string, TranscriptionMediaResult>();

export function clearTranscriptionCache(): void {
  transcriptionCache.clear();
}

const getCachedTranscription = (cacheKey: string): TranscriptionMediaResult | undefined => {
  const cached = transcriptionCache.get(cacheKey);
  if (!cached) {
    return undefined;
  }
  transcriptionCache.delete(cacheKey);
  transcriptionCache.set(cacheKey, cached);
  return cached;
};

const setCachedTranscription = (cacheKey: string, result: TranscriptionMediaResult): void => {
  if (transcriptionCache.has(cacheKey)) {
    transcriptionCache.delete(cacheKey);
  } else if (transcriptionCache.size >= MAX_TRANSCRIPTION_CACHE_SIZE) {
    const oldestKey = transcriptionCache.keys().next().value;
    if (oldestKey !== undefined) {
      transcriptionCache.delete(oldestKey);
    }
  }
  transcriptionCache.set(cacheKey, result);
};

export async function transcribeAudioFile(options: TranscribeOptions): Promise<string> {
  const baseDirectory = options.directory ?? process.cwd();
  const { resolvedPath: resolvedInputPath, stat } = await resolveMediaFile(options.filePath, baseDirectory, 'filePath');
  const resolvedModelPath = await resolveModelPath(options.modelPath, baseDirectory);
  const language = options.language?.trim() || 'en';
  const cacheKey = `${resolvedInputPath}:${stat.mtimeMs}:${stat.size}:${language}:${resolvedModelPath}`;

  let result = getCachedTranscription(cacheKey);
  if (!result) {
    const pcm = await decodeAudioToFloat32(resolvedInputPath);
    const durationMs = Math.round((pcm.length / SAMPLE_RATE) * MILLISECONDS_PER_SECOND);

    // options.whisperFactory is the documented in-process override seam (TranscribeOptions): function
    // values cannot cross a worker boundary, so overrides run in-process. Production — the tool never
    // passes a factory — always runs inference in a worker thread so the server event loop never blocks.
    const segments =
      options.whisperFactory === undefined
        ? await runWhisperInferenceInWorker({ modelPath: resolvedModelPath, pcm, language, targetDirectory: baseDirectory })
        : await runWhisperInference({
            whisperFactory: loadWhisperFactory(options.whisperFactory, require, baseDirectory),
            modelData: Buffer.from(await Bun.file(resolvedModelPath).arrayBuffer()),
            pcm,
            language,
            resolvedModelPath,
          });

    result = { segments, durationMs };
    setCachedTranscription(cacheKey, result);
  }

  const clampedDurationMs = Math.max(0, Math.round(result.durationMs));
  const secondsString = (clampedDurationMs / MILLISECONDS_PER_SECOND).toFixed(DURATION_DECIMAL_PLACES);
  const headerLines = [
    `Filename: ${path.basename(resolvedInputPath)}`,
    `File type: ${getFileType(resolvedInputPath)}`,
    `Duration: ${formatMsToTimestamp(clampedDurationMs)} (${secondsString}s)`,
  ];
  const wordLines = formatWordLines(result.segments);

  return wordLines.length > 0 ? `${headerLines.join('\n')}\n\n${wordLines.join('\n')}` : headerLines.join('\n');
}
