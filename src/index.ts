// Whisper2OpenCode Plugin
// Registers transcription tools, skills, commands, agents, and permission rules
// via OpenCode's v2 plugin API (domain transforms).

import { Plugin } from '@opencode/plugin';

import { registerAgents } from './configuration/agents-config.js';
import { registerCommands } from './configuration/commands-config.js';
import { registerPermissions } from './configuration/permissions-config.js';
import { registerSkills } from './configuration/skills-config.js';
import { registerTools } from './configuration/tools-config.js';
import { PLUGIN_VERSION } from './utils/plugin-info.js';
import { clearTranscriptionCache } from './utils/transcribe.js';

// Only the plugin definition should be exported from this file due to OpenCode plugin handling

export default Plugin.define({
  id: 'whisper2opencode',
  async setup(context) {
    console.log(`[whisper2opencode] Starting plugin installation (v${PLUGIN_VERSION})...`);

    // Self-install skills, commands, agents, tools, and permission rules so OpenCode
    // discovers them without requiring manual config file edits.
    await registerTools(context);
    await registerAgents(context);
    await registerCommands(context);
    await registerSkills(context);
    await registerPermissions(context);

    console.log(`[whisper2opencode] Plugin installation completed successfully (v${PLUGIN_VERSION}).`);
    // Replaces the V1 dispose hook: clears the transcription cache when the plugin unloads.
    return clearTranscriptionCache;
  },
});
