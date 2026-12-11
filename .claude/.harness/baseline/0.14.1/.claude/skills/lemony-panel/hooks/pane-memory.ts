// Whether the person last closed the lemony pane or opened it, kept in the store across
// sessions: a pane the person closed is not opened again by itself at the next session's start.
import type { PaneCloseInput } from 'claude-code';

/** What the store holds under its key: the person's last close or open of the pane. */
export type PaneMemory = 'open' | 'closed';

/**
 * Whether a session opens the pane by itself at its start: unless the person closed it last. A
 * value the pane never writes counts as nothing stored.
 */
export const opensByItself = (stored: unknown): boolean => stored !== 'closed';

/**
 * What a close of a pane leaves for the next session: `closed` for the person's close (its mark
 * or `ctrl+x x`) of the pane named; null for another pane, a plugin's close and an unload, which
 * drops a pane nothing draws any more.
 */
export const memoryOfClose = (
  pane: string,
  e: Pick<PaneCloseInput, 'id' | 'origin'>,
): PaneMemory | null =>
  e.id === pane && e.origin.kind === 'person' ? 'closed' : null;
