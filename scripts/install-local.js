import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Registers this repository as a local OpenCode v2 plugin by upserting
// { "package": "<repository root>" } into the plugins array of the user's
// global opencode.json(c). Preserves every unrelated setting.

const CONFIG_DIRECTORY = path.join(os.homedir(), '.config', 'opencode');
const JSONC_CONFIG_FILENAME = 'opencode.jsonc';
const JSON_CONFIG_FILENAME = 'opencode.json';
const CONFIG_CANDIDATES = [JSONC_CONFIG_FILENAME, JSON_CONFIG_FILENAME];
const JSON_STRINGIFY_INDENT = 2;

const stripJsoncComments = (raw: string): string =>
  raw
    .split('\n')
    .map((line) => {
      const commentIndex = line.indexOf('//');
      return commentIndex === -1 ? line : line.slice(0, commentIndex);
    })
    .join('\n');

const readConfigFile = () => {
  for (const fileName of CONFIG_CANDIDATES) {
    const configPath = path.join(CONFIG_DIRECTORY, fileName);
    if (!fs.existsSync(configPath)) continue;
    return {
      configPath,
      raw: fs.readFileSync(configPath, 'utf8'),
      jsonc: fileName === JSONC_CONFIG_FILENAME,
    };
  }
  return {};
};

const parseConfigFile = (result) => {
  if (!result?.raw) return {};
  return JSON.parse(result.jsonc ? stripJsoncComments(result.raw) : result.raw);
};

const repositoryRoot = path.resolve(import.meta.dir, '..');
const readResult = readConfigFile();

const configPath = readResult?.configPath ?? path.join(CONFIG_DIRECTORY, CONFIG_CANDIDATES.at(-1));
const config = parseConfigFile(readResult);

if (!Array.isArray(config.plugins)) {
  config.plugins = [];
}

const localEntry = { package: repositoryRoot };
const existingEntry = config.plugins.find((entry) => typeof entry === 'object' && entry.package === repositoryRoot);
if (existingEntry) {
  Object.assign(existingEntry, localEntry);
} else {
  config.plugins.push(localEntry);
}

fs.mkdirSync(CONFIG_DIRECTORY, { recursive: true });
fs.writeFileSync(configPath, `${JSON.stringify(config, undefined, JSON_STRINGIFY_INDENT)}\n`);

console.log(`[whisper2opencode] Registered local plugin in ${configPath}:`);
console.log(`  "plugins": [{ "package": "${repositoryRoot}" }]`);
console.log('[whisper2opencode] Run /reload in OpenCode (or restart it) to activate the plugin.');
