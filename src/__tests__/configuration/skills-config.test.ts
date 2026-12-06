import { describe, expect, spyOn, test } from 'bun:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Skill } from '@opencode/plugin';

import { registerSkills } from '../../configuration/skills-config.js';
import { createTestPluginContext } from '../plugin-context.js';
import * as fileUtility from '../../utils/file-utility.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_SKILL_PATH = path.join(__dirname, '..', '..', 'skills', 'audio-video-transcription', 'SKILL.md');

describe('registerSkills', () => {
  test('registers the bundled audio-video-transcription skill', async () => {
    const context = createTestPluginContext();
    await registerSkills(context);

    const skill = context.recording.skills.get('audio-video-transcription');
    expect(String(skill?.name)).toBe('audio-video-transcription');
    expect(skill?.description).toContain('transcriber');
    expect(String(skill?.path)).toBe(DIST_SKILL_PATH);
    expect(skill?.content).toContain('subagent');
    expect(skill?.content).toContain('download_whisper_cpp');
    expect(fs.existsSync(DIST_SKILL_PATH)).toBe(true);
  });

  test('never overwrites a user-defined skill', async () => {
    const context = createTestPluginContext();
    const customSkill: Skill.Info = {
      id: Skill.ID.make('audio-video-transcription'),
      name: Skill.Name.make('Custom Skill'),
      description: 'custom description',
      path: Skill.Info.fields.path.make('/custom/skills/audio-video-transcription/SKILL.md'),
      content: 'custom skill content',
    };
    context.recording.skills.set('audio-video-transcription', customSkill);

    await registerSkills(context);

    expect(context.recording.skills.get('audio-video-transcription')).toBe(customSkill);
  });

  test('skips registration when the bundled skill has no description', async () => {
    const loadSpy = spyOn(fileUtility, 'loadSkillMarkdown').mockReturnValue({
      name: 'audio-video-transcription',
      body: 'body without a discovery description',
      absolutePath: DIST_SKILL_PATH,
    });
    const context = createTestPluginContext();

    try {
      await registerSkills(context);
      expect(context.recording.skills.size).toBe(0);
    } finally {
      loadSpy.mockRestore();
    }
  });
});
