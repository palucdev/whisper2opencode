import type { AgentRegistrar } from '../types/plugin-types.js';
import { loadMarkdownDirectory } from '../utils/file-utility.js';

const TRANSCRIBER_AGENT_ID = 'transcriber';

// Permission rules applied to the transcriber subagent. The allow rules expose exactly the four
// whisper2opencode tools (the agent's complete surface); the deny rules replace the deprecated
// V1 tools/permission maps (bash is the shell action in OpenCode v2) and close off every built-in
// escape hatch (reads, globs, greps, subagents, web tools) so a looping subagent cannot improvise
// side work while a transcription retry policy plays out. Denying execute bans Code Mode entirely:
// OpenCode then lists the four whisper tools for the agent directly, and the generate_image and
// browser denies close the remaining Code-Mode-only built-ins that an execute deny would otherwise
// surface as direct tools.
const TRANSCRIBER_PERMISSIONS = [
  { action: 'transcribe', resource: '*', effect: 'allow' },
  { action: 'convert_audio', resource: '*', effect: 'allow' },
  { action: 'save_transcription', resource: '*', effect: 'allow' },
  { action: 'download_whisper_cpp', resource: '*', effect: 'allow' },
  { action: 'execute', resource: '*', effect: 'deny' },
  { action: 'generate_image', resource: '*', effect: 'deny' },
  { action: 'browser', resource: '*', effect: 'deny' },
  { action: 'edit', resource: '*', effect: 'deny' },
  { action: 'read', resource: '*', effect: 'deny' },
  { action: 'glob', resource: '*', effect: 'deny' },
  { action: 'grep', resource: '*', effect: 'deny' },
  { action: 'shell', resource: '*', effect: 'deny' },
  { action: 'subagent', resource: '*', effect: 'deny' },
  { action: 'webfetch', resource: '*', effect: 'deny' },
  { action: 'websearch', resource: '*', effect: 'deny' },
] as const;

// Registers the bundled transcriber subagent from dist/agents/transcriber.md.
// The markdown (frontmatter and body) is read before the transform call and
// captured in its closure, keeping the transform callback synchronous and cheap.
// Never overwrites an agent the user already configured (A5).
export const registerAgents = async (context: AgentRegistrar): Promise<void> => {
  const markdown = loadMarkdownDirectory('agents').find((entry) => entry.data.name === TRANSCRIBER_AGENT_ID);
  if (!markdown) return;

  await context.agent.transform((editor) => {
    if (editor.get(TRANSCRIBER_AGENT_ID)) return; // A5 — never overwrite a user-configured agent
    editor.update(TRANSCRIBER_AGENT_ID, (agent) => {
      agent.description = String(markdown.data.description);
      agent.mode = 'subagent';
      agent.system = markdown.content.trim();
      agent.permissions = [...TRANSCRIBER_PERMISSIONS];
    });
  });
};
