import { describe, expect, spyOn, test } from 'bun:test';
import type { Plugin } from '@opencode/plugin';

import WhisperPlugin from '../index.js';
import type { PermissionEvaluationEvent } from '../types/plugin-types.js';
import * as transcribeModule from '../utils/transcribe.js';
import type { CreatePluginContextOptions, PluginContextRecording } from './plugin-context.js';
import { createTestPluginContext } from './plugin-context.js';

const createEvaluation = (agent: string): PermissionEvaluationEvent =>
  ({ sessionID: 'session', action: 'transcribe', agent, resources: [], effect: 'allow' }) as unknown as PermissionEvaluationEvent;

const setupPlugin = async (options?: CreatePluginContextOptions): Promise<{ recording: PluginContextRecording; cleanup: unknown }> => {
  const consoleLogSpy = spyOn(console, 'log').mockImplementation(() => {});
  const context = createTestPluginContext(options);
  try {
    const cleanup = await WhisperPlugin.setup(context as unknown as Plugin.Context);
    return { recording: context.recording, cleanup };
  } finally {
    consoleLogSpy.mockRestore();
  }
};

describe('WhisperPlugin', () => {
  test('defines the whisper2opencode plugin with a stable id', () => {
    expect(WhisperPlugin.id).toBe('whisper2opencode');
    expect(typeof WhisperPlugin.setup).toBe('function');
  });

  test('setup registers tools, the transcriber agent, the transcribe command, and the transcription skill', async () => {
    const { recording, cleanup } = await setupPlugin();

    expect(recording.tools.map((tool) => tool.name)).toEqual(['transcribe', 'convert_audio', 'save_transcription', 'download_whisper_cpp']);

    const agent = recording.agents.get('transcriber');
    expect(agent?.mode).toBe('subagent');
    expect(agent?.permissions).toContainEqual({ action: 'shell', resource: '*', effect: 'deny' });
    expect(agent?.permissions).toContainEqual({ action: 'execute', resource: '*', effect: 'deny' });
    expect(agent?.permissions?.some((rule) => rule.action === 'bash')).toBe(false);

    expect(recording.commands.map((command) => command.name)).toEqual(['transcribe']);

    const skill = recording.skills.get('audio-video-transcription');
    expect(skill?.description).toContain('transcriber');
    expect(skill?.path).toContain('SKILL.md');

    expect(typeof cleanup).toBe('function');
  });

  test('setup enforces the transcribe restriction via the permission evaluate hook', async () => {
    const { recording } = await setupPlugin();

    expect(recording.permissionHooks).toHaveLength(1);
    const restrictedEvent = createEvaluation('build');
    await recording.permissionHooks[0]?.(restrictedEvent);
    expect(restrictedEvent.effect).toBe('deny');

    const transcriberEvent = createEvaluation('transcriber');
    await recording.permissionHooks[0]?.(transcriberEvent);
    expect(transcriberEvent.effect).toBe('allow');
  });

  test('setup skips the restriction when restrictTranscribeTool is disabled', async () => {
    const { recording } = await setupPlugin({ pluginOptions: { restrictTranscribeTool: false } });

    expect(recording.permissionHooks).toHaveLength(0);
  });

  test('the returned cleanup clears the transcription cache', async () => {
    const clearCacheSpy = spyOn(transcribeModule, 'clearTranscriptionCache');

    try {
      const { cleanup } = await setupPlugin();
      (cleanup as () => void)?.();

      expect(clearCacheSpy).toHaveBeenCalledTimes(1);
    } finally {
      clearCacheSpy.mockRestore();
    }
  });
});
