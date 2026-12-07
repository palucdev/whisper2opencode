import { Skill } from '@opencode/plugin';

import type { SkillRegistrar } from '../types/plugin-types.js';
import { loadSkillMarkdown } from '../utils/file-utility.js';

const SKILL_ID = 'audio-video-transcription';
const DEFAULT_SKILL_NAME = 'Audio & Video Transcription';

// Registers the bundled audio-video-transcription orchestration skill from
// dist/skills/audio-video-transcription/SKILL.md. The markdown is read before
// the transform call and captured in its closure, keeping the transform callback
// synchronous and cheap. The description drives model discovery (OpenCode lists
// id/name/description each step; the model loads the body via the skill tool),
// so a skill without a description is not registered. Never overwrites a skill
// the user already configured (A5).
export const registerSkills = async (context: SkillRegistrar): Promise<void> => {
  const skill = loadSkillMarkdown(SKILL_ID);
  if (!skill?.description) return; // skill must be advertised to be discoverable

  await context.skill.transform((editor) => {
    if (editor.get(SKILL_ID)) return; // A5 — user-defined skill wins
    editor.add({
      id: Skill.ID.make(SKILL_ID),
      name: Skill.Name.make(skill.name ?? DEFAULT_SKILL_NAME),
      description: skill.description,
      path: Skill.Info.fields.path.make(skill.absolutePath),
      content: skill.body,
    });
  });
};
