# Whisper2OpenCode

**Fast, local audio and video transcription plugin for OpenCode v2 using whisper.cpp and ffmpeg.**

Whisper2OpenCode extends [OpenCode](https://opencode.ai/) with speech-to-text capabilities powered by local `whisper.cpp` WebAssembly/C++ bindings and `ffmpeg-static`. Transcribe voice notes, meetings, interviews, screen recordings, and videos directly within your development workflows—complete with word-level timestamps, metadata, and automated spoken-content analysis.

---

## What You Get

- **High-Precision Transcription**: Word-level timestamps (`[HH:MM:SS.mmm --> HH:MM:SS.mmm] word`) with full metadata (filename, format, soundtrack duration).
- **Video & Audio Track Isolation**: Automatic extraction of audio streams from video containers (`.mp4`, `.mkv`, `.mov`, `.webm`, `.avi`) via `ffmpeg-static`.
- **Orchestrator Transcription Skill**: Built-in `audio-video-transcription` skill enabling any main agent or external workflow orchestrator to delegate single-file or parallel multi-file transcription to `transcriber` subagents via the `subagent` tool.
- **Transcriber Subagent**: Autonomous subagent (`transcriber`) for single-pass media processing, keyword matching, timeline summarization, and direct Q&A.
- **Slash Command**: Use `/transcribe <file>` in your OpenCode prompt to transcribe and analyze any media file; the command runs on a background `transcriber` child session whose report is delivered back to your session.
- **Safe File Saving**: Save transcription transcripts to `.txt` files in your workspace with path traversal and overwrite protection via `save_transcription`.
- **Offline & Local Execution**: Runs locally without sending audio to third-party cloud APIs. Default model (`ggml-base.en.bin`) is automatically cached locally on first use.

---

## Directory Structure

```
whisper2opencode/
├── scripts/                    # Build and distribution packaging scripts
│   ├── copy-markdowns.js
│   └── install-local.js       # V2 plugins-config local installer
├── src/
│   ├── __tests__/              # TypeScript unit and integration tests (bun:test)
│   │   ├── configuration/      # Tool, agent, command, skill, and permission registration tests
│   │   ├── utils/              # Audio decoding, transcription, file tests
│   │   ├── index.test.ts       # Plugin entry point tests
│   │   ├── plugin-context.ts   # Mock OpenCode v2 plugin context for tests
│   │   └── tsconfig.json       # Test project compiler options
│   ├── agents/                 # Subagent definitions (.md)
│   │   └── transcriber.md      # Specialized media transcription subagent
│   ├── commands/               # Slash command definitions (.md)
│   │   └── transcribe.md       # /transcribe command definition
│   ├── configuration/          # OpenCode v2 domain transform handlers
│   ├── skills/                 # Orchestrator skill definitions (SKILL.md)
│   │   └── audio-video-transcription/
│   │       └── SKILL.md        # Transcription orchestration skill for main agents
│   ├── tools/                  # OpenCode tool factories
│   │   ├── convert-audio.ts    # Audio conversion and normalization
│   │   ├── download-whisper-cpp.ts # whisper.cpp/model environment setup
│   │   ├── save-transcription.ts # Safe transcription file writer
│   │   └── transcribe.ts       # whisper.cpp transcription tool
│   ├── types/                  # TypeScript interface definitions
│   ├── utils/                  # Audio decoding, whisper wrapper, file utils
│   └── index.ts                # Main plugin definition (Plugin.define)
├── bunfig.toml                 # Test coverage thresholds (80% minimum)
├── package.json
└── tsconfig.json
```

---

## Prerequisites

- [OpenCode](https://opencode.ai/) v2 CLI installed and configured
- [Bun](https://bun.sh/) >= 1.3 (runtime for tests, build scripts, and dependencies)

---

## Installation

Add `whisper2opencode` to the `plugins` array in your `opencode.json(c)` ([global or project-level](https://opencode.ai/docs/build/plugins)):

### Global Installation (Recommended)

**Linux / macOS:**
```sh
~/.config/opencode/opencode.json
```

**Windows:**
```powershell
%USERPROFILE%\.config\opencode\opencode.json
```

In `opencode.json(c)`:
```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": [
    "whisper2opencode@latest"
  ]
}
```

### Local Development Installation

Clone the repository and register it as a local plugin directory:
```bash
git clone https://github.com/palucdev/whisper2opencode.git
cd whisper2opencode
bun install
bun run local-install
```

`bun run local-install` builds the plugin and upserts `{ "package": "<repo root>" }` into the `plugins` array of `~/.config/opencode/opencode.json(c)`, preserving every unrelated setting. Then run `/reload` in OpenCode (or restart it).

Alternatively, add it manually:
```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": [{ "package": "/absolute/path/to/whisper2opencode" }]
}
```

> Note: OpenCode v2 loads configured local plugin paths as **directories** containing `package.json` + `exports`; this repository qualifies as-is.

### Plugin Options

By default, the `transcribe` tool is restricted to the `transcriber` subagent (raw word-level output can flood the main context); other agents that try to call it directly receive a denial that points them to the `audio-video-transcription` skill and the `transcriber` subagent. To lift the restriction, set the `restrictTranscribeTool` option:

```jsonc
{
  "plugins": [
    {
      "package": "whisper2opencode@latest",
      "options": { "restrictTranscribeTool": false }
    }
  ]
}
```

---

## Usage

### 1. Slash Command

Type `/transcribe` followed by the file path in OpenCode chat:

```bash
/transcribe recordings/team-standup.mp4
```

Or transcribe and request a specific analysis in the prompt:

```bash
/transcribe meeting.m4a Summarize the key decisions and list whenever "deployment" was mentioned with timestamps
```

The command runs on a background `transcriber` child session; its structured report (metadata, coherent passages, analysis, saved-file hint) is delivered back to your session when the child finishes.

> **Alternative: standalone command file.** The same command also works without the plugin: copy the body of [`src/commands/transcribe.md`](src/commands/transcribe.md) into `.opencode/commands/transcribe.md` with `agent: transcriber` and `subagent: true` frontmatter. Note that the standalone form requires the `transcriber` agent to be available (e.g. copied from `src/agents/transcriber.md` into `.opencode/agents/`).

### 2. Conversational Delegation

Discuss media files naturally with OpenCode. The main agent loads the `audio-video-transcription` skill and delegates to the `transcriber` subagent via the `subagent` tool:

```
User: "Can you transcribe recordings/interview.wav and save the result as transcripts/interview.txt?"
```

For multiple files, the main agent fans out one `transcriber` subagent per file in a single message. Each subagent runs transcription in a single pass, parses the word-level timestamps, formats the summary, and writes the output file.

---

## Available Tools

| Tool | Purpose | Key Parameters |
|---|---|---|
| `transcribe` | Transcribe audio or video into timestamped words and metadata. Restricted to the `transcriber` subagent. | `filePath` (required), `language` (optional, default `'en'`), `modelPath` (optional) |
| `convert_audio` | Extract or re-encode audio tracks into 16kHz mono `.wav` or `.pcmf32`. | `inputPath` (required), `outputPath`, `format`, `sampleRate`, `channels`, `overwrite` |
| `save_transcription` | Safely write transcription text (with a leading `---` metadata header for `source_file` and `duration`) to a `.txt` file within the working directory. | `filePath` (required, relative `.txt`), `content` (required), `sourceFile` (optional), `duration` (optional) |
| `download_whisper_cpp` | Install `whisper.cpp` via bun (npm-registry tarball fallback) and cache the default GGML model; used to self-heal missing-environment transcription failures. | `modelName` (optional, default `'base.en'`), `skipModel` (optional), `directory` (optional) |

---

## Supported Media Formats

### Audio
- Waveform Audio (`.wav`)
- MPEG Audio Layer III (`.mp3`)
- MPEG-4 Audio (`.m4a`, `.aac`)
- Ogg Vorbis / Opus (`.ogg`, `.opus`)
- Free Lossless Audio Codec (`.flac`)
- Raw 16kHz mono float32 PCM (`.pcmf32`)

### Video (Audio stream extracted automatically)
- MP4 (`.mp4`, `.m4v`)
- Matroska (`.mkv`)
- QuickTime (`.mov`)
- WebM (`.webm`)
- AVI (`.avi`)
- MPEG Transport Stream (`.ts`, `.mts`, `.m2ts`)

---

## Whisper Models

By default, the plugin automatically downloads and caches `ggml-base.en.bin` (~142 MB) from Hugging Face into `~/.cache/whisper2opencode/` on first use.

To use custom or multilingual models (e.g. `ggml-large-v3.bin`, `ggml-medium.bin`):
1. **Per-call**: Provide `modelPath` in the `/transcribe` command or tool argument.
2. **Environment Variable**: Set `WHISPER_MODEL_PATH`:
   ```bash
   export WHISPER_MODEL_PATH="/path/to/ggml-base.bin"
   ```

---

## Development & Testing

```bash
# Install dependencies
bun install

# Run type checking
bun run type-check

# Run test suite with coverage
bun run test

# Format code with Prettier
bun run prettify

# Build production bundle
bun run build
```

---

## License

[MIT](LICENSE) © 2026 Dawid Paluchowski
