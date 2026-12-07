# Whisper2OpenCode Agent Guidelines

This repository provides an OpenCode v2 plugin for audio and video transcription using `whisper.cpp` JS bindings and `ffmpeg-static`.

## Platform & Environment

- **Runtime**: [Bun](https://bun.sh/) >= 1.3
- **Language**: TypeScript (strict NodeNext/ESNext ESM)
- **Plugin Framework**: `@opencode/plugin` v2 (OpenCode v2 plugin API)
- **Testing**: `bun test src` with coverage thresholds configured in `bunfig.toml`
- **Formatting**: `bun run prettify` (Prettier, single quotes, 150 line width)

## Repository Structure

```
whisper2opencode/
├── scripts/
│   ├── copy-markdowns.js       # Copies skills, agents, and commands to dist/
│   └── install-local.js        # Upserts the repo into the V2 plugins config
├── src/
│   ├── __tests__/              # TypeScript test suites (bun:test)
│   │   ├── configuration/      # Registration handler tests (mock V2 context)
│   │   ├── tools/              # Tool factory tests
│   │   ├── utils/              # Audio, transcribe, file-util tests
│   │   ├── fixtures.ts         # Media fixtures and tar helpers
│   │   ├── plugin-context.ts   # Mock OpenCode v2 plugin context
│   │   ├── index.test.ts       # Plugin entry point tests
│   │   └── tsconfig.json       # Test compiler configuration
│   ├── agents/                 # Agent definitions and prompts (.md)
│   │   └── transcriber.md      # Specialized transcription subagent
│   ├── commands/               # Slash command definitions (.md)
│   │   └── transcribe.md       # /transcribe command
│   ├── configuration/          # Domain transform handlers (tools, agents, commands, skills, permissions)
│   ├── skills/                 # Orchestrator skill definitions (SKILL.md)
│   │   └── audio-video-transcription/
│   │       └── SKILL.md        # Skill enabling main agent orchestrators to use transcriber subagents
│   ├── tools/                  # OpenCode tool factories
│   │   ├── convert-audio.ts    # Audio conversion and track extraction
│   │   ├── download-whisper-cpp.ts # whisper.cpp/model environment setup
│   │   ├── save-transcription.ts # Working-directory text file saver
│   │   └── transcribe.ts       # whisper.cpp transcription tool
│   ├── types/                  # TypeScript interfaces and plugin context slices
│   ├── utils/                  # Core audio decoding, whisper runner, file utils
│   └── index.ts                # Main plugin entry point (Plugin.define)
├── bunfig.toml                 # Test coverage settings (80% threshold)
├── package.json
└── tsconfig.json
```

## Key Architectural Principles

1. **Single-Pass Transcription**: Agents must call `transcribe` once per file. All timestamp lookups, word searches, and analyses must be performed on the returned word list.
2. **Audio Track Isolation**: Video files automatically have their audio stream extracted via `ffmpeg-static`. `convert_audio` serves as a fallback for repairing corrupted or incompatible containers.
3. **Safe File Operations & Transcript Metadata**: `save_transcription` strictly creates new `.txt` files in the current working directory. It refuses to save when the target file already exists (a check-then-write guard), never creates non-`.txt` files, and never traverses outside `directory`. Every saved `.txt` file starts with a `---`-delimited YAML frontmatter metadata header (`source_file` and `duration`) separated by a blank line from the sequence of timestamped words (`[HH:MM:SS.mmm --> HH:MM:SS.mmm] word`, one word per row) so transcript consumers can easily parse or strip it automatically. Subagents return reconstructed coherent sentences/passages to the main agent along with a hint to check the saved transcription file for word-level timestamp details.
4. **V2 Plugin Wiring**: The entry point is `Plugin.define({ id, setup(context) })`. Registration goes through domain transforms (`ctx.tool.transform`, `ctx.agent.transform`, `ctx.command.transform`, `ctx.skill.transform`) plus `ctx.permission.hook('evaluate', ...)`; there is no mutable global config object in OpenCode v2. Transform callbacks must stay synchronous and cheap — read bundled markdown (gray-matter) before the transform call and capture it in the closure. Tool executors receive no working directory; resolve it via the session that owns the call (`ctx.session.get({ sessionID }).location.directory`). The cleanup function returned from `setup` replaces the V1 `dispose` hook.
5. **Non-Destructive Self-Installation**: Skills, agents, and commands are registered only when the user has not already defined them (`editor.get(id)` / `ctx.command.list()` checks), and the plugin never overwrites user-configured sources.
6. **Clean Model Specification**: Agent definitions specify models directly without alias indirection.
7. **Fail-Safe Testing**: Tests live in `src/__tests__/`, test source files directly, and run via `bun test src` against a mock OpenCode v2 plugin context (`src/__tests__/plugin-context.ts`). Run `bun run type-check` and `bun test src` before committing.
