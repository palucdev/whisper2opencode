import { describe, expect, test } from 'bun:test';

import { getEnvironmentConfig } from '../../utils/environment-config.js';

describe('getEnvironmentConfig', () => {
  test('reads ffmpeg, whisper model path, and transcription timeout from the environment source', () => {
    expect(
      getEnvironmentConfig({ FFMPEG_PATH: '/usr/bin/ffmpeg', WHISPER_MODEL_PATH: '/models/model.bin', WHISPER_TRANSCRIBE_TIMEOUT_MS: '120000' }),
    ).toEqual({
      ffmpegPath: '/usr/bin/ffmpeg',
      whisperModelPath: '/models/model.bin',
      whisperTranscribeTimeoutMs: '120000',
    });
    expect(getEnvironmentConfig({})).toEqual({ ffmpegPath: undefined, whisperModelPath: undefined, whisperTranscribeTimeoutMs: undefined });
  });
});
