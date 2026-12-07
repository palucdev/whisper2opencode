import type { SessionDirectorySource, ToolExecutionContext } from '../types/plugin-types.js';
import { convertAudioFile } from '../utils/audio.js';
import { resolveSessionDirectory } from '../utils/session-directory.js';

const MAX_AUDIO_CHANNELS = 2;

interface ConvertAudioToolInput {
  inputPath: string;
  outputPath?: string;
  format?: 'wav' | 'mp3' | 'ogg' | 'flac' | 'm4a' | 'pcmf32';
  sampleRate?: number;
  channels?: number;
  overwrite?: boolean;
}

export const createConvertAudioTool = (pluginContext: SessionDirectorySource) => ({
  name: 'convert_audio',
  description:
    'Convert audio or video files to a target audio format (.wav, .mp3, .ogg, .flac, .m4a, .pcmf32) using ffmpeg. Useful for extracting audio tracks from video files, normalizing sample rate/channels (e.g. 16kHz mono for speech recognition), or repairing incompatible containers.',
  input: {
    type: 'object',
    properties: {
      inputPath: { type: 'string', description: 'Path to the source audio or video file' },
      outputPath: {
        type: 'string',
        description: 'Optional output file path. Defaults to the input filename with the target format extension in the same directory.',
      },
      format: { type: 'string', enum: ['wav', 'mp3', 'ogg', 'flac', 'm4a', 'pcmf32'], description: "Target audio format (default: 'wav')" },
      sampleRate: { type: 'integer', minimum: 1, description: 'Target sample rate in Hz (default: 16000)' },
      channels: {
        type: 'integer',
        minimum: 1,
        maximum: MAX_AUDIO_CHANNELS,
        description: 'Number of audio channels: 1 for mono, 2 for stereo (default: 1)',
      },
      overwrite: { type: 'boolean', description: 'Whether to overwrite outputPath if it already exists (default: true)' },
    },
    required: ['inputPath'],
    additionalProperties: false,
  },
  async execute(input: unknown, context: ToolExecutionContext) {
    const toolArguments = input as ConvertAudioToolInput;
    const directory = await resolveSessionDirectory(pluginContext, context.sessionID);
    return {
      content: await convertAudioFile({
        inputPath: toolArguments.inputPath,
        outputPath: toolArguments.outputPath,
        format: toolArguments.format,
        sampleRate: toolArguments.sampleRate,
        channels: toolArguments.channels,
        overwrite: toolArguments.overwrite,
        directory,
      }),
    };
  },
});
