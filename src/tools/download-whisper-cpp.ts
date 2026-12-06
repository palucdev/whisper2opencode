import type { SessionDirectorySource, ToolExecutionContext } from '../types/plugin-types.js';
import { downloadWhisperSetup } from '../utils/download-whisper.js';
import { resolveSessionDirectory } from '../utils/session-directory.js';

interface DownloadWhisperToolInput {
  modelName?: string;
  skipModel?: boolean;
  directory?: string;
}

export const createDownloadWhisperTool = (pluginContext: SessionDirectorySource) => ({
  name: 'download_whisper_cpp',
  description:
    'Download and set up whisper.cpp and speech recognition models for the current environment. Automatically installs the whisper.cpp package via bun and downloads the default GGML speech model into cache. Use this tool whenever transcription fails because whisper.cpp is missing, not found, or could not be loaded in your environment.',
  input: {
    type: 'object',
    properties: {
      modelName: {
        type: 'string',
        description:
          "GGML model name to download into cache (default: 'base.en', options include 'tiny.en', 'tiny', 'base.en', 'base', 'small.en', 'small')",
      },
      skipModel: { type: 'boolean', description: 'Whether to skip downloading the GGML speech model (default: false)' },
      directory: { type: 'string', description: 'Target directory for installation (default: current working directory)' },
    },
    required: [],
    additionalProperties: false,
  },
  async execute(input: unknown, context: ToolExecutionContext) {
    const toolArguments = input as DownloadWhisperToolInput;
    const directory = toolArguments.directory ?? (await resolveSessionDirectory(pluginContext, context.sessionID));
    const result = await downloadWhisperSetup({
      modelName: toolArguments.modelName,
      skipModel: toolArguments.skipModel,
      directory,
    });
    return { content: result.summary };
  },
});
