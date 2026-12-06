import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test';
import fs from 'node:fs';
import path from 'node:path';

import { createDownloadWhisperTool } from '../../tools/download-whisper-cpp.js';
import type { DownloadWhisperOptions } from '../../types/whisper-types.js';
import * as downloadWhisperModule from '../../utils/download-whisper.js';
import { createTestExecutorContext, createTestPluginContext } from '../plugin-context.js';

const TEST_ROOT = path.join(process.cwd(), 'node_modules', '.test-scratch', 'tool-download-whisper-cpp');

const mockSetup = (capture: (options: DownloadWhisperOptions) => void) =>
  spyOn(downloadWhisperModule, 'downloadWhisperSetup').mockImplementation((options) => {
    const resolvedOptions = options ?? {};
    capture(resolvedOptions);
    return Promise.resolve({
      directory: resolvedOptions.directory ?? '',
      packageStatus: 'installed',
      summary: 'Mock setup completed successfully.',
    });
  });

beforeEach(() => {
  fs.rmSync(TEST_ROOT, { recursive: true, force: true });
  fs.mkdirSync(TEST_ROOT, { recursive: true });
});

afterEach(() => {
  fs.rmSync(TEST_ROOT, { recursive: true, force: true });
});

describe('download_whisper_cpp tool', () => {
  test('exposes setup arguments in its JSON Schema input', () => {
    const tool = createDownloadWhisperTool(createTestPluginContext());
    const properties = (tool.input.properties ?? {}) as Record<string, unknown>;

    expect(properties.modelName).toBeDefined();
    expect(properties.skipModel).toBeDefined();
    expect(properties.directory).toBeDefined();
  });

  test('passes explicit options to downloadWhisperSetup', async () => {
    let capturedOptions: DownloadWhisperOptions | undefined;
    const setupSpy = mockSetup((options) => (capturedOptions = options));

    try {
      const tool = createDownloadWhisperTool(createTestPluginContext({ directory: TEST_ROOT }));
      const customDirectory = path.join(TEST_ROOT, 'custom-workspace');
      const result = await tool.execute({ modelName: 'tiny.en', skipModel: true, directory: customDirectory }, createTestExecutorContext());

      expect(result.content).toBe('Mock setup completed successfully.');
      expect(capturedOptions).toMatchObject({
        modelName: 'tiny.en',
        skipModel: true,
        directory: customDirectory,
      });
    } finally {
      setupSpy.mockRestore();
    }
  });

  test('defaults the directory to the session working directory', async () => {
    let capturedOptions: DownloadWhisperOptions | undefined;
    const setupSpy = mockSetup((options) => (capturedOptions = options));

    try {
      const tool = createDownloadWhisperTool(createTestPluginContext({ directory: TEST_ROOT }));
      await tool.execute({}, createTestExecutorContext());
      expect(capturedOptions?.directory).toBe(TEST_ROOT);
    } finally {
      setupSpy.mockRestore();
    }
  });
});
