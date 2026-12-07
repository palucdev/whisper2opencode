import { describe, expect, spyOn, test } from 'bun:test';
import { Agent } from '@opencode/plugin';

import { registerAgents } from '../../configuration/agents-config.js';
import { createTestPluginContext } from '../plugin-context.js';
import * as fileUtility from '../../utils/file-utility.js';

describe('registerAgents', () => {
  test('registers the transcriber subagent with V2 permission rules', async () => {
    const context = createTestPluginContext();
    await registerAgents(context);

    const agent = context.recording.agents.get('transcriber');
    expect(agent?.mode).toBe('subagent');
    expect(agent?.description).toContain('transcription specialist');
    expect(agent?.system).toContain('Transcriber Agent');
    expect(agent?.permissions).toContainEqual({ action: 'shell', resource: '*', effect: 'deny' });
    expect(agent?.permissions?.some((rule) => rule.action === 'bash')).toBe(false);
  });

  test('allows the four transcription tools for the transcriber', async () => {
    const context = createTestPluginContext();
    await registerAgents(context);

    const permissions = context.recording.agents.get('transcriber')?.permissions ?? [];
    for (const action of ['transcribe', 'convert_audio', 'save_transcription', 'download_whisper_cpp']) {
      expect(permissions).toContainEqual({ action, resource: '*', effect: 'allow' });
    }
    expect(permissions).toContainEqual({ action: 'edit', resource: '*', effect: 'deny' });
  });

  test('bans Code Mode for the transcriber', async () => {
    const context = createTestPluginContext();
    await registerAgents(context);

    const permissions = context.recording.agents.get('transcriber')?.permissions ?? [];
    expect(permissions).toContainEqual({ action: 'execute', resource: '*', effect: 'deny' });
    // An execute deny surfaces Code-Mode-only built-ins as direct tools; close them off as well.
    expect(permissions).toContainEqual({ action: 'generate_image', resource: '*', effect: 'deny' });
    expect(permissions).toContainEqual({ action: 'browser', resource: '*', effect: 'deny' });
  });

  test('never overwrites a user-configured agent', async () => {
    const context = createTestPluginContext();
    const customAgent: Agent.Info = { ...Agent.Info.default(Agent.ID.make('transcriber')), system: 'custom agent prompt' };
    context.recording.agents.set('transcriber', customAgent);

    await registerAgents(context);

    expect(context.recording.agents.get('transcriber')).toBe(customAgent);
    expect(context.recording.agents.get('transcriber')?.system).toBe('custom agent prompt');
  });

  test('skips registration when the bundled agent markdown is missing', async () => {
    const loadSpy = spyOn(fileUtility, 'loadMarkdownDirectory').mockReturnValue([]);
    const context = createTestPluginContext();

    try {
      await registerAgents(context);
      expect(context.recording.agents.size).toBe(0);
    } finally {
      loadSpy.mockRestore();
    }
  });
});
