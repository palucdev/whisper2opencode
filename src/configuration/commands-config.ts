import type { CommandRegistrar } from '../types/plugin-types.js';
import { loadMarkdownDirectory } from '../utils/file-utility.js';

const TRANSCRIBE_COMMAND_NAME = 'transcribe';
const TRANSCRIBER_AGENT_ID = 'transcriber';
const ARGUMENTS_PLACEHOLDER = '$ARGUMENTS';

// Registers the bundled /transcribe command from dist/commands/transcribe.md.
//
// The V1 agent: transcriber + subtask: true semantics are reproduced in code:
// execute creates a background child session on the transcriber agent (fresh
// context) whose final report is delivered back to the parent session when the
// child goes idle. The command body stays the single source of the template text
// and keeps $ARGUMENTS, expanded here instead of by OpenCode's markdown-command
// expansion. Never overwrites a command the user already configured (A5).
export const registerCommands = async (context: CommandRegistrar): Promise<void> => {
  const markdown = loadMarkdownDirectory('commands').find((entry) => entry.data.name === TRANSCRIBE_COMMAND_NAME);
  if (!markdown) return;

  const existingCommands = await context.command.list();
  if (existingCommands.data.some((command) => command.name === TRANSCRIBE_COMMAND_NAME)) return; // A5 — user-defined command wins

  await context.command.transform((editor) => {
    editor.add({
      name: TRANSCRIBE_COMMAND_NAME,
      description: String(markdown.data.description),
      execute: async ({ sessionID, prompt, delivery }) => {
        const child = await context.session.create({
          parentID: sessionID, // child reports back to this session as a background result
          agent: TRANSCRIBER_AGENT_ID,
          title: 'Transcribe',
        });
        const promptArguments = prompt.text ?? '';
        const text = markdown.content.trim().replaceAll(ARGUMENTS_PLACEHOLDER, () => promptArguments);
        await context.session.prompt({ ...prompt, sessionID: child.id, text, delivery });
      },
    });
  });
};
