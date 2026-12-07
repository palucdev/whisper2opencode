import { createConvertAudioTool } from '../tools/convert-audio.js';
import { createDownloadWhisperTool } from '../tools/download-whisper-cpp.js';
import { createSaveTranscriptionTool } from '../tools/save-transcription.js';
import { createTranscribeTool } from '../tools/transcribe.js';
import type { ToolRegistrar } from '../types/plugin-types.js';

// Registers all four whisper2opencode tools in a single synchronous transform.
//
// Transform callbacks must stay synchronous and cheap: the tool definitions are
// built from plain in-memory factories, so no file access happens inside the
// callback.
export const registerTools = async (context: ToolRegistrar): Promise<void> => {
  await context.tool.transform((editor) => {
    editor.add(createTranscribeTool(context));
    editor.add(createConvertAudioTool(context));
    editor.add(createSaveTranscriptionTool(context));
    editor.add(createDownloadWhisperTool(context));
  });
};
