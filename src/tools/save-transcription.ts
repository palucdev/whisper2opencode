import type { SessionDirectorySource, ToolExecutionContext } from '../types/plugin-types.js';
import { resolveSessionDirectory } from '../utils/session-directory.js';
import { saveTranscriptionFile } from '../utils/transcribe.js';

interface SaveTranscriptionToolInput {
  filePath: string;
  sourceFile?: string;
  duration?: string;
  content: string;
}

export const createSaveTranscriptionTool = (pluginContext: SessionDirectorySource) => ({
  name: 'save_transcription',
  description:
    'Save a transcription text file (.txt) to the filesystem within the current working directory. Prepends a YAML frontmatter metadata header (--- source_file and duration ---) at the beginning of the file, clearly separated by a blank line from the sequence of timestamped words ([HH:MM:SS.mmm --> HH:MM:SS.mmm] word, one word per row) so transcript consumers can easily parse or strip it automatically. Only creates new .txt files inside the working directory; refuses to save if the target file already exists, and never modifies, overwrites, or deletes existing files or creates non-.txt files.',
  input: {
    type: 'object',
    properties: {
      filePath: {
        type: 'string',
        description:
          "Relative path within the working directory for the new transcription .txt file (e.g. 'jfk.txt' or 'transcripts/jfk.transcription.txt'). Automatically appends '.txt' if no extension is given.",
      },
      sourceFile: {
        type: 'string',
        description:
          "Name of the source audio or video file (e.g. 'jfk.wav' or 'interview.mp4') to write into the metadata header at the beginning of the transcript file.",
      },
      duration: {
        type: 'string',
        description:
          "Duration of the source audio or video (e.g. '00:00:11.000 (11.00s)') to write into the metadata header at the beginning of the transcript file.",
      },
      content: {
        type: 'string',
        description:
          'Non-empty sequence of timestamped words to save to the .txt file, with one "[HH:MM:SS.mmm --> HH:MM:SS.mmm] word" entry per row (as returned by the transcribe tool). May also include the leading --- metadata --- header block or raw transcribe header.',
      },
    },
    required: ['filePath', 'content'],
    additionalProperties: false,
  },
  async execute(input: unknown, context: ToolExecutionContext) {
    const toolArguments = input as SaveTranscriptionToolInput;
    const directory = await resolveSessionDirectory(pluginContext, context.sessionID);
    return {
      content: await saveTranscriptionFile({
        filePath: toolArguments.filePath,
        content: toolArguments.content,
        sourceFile: toolArguments.sourceFile,
        duration: toolArguments.duration,
        directory,
      }),
    };
  },
});
