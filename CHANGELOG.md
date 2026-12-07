# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.1.0] - 2026-12-06

### Changed

- **OpenCode V2 Plugin API Migration**: The plugin now targets the OpenCode v2 plugin API (`@opencode/plugin`, previously `@opencode-ai/plugin` ^1.19.5) and is V2-only; V1 users should stay on 1.0.x.
  - Plugin entry point rewritten as `Plugin.define({ id: 'whisper2opencode', setup })` with a cleanup function replacing the V1 `dispose` hook.
  - Tools, agent, command, and skill registration moved from the V1 global `config` hook to V2 domain transforms (`ctx.tool.transform`, `ctx.agent.transform`, `ctx.command.transform`, `ctx.skill.transform`).
  - Tool schemas converted from the V1 `tool.schema.*()` builder to plain JSON Schema inputs; tool results are returned as V2 `Tool.Result` (`{ content }`).
  - The `/transcribe` command is now a plugin command whose `execute` creates a background child session on the `transcriber` agent (`subtask: true` equivalent) and prompts it with the `$ARGUMENTS`-expanded template.
- **Transcribe Tool Restriction via Permission Hook**: The V1 global `tools.transcribe = false` / `permission.transcribe = 'deny'` config defaults are replaced by a `ctx.permission.hook('evaluate', ...)` guard that restricts the `transcribe` tool to the `transcriber` subagent and steers other agents toward the `audio-video-transcription` skill. Set the plugin option `restrictTranscribeTool: false` to disable the restriction.
- **Markdown Sources Converted to V2-Native Semantics**: The `transcriber` agent now uses V2 `permissions` rule frontmatter (`bash` renamed to `shell`), the command markdown drops the deprecated `agent`/`subtask` frontmatter (delegation is implemented by the plugin), and the skill references the V2 `subagent` tool instead of the V1 `Task` tool.
- **Installation**: Users register the plugin via the V2 `plugins` config array (renamed from `plugin`); local development uses the `{ "package": "<directory>" }` object form, and `bun run local-install` now upserts the repository into `~/.config/opencode/opencode.json(c)` via `scripts/install-local.js` instead of the removed `opencode plugin` CLI command.
- **Transcriber Code Mode Ban**: The `transcriber` subagent now denies the `execute` action (Code Mode) outright instead of relying on the default `ask`. Removing Code Mode makes OpenCode list the four whisper tools for the agent directly, so transcription is unaffected; the newly surfaced Code-Mode-only built-ins are closed off with matching `generate_image` and `browser` deny rules. The `transcriber.md` frontmatter, prompt, and test expectations are updated in lockstep.

### Added

- **Session-Derived Working Directory**: Tool executions resolve the working directory from the session that owns the call (`ctx.session.get({ sessionID }).location.directory`), matching the V2 tool executor context.

## [0.1.0] - 2026-11-05

### Added

- **OpenCode Plugin Architecture**: Registered via `@opencode-ai/plugin` with support for tools, commands, agents, and lifecycle disposal.
- **Transcription Tools**:
  - `transcribe`: Transcribes audio and video files (`.wav`, `.mp3`, `.m4a`, `.ogg`, `.flac`, `.webm`, `.mp4`, `.mkv`, `.mov`, `.avi`, `.pcmf32`) into timestamped words and file metadata with automatic audio track isolation.
  - `convert_audio`: Normalizes and converts audio/video files to 16kHz mono `.wav` or `.pcmf32` using `ffmpeg-static`.
  - `save_transcription`: Safely saves transcription `.txt` files into the active working directory with path-traversal protection.
- **Transcriber Agent**: Specialized `transcriber` subagent for single-pass audio transcription, keyword counting, timeline extraction, and structured reporting.
- **Slash Commands**: Added `/transcribe` command for instant media transcription directly from the chat prompt.
- **Quality & Standards**: Comprehensive TypeScript test suite under `src/__tests__/` running on `bun:test` with strict coverage threshold and Prettier code formatting.
