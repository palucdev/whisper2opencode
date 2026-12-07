import type { SessionDirectorySource, ToolExecutionContext } from '../types/plugin-types.js';
import { resolveSessionDirectory } from '../utils/session-directory.js';
import { transcribeAudioFile } from '../utils/transcribe.js';

interface TranscribeToolInput {
  filePath: string;
  language?: string;
  modelPath?: string;
}

export const createTranscribeTool = (pluginContext: SessionDirectorySource) => ({
  name: 'transcribe',
  description:
    'Transcribe audio, voice, or video files (.wav, .mp3, .m4a, .ogg, .flac, .webm, .mp4, .mkv, .mov, .avi, .pcmf32) into a timestamped list of spoken words ([HH:MM:SS.mmm --> HH:MM:SS.mmm] word) with file metadata (filename, file type, overall soundtrack duration) using whisper.cpp. For video files, automatically isolates the audio track before transcription. Always use this tool instead of read or bash when the user references an audio or video file. Run this tool once per file and search the returned transcript for words, phrases, or timestamps instead of transcribing the file multiple times.',
  input: {
    type: 'object',
    properties: {
      filePath: { type: 'string', description: 'Path to the audio or video file to transcribe' },
      language: { type: 'string', description: "Language code for transcription (default: 'en')" },
      modelPath: { type: 'string', description: 'Optional path to a local whisper.cpp GGML .bin model file' },
    },
    required: ['filePath'],
    additionalProperties: false,
  },
  async execute(input: unknown, context: ToolExecutionContext) {
    const toolArguments = input as TranscribeToolInput;
    const directory = await resolveSessionDirectory(pluginContext, context.sessionID);
    return {
      content: await transcribeAudioFile({
        filePath: toolArguments.filePath,
        language: toolArguments.language,
        modelPath: toolArguments.modelPath,
        directory,
      }),
    };
  },
});
