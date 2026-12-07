import { afterAll, describe, expect, mock, test } from 'bun:test';
import fs from 'node:fs';
import path from 'node:path';

import type { TranscribeOptions } from '../../types/whisper-types.js';
import { FIXTURES_DIR, MOCK_AUDIO_PATH, MOCK_MODEL_PATH } from '../fixtures.js';
import { createTestExecutorContext, createTestPluginContext } from '../plugin-context.js';

// Snapshot the real module exports BEFORE registering the mock: bun's mock.module swaps export
// slots in place and is not undone by mock.restore(), so the real exports must be captured now and
// re-registered in afterAll to keep later suites (utils/transcribe.test.ts) on the real module.
const realTranscribeModule = await import('../../utils/transcribe.js');
const realExports = { ...realTranscribeModule };

// The success path is stubbed at the util boundary (the same mock.module technique the repo already
// uses for whisper.cpp and ffmpeg): mock.module does not propagate into worker threads, so this
// suite stays focused on tool wiring — argument passthrough, session-directory handling, content
// return.
const STUBBED_TRANSCRIPTION_OUTPUT = [
  'Filename: mock-audio.wav',
  'File type: audio/wav',
  'Duration: 00:00:01.000 (1.00s)',
  '',
  '[00:00:00.000 --> 00:00:00.500] And',
  '[00:00:00.500 --> 00:00:01.000] fellow',
].join('\n');

const transcribeAudioFileStub = mock(async (options: TranscribeOptions): Promise<string> => {
  const directory = options.directory ?? process.cwd();
  const resolvedPath = path.isAbsolute(options.filePath) ? options.filePath : path.resolve(directory, options.filePath);
  // Missing files fall through to the real util, which rejects during media resolution before any
  // worker spawns; existing files return the canned transcription output.
  return fs.existsSync(resolvedPath) ? STUBBED_TRANSCRIPTION_OUTPUT : realExports.transcribeAudioFile(options);
});

await mock.module('../../utils/transcribe.js', () => ({ ...realExports, transcribeAudioFile: transcribeAudioFileStub }));

// Import the tool only after mock.module so it binds to the mocked util.
const { createTranscribeTool } = await import('../../tools/transcribe.js');

afterAll(() => {
  // Restore the real module for test files that run after this one (bun does not reset module
  // mocks between files; re-registering the snapshot does).
  mock.module('../../utils/transcribe.js', () => ({ ...realExports }));
});

describe('transcribe tool', () => {
  test('returns timestamped transcription output for audio files', async () => {
    const tool = createTranscribeTool(createTestPluginContext());
    const result = await tool.execute({ filePath: MOCK_AUDIO_PATH, language: 'en', modelPath: MOCK_MODEL_PATH }, createTestExecutorContext());

    expect(result.content).toStartWith('Filename: mock-audio.wav');
    expect(result.content).toContain('File type: audio/wav');
    expect(result.content).toContain('fellow');
    expect(transcribeAudioFileStub).toHaveBeenCalledWith({
      filePath: MOCK_AUDIO_PATH,
      language: 'en',
      modelPath: MOCK_MODEL_PATH,
      directory: FIXTURES_DIR,
    });
  });

  test('rejects media files that do not exist', async () => {
    const tool = createTranscribeTool(createTestPluginContext());
    await expect(tool.execute({ filePath: 'missing.mp3' }, createTestExecutorContext())).rejects.toThrow(/not found/);
  });
});
