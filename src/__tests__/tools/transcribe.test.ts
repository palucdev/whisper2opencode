import { beforeEach, describe, expect, test } from 'bun:test';

import '../mock-ffmpeg.js';
import '../mock-whisper.js';

import { createTranscribeTool } from '../../tools/transcribe.js';
import { clearTranscriptionCache } from '../../utils/transcribe.js';
import { MOCK_AUDIO_PATH, MOCK_MODEL_PATH } from '../fixtures.js';
import { createTestExecutorContext, createTestPluginContext } from '../plugin-context.js';

// Other suites (utils/transcribe caching tests) may leave transcription cache entries behind,
// so each test starts from an empty cache to stay independent of test file execution order.
beforeEach(() => {
  clearTranscriptionCache();
});

describe('transcribe tool', () => {
  test('returns timestamped transcription output for audio files', async () => {
    const tool = createTranscribeTool(createTestPluginContext());
    const result = await tool.execute({ filePath: MOCK_AUDIO_PATH, language: 'en', modelPath: MOCK_MODEL_PATH }, createTestExecutorContext());

    expect(result.content).toStartWith('Filename: mock-audio.wav');
    expect(result.content).toContain('File type: audio/wav');
    expect(result.content).toContain('fellow');
  });

  test('rejects media files that do not exist', async () => {
    const tool = createTranscribeTool(createTestPluginContext());
    await expect(tool.execute({ filePath: 'missing.mp3' }, createTestExecutorContext())).rejects.toThrow(/not found/);
  });
});
