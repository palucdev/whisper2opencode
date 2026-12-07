import type { SessionDirectorySource } from '../types/plugin-types.js';

// Resolves the working directory for a tool execution.
//
// OpenCode v2 tool executors no longer receive a directory; the working
// directory is resolved from the session that owns the call, falling back to the
// plugin location when the session lookup cannot provide one.
export const resolveSessionDirectory = async (context: SessionDirectorySource, sessionID: string): Promise<string> => {
  const session = await context.session.get({ sessionID });
  return session.location.directory ?? context.location.directory;
};
