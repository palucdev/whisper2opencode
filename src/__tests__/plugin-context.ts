import { Agent, Skill } from '@opencode/plugin';

import type {
  AgentEditor,
  AgentRegistrar,
  CommandEditor,
  CommandRegistrar,
  PermissionEvaluationEvent,
  PermissionRegistrar,
  SessionDirectorySource,
  SkillEditor,
  SkillRegistrar,
  ToolEditor,
  ToolRegistrar,
} from '../types/plugin-types.js';
import { FIXTURES_DIR } from './fixtures.js';

// Mock OpenCode v2 plugin context: every domain transform runs immediately against
// in-memory editors and records what the plugin registers.

// Tool definition captured by the mock tool editor.
export interface RecordedTool {
  name: string;
  description: string;
  input: Record<string, unknown>;
  execute: (input: unknown, context: unknown) => Promise<{ content: unknown }>;
}

// Command definition captured by the mock command editor.
export interface RecordedCommand {
  name: string;
  description?: string;
  execute: (input: unknown) => Promise<void>;
}

// Child session created by a plugin command.
export interface RecordedSessionCreation {
  id: string;
  parentID?: string;
  agent?: string;
  title?: string;
}

// Prompt submitted by a plugin command.
export interface RecordedSessionPrompt {
  sessionID: string;
  text: string;
  delivery?: string;
}

// Everything the mock plugin context records during a plugin setup run.
export interface PluginContextRecording {
  readonly tools: RecordedTool[];
  readonly agents: Map<string, Agent.Info>;
  readonly skills: Map<string, Skill.Info>;
  readonly commands: RecordedCommand[];
  readonly existingCommands: Array<{ name: string }>;
  readonly permissionHooks: Array<(event: PermissionEvaluationEvent) => void>;
  readonly createdSessions: RecordedSessionCreation[];
  readonly prompts: RecordedSessionPrompt[];
}

// The plugin context slices consumed by whisper2opencode, satisfied by the mock.
export type TestPluginContext = SessionDirectorySource & ToolRegistrar & AgentRegistrar & CommandRegistrar & SkillRegistrar & PermissionRegistrar;

export interface CreatePluginContextOptions {
  // Working directory reported by session.get and used as the plugin location fallback.
  directory?: string;
  // Plugin options exposed as context.options.
  pluginOptions?: Record<string, unknown>;
}

const createRegistration = (): { dispose: () => Promise<void> } => ({ dispose: async () => {} });

const createToolEditorMock = (recording: PluginContextRecording): ToolEditor => ({
  list: () => recording.tools as unknown as ReturnType<ToolEditor['list']>,
  get: (id) => recording.tools.find((tool) => tool.name === id) as unknown as ReturnType<ToolEditor['get']>,
  namespace: () => {},
  add: (tool) => {
    recording.tools.push(tool as unknown as RecordedTool);
  },
  update: () => {},
  remove: (id) => {
    const toolIndex = recording.tools.findIndex((tool) => tool.name === id);
    if (toolIndex !== -1) recording.tools.splice(toolIndex, 1);
  },
});

const createAgentEditorMock = (agents: Map<string, Agent.Info>): AgentEditor => ({
  list: () => agents.values().toArray() as unknown as ReturnType<AgentEditor['list']>,
  get: (id) => agents.get(id) as unknown as ReturnType<AgentEditor['get']>,
  default: (id) => {
    if (typeof id === 'string') agents.set(id, Agent.Info.default(Agent.ID.make(id)));
  },
  update: (id, update) => {
    const agent = agents.get(id) ?? Agent.Info.default(Agent.ID.make(id));
    update(agent as unknown as Parameters<typeof update>[0]);
    agents.set(id, agent);
  },
  remove: (id) => {
    agents.delete(id);
  },
});

const createSkillEditorMock = (skills: Map<string, Skill.Info>): SkillEditor => ({
  list: () => skills.values().toArray() as unknown as ReturnType<SkillEditor['list']>,
  get: (id) => skills.get(id) as unknown as ReturnType<SkillEditor['get']>,
  add: (skill) => {
    skills.set(skill.id, skill);
  },
  update: (id, update) => {
    const skill = skills.get(id);
    if (skill) update(skill as unknown as Parameters<typeof update>[0]);
  },
  remove: (id) => {
    skills.delete(id);
  },
});

const createCommandEditorMock = (commands: RecordedCommand[]): CommandEditor => ({
  add: (definition) => {
    commands.push(definition as unknown as RecordedCommand);
  },
});

const createRecording = (): PluginContextRecording => ({
  tools: [],
  agents: new Map<string, Agent.Info>(),
  skills: new Map<string, Skill.Info>(),
  commands: [],
  existingCommands: [],
  permissionHooks: [],
  createdSessions: [],
  prompts: [],
});

const createSessionDomain = (recording: PluginContextRecording, directory: string) => {
  let childSessionCount = 0;
  return {
    get: async () => ({ location: { directory } }),
    create: async (input = {}) => {
      const creation: RecordedSessionCreation = { id: `child-session-${++childSessionCount}`, ...input };
      recording.createdSessions.push(creation);
      return creation;
    },
    prompt: async (input: RecordedSessionPrompt) => {
      recording.prompts.push(input);
      return {};
    },
  };
};

// Builds a recording mock of the OpenCode v2 plugin context for plugin setup runs.
export function createTestPluginContext(options: CreatePluginContextOptions = {}): TestPluginContext & { recording: PluginContextRecording } {
  const directory = options.directory ?? FIXTURES_DIR;
  const recording = createRecording();

  const context: TestPluginContext = {
    location: { directory },
    options: options.pluginOptions ?? {},
    session: createSessionDomain(recording, directory),
    tool: {
      transform: async (callback) => {
        callback(createToolEditorMock(recording));
        return createRegistration();
      },
    },
    agent: {
      transform: async (callback) => {
        callback(createAgentEditorMock(recording.agents));
        return createRegistration();
      },
    },
    skill: {
      transform: async (callback) => {
        callback(createSkillEditorMock(recording.skills));
        return createRegistration();
      },
    },
    command: {
      list: async () => ({ data: [...recording.existingCommands] }),
      transform: async (callback) => {
        callback(createCommandEditorMock(recording.commands));
        return createRegistration();
      },
    },
    permission: {
      hook: async (name, callback) => {
        recording.permissionHooks.push(callback);
        return createRegistration();
      },
    },
  };

  return { ...context, recording };
}

// Mock OpenCode v2 tool executor context (what tool `execute` receives at runtime).
export interface TestToolExecutorContext {
  sessionID: string;
  messageID: string;
  agent: string;
  id: string;
  signal: AbortSignal;
  progress(update: Record<string, unknown>): Promise<void>;
}

export function createTestExecutorContext(sessionID = 'test-session'): TestToolExecutorContext {
  return {
    sessionID,
    messageID: 'test-message',
    agent: 'transcriber',
    id: 'test-tool-call',
    signal: new AbortController().signal,
    progress: async () => {},
  };
}
