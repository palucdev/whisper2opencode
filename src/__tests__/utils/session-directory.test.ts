import { describe, expect, test } from 'bun:test';

import type { SessionDirectorySource } from '../../types/plugin-types.js';
import { resolveSessionDirectory } from '../../utils/session-directory.js';

describe('resolveSessionDirectory', () => {
  test('resolves the working directory from the session that owns the call', async () => {
    const context: SessionDirectorySource = {
      session: { get: async () => ({ location: { directory: '/session/directory' } }) },
      location: { directory: '/plugin/directory' },
    };

    await expect(resolveSessionDirectory(context, 'session-1')).resolves.toBe('/session/directory');
  });

  test('falls back to the plugin location when the session reports no directory', async () => {
    const context = {
      session: { get: async () => ({ location: { directory: undefined } }) },
      location: { directory: '/plugin/directory' },
    } as unknown as SessionDirectorySource;

    await expect(resolveSessionDirectory(context, 'session-1')).resolves.toBe('/plugin/directory');
  });
});
