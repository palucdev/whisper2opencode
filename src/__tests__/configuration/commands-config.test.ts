import { describe, expect, spyOn, test } from 'bun:test';

import { registerCommands } from '../../configuration/commands-config.js';
import { createTestPluginContext } from '../plugin-context.js';
import * as fileUtility from '../../utils/file-utility.js';

describe('registerCommands', () => {
  test('registers the bundled transcribe command', async () => {
    const context = createTestPluginContext();
    await registerCommands(context);

    expect(context.recording.commands).toHaveLength(1);
    const [command] = context.recording.commands;
    expect(command?.name).toBe('transcribe');
    expect(command?.description).toContain('Transcribe an audio or video file');
  });

  test('delegates to a transcriber child session and expands $ARGUMENTS', async () => {
    const context = createTestPluginContext();
    await registerCommands(context);
    const [command] = context.recording.commands;

    await command?.execute({
      sessionID: 'parent-session',
      prompt: { text: 'meeting.m4a summarize the key decisions' },
      delivery: 'steer',
    });

    expect(context.recording.createdSessions).toHaveLength(1);
    expect(context.recording.createdSessions[0]).toMatchObject({
      parentID: 'parent-session',
      agent: 'transcriber',
      title: 'Transcribe',
    });
    expect(context.recording.prompts).toHaveLength(1);
    expect(context.recording.prompts[0]?.sessionID).toBe('child-session-1');
    expect(context.recording.prompts[0]?.text).toContain('meeting.m4a summarize the key decisions');
    expect(context.recording.prompts[0]?.text).not.toContain('$ARGUMENTS');
    expect(context.recording.prompts[0]?.delivery).toBe('steer');
  });

  test('does not overwrite a user-configured command', async () => {
    const context = createTestPluginContext();
    context.recording.existingCommands.push({ name: 'transcribe' });

    await registerCommands(context);

    expect(context.recording.commands).toHaveLength(0);
  });

  test('skips registration when the bundled command markdown is missing', async () => {
    const loadSpy = spyOn(fileUtility, 'loadMarkdownDirectory').mockReturnValue([]);
    const context = createTestPluginContext();

    try {
      await registerCommands(context);
      expect(context.recording.commands).toHaveLength(0);
    } finally {
      loadSpy.mockRestore();
    }
  });
});
