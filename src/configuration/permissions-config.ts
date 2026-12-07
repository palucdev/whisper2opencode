import { Agent } from '@opencode/plugin';

import type { PermissionEvaluationEvent, PermissionRegistrar } from '../types/plugin-types.js';

// Restricts the transcribe tool to the transcriber subagent.
//
// This replaces the V1 global tools.transcribe = false / permission.transcribe = 'deny'
// config defaults (OpenCode v2 plugins cannot mutate global config). The evaluate
// hook runs for allow/ask outcomes; explicit user-configured deny rules stay
// final. Set the plugin option restrictTranscribeTool: false to disable the
// restriction entirely.
const TRANSCRIBER_AGENT_ID = Agent.ID.make('transcriber');
const TRANSCRIBE_RESTRICTION_MESSAGE =
  'The transcribe tool is restricted to the transcriber subagent because raw word-level output can flood the main context. ' +
  'Load the audio-video-transcription skill and delegate to the transcriber subagent instead.';

export const registerPermissions = async (context: PermissionRegistrar): Promise<void> => {
  const restrictTranscribeTool = context.options.restrictTranscribeTool;
  if (typeof restrictTranscribeTool === 'boolean' && !restrictTranscribeTool) return; // documented escape hatch

  await context.permission.hook('evaluate', (event: PermissionEvaluationEvent) => {
    if (event.action !== 'transcribe' || event.agent === TRANSCRIBER_AGENT_ID) return;
    event.effect = 'deny';
    event.message = TRANSCRIBE_RESTRICTION_MESSAGE;
  });
};
