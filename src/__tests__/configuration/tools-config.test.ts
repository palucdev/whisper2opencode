import { describe, expect, test } from 'bun:test';

import { registerTools } from '../../configuration/tools-config.js';
import { createTestPluginContext } from '../plugin-context.js';

describe('registerTools', () => {
  test('registers all four whisper2opencode tools in one transform', async () => {
    const context = createTestPluginContext();
    await registerTools(context);

    expect(context.recording.tools.map((tool) => tool.name)).toEqual(['transcribe', 'convert_audio', 'save_transcription', 'download_whisper_cpp']);
  });

  test('preserves the model-facing tool descriptions and schemas', async () => {
    const context = createTestPluginContext();
    await registerTools(context);
    const tools = context.recording.tools;

    expect(tools.find((tool) => tool.name === 'transcribe')?.description).toContain('timestamped list of spoken words');
    expect(tools.find((tool) => tool.name === 'convert_audio')?.description).toContain('Convert audio or video files');
    expect(tools.find((tool) => tool.name === 'save_transcription')?.description).toContain('YAML frontmatter metadata header');
    expect(tools.find((tool) => tool.name === 'download_whisper_cpp')?.description).toContain('Download and set up whisper.cpp');

    const transcribeInput = tools.find((tool) => tool.name === 'transcribe')?.input as { required?: string[] };
    expect(transcribeInput.required).toEqual(['filePath']);
  });
});
