import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import fs from 'node:fs';
import path from 'node:path';

import { createSaveTranscriptionTool } from '../../tools/save-transcription.js';
import { createTestExecutorContext, createTestPluginContext } from '../plugin-context.js';

const TEST_ROOT = path.join(process.cwd(), 'node_modules', '.test-scratch', 'tool-save-transcription');
const BODY = '[00:00:00.000 --> 00:00:00.500] Hello\n[00:00:00.500 --> 00:00:01.000] world';

beforeEach(() => {
  fs.rmSync(TEST_ROOT, { recursive: true, force: true });
  fs.mkdirSync(TEST_ROOT, { recursive: true });
});

afterEach(() => {
  fs.rmSync(TEST_ROOT, { recursive: true, force: true });
});

describe('save_transcription tool', () => {
  test('saves a transcription file inside the session working directory', async () => {
    const tool = createSaveTranscriptionTool(createTestPluginContext({ directory: TEST_ROOT }));
    const result = await tool.execute(
      {
        filePath: 'notes',
        sourceFile: 'jfk.wav',
        duration: '00:00:01.000 (1.00s)',
        content: BODY,
      },
      createTestExecutorContext(),
    );

    const expectedPath = path.join(TEST_ROOT, 'notes.txt');
    expect(result.content).toBe(expectedPath);
    expect(fs.readFileSync(expectedPath, 'utf8')).toBe('---\nsource_file: jfk.wav\nduration: 00:00:01.000 (1.00s)\n---\n\n' + BODY);
  });
});
