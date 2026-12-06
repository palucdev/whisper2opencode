import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import fs from 'node:fs';
import path from 'node:path';

import '../mock-ffmpeg.js';
import { mockFfmpegState } from '../mock-ffmpeg.js';

import { createConvertAudioTool } from '../../tools/convert-audio.js';
import { MOCK_AUDIO_PATH } from '../fixtures.js';
import { createTestExecutorContext, createTestPluginContext } from '../plugin-context.js';

const TEST_ROOT = path.join(process.cwd(), 'node_modules', '.test-scratch', 'tool-convert-audio');

beforeEach(() => {
  mockFfmpegState.reset();
  fs.rmSync(TEST_ROOT, { recursive: true, force: true });
  fs.mkdirSync(TEST_ROOT, { recursive: true });
});

afterEach(() => {
  fs.rmSync(TEST_ROOT, { recursive: true, force: true });
});

describe('convert_audio tool', () => {
  test('converts media using tool arguments and the session working directory', async () => {
    const tool = createConvertAudioTool(createTestPluginContext({ directory: TEST_ROOT }));
    const convertedPath = path.join(TEST_ROOT, 'converted.pcmf32');
    const result = await tool.execute(
      {
        inputPath: MOCK_AUDIO_PATH,
        outputPath: 'converted.pcmf32',
        format: 'pcmf32',
        sampleRate: 16_000,
        channels: 1,
        overwrite: true,
      },
      createTestExecutorContext(),
    );

    expect(result.content).toBe(convertedPath);
    expect(fs.existsSync(convertedPath)).toBe(true);
  });

  test('rejects missing input files', async () => {
    const tool = createConvertAudioTool(createTestPluginContext({ directory: TEST_ROOT }));
    await expect(tool.execute({ inputPath: path.join(TEST_ROOT, 'missing.mp4'), format: 'wav' }, createTestExecutorContext())).rejects.toThrow(
      /not found/,
    );
  });
});
