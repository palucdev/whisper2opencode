import type { Plugin } from '@opencode/plugin';

// Minimal structural slices of the OpenCode v2 plugin context (Plugin.Context).
//
// Each module declares only the context members it actually uses. The slices are
// intentionally narrower than the real domain types so both the real plugin
// context (checked at every registration call site) and lightweight test mocks
// are structurally assignable to them.

// Editor types handed to transform callbacks (derived from the real V2 plugin context).
export type ToolEditor = Parameters<Parameters<Plugin.Context['tool']['transform']>[0]>[0];
export type AgentEditor = Parameters<Parameters<Plugin.Context['agent']['transform']>[0]>[0];
export type SkillEditor = Parameters<Parameters<Plugin.Context['skill']['transform']>[0]>[0];
export type CommandEditor = Parameters<Parameters<Plugin.Context['command']['transform']>[0]>[0];

// Event handed to context.permission.hook('evaluate', ...) callbacks (derived from the real V2 plugin context).
export type PermissionEvaluationEvent = Parameters<Parameters<Plugin.Context['permission']['hook']>[1]>[0];

// Minimal shape of the OpenCode v2 tool executor context used by whisper2opencode
// tools. The real executor context (session, agent, message, call ID, signal,
// progress) is structurally assignable; the tools only consume sessionID.
export interface ToolExecutionContext {
  readonly sessionID: string;
}

// Resolves the working directory of a session, with the plugin location as a defensive fallback.
export interface SessionDirectorySource {
  readonly session: { get(input: { sessionID: string }): Promise<{ location: { directory: string } }> };
  readonly location: { directory: string };
}

// Registers tools via context.tool.transform.
export interface ToolRegistrar extends SessionDirectorySource {
  readonly tool: { transform(callback: (editor: ToolEditor) => void): Promise<unknown> };
}

// Registers agents via context.agent.transform.
export interface AgentRegistrar {
  readonly agent: { transform(callback: (editor: AgentEditor) => void): Promise<unknown> };
}

// Registers commands via context.command.transform and delegates them to child sessions.
export interface CommandRegistrar {
  readonly command: {
    list(): Promise<{ data: Array<{ name: string }> }>;
    transform(callback: (editor: CommandEditor) => void): Promise<unknown>;
  };
  readonly session: {
    create(input?: { parentID?: string; agent?: string; title?: string }): Promise<{ id: string }>;
    prompt(input: { sessionID: string; text: string; delivery?: 'steer' | 'queue' }): Promise<unknown>;
  };
}

// Registers skills via context.skill.transform.
export interface SkillRegistrar {
  readonly skill: { transform(callback: (editor: SkillEditor) => void): Promise<unknown> };
}

// Registers permission hooks and reads plugin options.
export interface PermissionRegistrar {
  readonly permission: { hook(name: 'evaluate', callback: (event: PermissionEvaluationEvent) => void): Promise<unknown> };
  readonly options: Record<string, unknown>;
}
