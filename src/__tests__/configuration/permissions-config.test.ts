import { describe, expect, test } from 'bun:test';

import { registerPermissions } from '../../configuration/permissions-config.js';
import type { PermissionEvaluationEvent } from '../../types/plugin-types.js';
import { createTestPluginContext } from '../plugin-context.js';

const createEvaluation = (overrides: { action?: string; agent?: string } = {}): PermissionEvaluationEvent =>
  ({
    sessionID: 'test-session',
    action: overrides.action ?? 'transcribe',
    agent: overrides.agent,
    resources: [],
    effect: 'allow',
    ...overrides,
  }) as unknown as PermissionEvaluationEvent;

describe('registerPermissions', () => {
  test('registers the evaluate hook by default', async () => {
    const context = createTestPluginContext();
    await registerPermissions(context);

    expect(context.recording.permissionHooks).toHaveLength(1);
  });

  test('denies transcribe for other agents with delegation guidance', async () => {
    const context = createTestPluginContext();
    await registerPermissions(context);
    const [hook] = context.recording.permissionHooks;

    const event = createEvaluation({ action: 'transcribe', agent: 'build' });
    await hook?.(event);

    expect(event.effect).toBe('deny');
    expect(event.message).toContain('audio-video-transcription skill');
    expect(event.message).toContain('transcriber subagent');
  });

  test('keeps transcribe available for the transcriber subagent', async () => {
    const context = createTestPluginContext();
    await registerPermissions(context);
    const [hook] = context.recording.permissionHooks;

    const event = createEvaluation({ action: 'transcribe', agent: 'transcriber' });
    await hook?.(event);

    expect(event.effect).toBe('allow');
    expect(event.message).toBeUndefined();
  });

  test('leaves other tool actions untouched', async () => {
    const context = createTestPluginContext();
    await registerPermissions(context);
    const [hook] = context.recording.permissionHooks;

    for (const action of ['convert_audio', 'save_transcription', 'download_whisper_cpp']) {
      const event = createEvaluation({ action, agent: 'build' });
      await hook?.(event);
      expect(event.effect).toBe('allow');
      expect(event.message).toBeUndefined();
    }
  });

  test('skips the hook when restrictTranscribeTool is false', async () => {
    const context = createTestPluginContext({ pluginOptions: { restrictTranscribeTool: false } });
    await registerPermissions(context);

    expect(context.recording.permissionHooks).toHaveLength(0);
  });
});
