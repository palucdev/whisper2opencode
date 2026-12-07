import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import matter from 'gray-matter';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN_ROOT = path.join(__dirname, '..');
const AGENTS_DIRECTORY = path.join(PLUGIN_ROOT, 'agents');
const COMMANDS_DIRECTORY = path.join(PLUGIN_ROOT, 'commands');
const SKILLS_DIRECTORY = path.join(PLUGIN_ROOT, 'skills');
const SKILL_MARKDOWN_FILENAME = 'SKILL.md';

export type MarkdownDirectoryName = 'agents' | 'commands';

export interface SkillMarkdownFile {
  name?: string;
  description?: string;
  body: string;
  absolutePath: string;
}

const filterMarkdownFiles = (fileNames: string[]): string[] => fileNames.filter((fileName) => fileName.endsWith('.md'));

const listAgentMarkdownFiles = (): string[] => {
  try {
    return filterMarkdownFiles(fs.readdirSync(AGENTS_DIRECTORY));
  } catch {
    return [];
  }
};

const listCommandMarkdownFiles = (): string[] => {
  try {
    return filterMarkdownFiles(fs.readdirSync(COMMANDS_DIRECTORY));
  } catch {
    return [];
  }
};

export const loadMarkdownDirectory = (directoryName: MarkdownDirectoryName): matter.GrayMatterFile<string>[] => {
  const fileNames = directoryName === 'agents' ? listAgentMarkdownFiles() : listCommandMarkdownFiles();
  const directoryPath = directoryName === 'agents' ? AGENTS_DIRECTORY : COMMANDS_DIRECTORY;

  const parsed: matter.GrayMatterFile<string>[] = [];
  for (const fileName of fileNames) {
    try {
      parsed.push(matter.read(path.join(directoryPath, fileName)));
    } catch (error) {
      console.warn(
        `[whisper2opencode] Skipping unparseable markdown file ${fileName} in ${directoryName}:`,
        error instanceof Error ? error.message : error,
      );
    }
  }
  return parsed;
};

// Loads a bundled skill definition (skills/<skillName>/SKILL.md) with its absolute path.
// Returns undefined when the skill file is missing or unparseable.
export const loadSkillMarkdown = (skillName: string): SkillMarkdownFile | undefined => {
  const skillPath = path.join(SKILLS_DIRECTORY, skillName, SKILL_MARKDOWN_FILENAME);
  try {
    const parsed = matter.read(skillPath);
    return {
      name: typeof parsed.data.name === 'string' ? parsed.data.name : undefined,
      description: typeof parsed.data.description === 'string' ? parsed.data.description : undefined,
      body: parsed.content.trim(),
      absolutePath: skillPath,
    };
  } catch (error) {
    console.warn(
      `[whisper2opencode] Skipping unparseable skill markdown file ${SKILL_MARKDOWN_FILENAME} for skill ${skillName}:`,
      error instanceof Error ? error.message : error,
    );
    return undefined;
  }
};
