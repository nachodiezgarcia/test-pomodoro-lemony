// The notice the main session gives when the person corrects it and it judges the correction
// makes the result worse (#810): a tool of the panel's own that the session calls with the cost
// in a sentence. The panel shows it above the prompt and on the Task tab until the person
// closes it or talks it over.
import type { Notice } from '../types';

/** The tool's short name; Claude Code lists it under the panel's name. */
export const NOTICE_TOOL = 'correction_cost';

/**
 * The tool as the model calls it. The hooks that answer it spell this name out in their
 * matchers, where the validator reads a literal; a test holds the two together.
 */
export const NOTICE_TOOL_NAME = `mcp__lemony-panel__${NOTICE_TOOL}`;

/**
 * What the model reads of the tool. Its words were measured as they stand (#810: a correction
 * judged worse, one that improves the result and a plain go-ahead, on two models): a change
 * to them is measured again before it is kept.
 */
export const NOTICE_SPEC = {
  name: NOTICE_TOOL,
  description:
    'Shows the person, above their prompt, the cost you see in a correction they just made. ' +
    'A correction is an answer of theirs that changes how something is built or done, away from what you proposed or did. ' +
    'Call it when, in your own judgement, the correction makes the result worse and the person has not already been shown that cost; ' +
    'call it before you apply the correction, then apply it as they asked. ' +
    'Not for a correction you agree with, and not twice for the same one.',
  inputSchema: {
    type: 'object',
    properties: {
      cost: {
        type: 'string',
        description:
          'What gets worse, in one sentence, in the language the person writes in.',
      },
    },
    required: ['cost'],
  },
  // In the tool list from the first request, as it was in every measured session.
  isDeferred: false,
} as const;

/**
 * What the model reads back. The band is not always on the person's screen (they can hide it,
 * and a session with no surface draws none), and a notice they close leaves no trace: the
 * reply is what stays in the conversation.
 */
export const NOTICE_RESULT =
  'Shown above the prompt where the person has the lemony band on screen. ' +
  'Give the same sentence in your reply too, which is what stays in the conversation, ' +
  'then apply their correction as they asked.';

/** The most of a cost that is kept: a sentence, with room. */
export const COST_MAX = 300;

/**
 * The cost a call names, on one line and bounded; null when the call names none. The words
 * are the model's: they are drawn as any text from outside is.
 */
export const costOf = (input: unknown): string | null => {
  const cost =
    typeof input === 'object' && input !== null && 'cost' in input
      ? input.cost
      : undefined;
  if (typeof cost !== 'string') return null;
  // Counted and cut by character, not by half of one: a pair is never left open at the cut.
  const line = [...cost.replace(/\s+/g, ' ').trim()];
  if (line.length === 0) return null;
  return line.length <= COST_MAX
    ? line.join('')
    : `${line.slice(0, COST_MAX - 1).join('')}…`;
};

/** A notice as a call opens it: nothing of an earlier one's talk carries over. */
export const openNotice = (cost: string): Notice => ({ cost, talk: 'none' });

/**
 * A notice after the person sent a prompt: one whose talk was waiting in the prompt box is
 * with the agent now, queued behind the turn that runs or read at once; any other stays.
 * Null when it is over.
 */
export const noticeAfterPrompt = (
  notice: Notice | null,
  isTurnRunning: boolean,
): Notice | null =>
  notice === null || notice.talk !== 'in-prompt'
    ? notice
    : isTurnRunning
      ? { cost: notice.cost, talk: 'queued' }
      : null;

/**
 * A notice after a turn of the main session ended. A talk sent while that turn ran is the
 * agent's to read now, and the notice is over; when the person stopped the turn, nothing says
 * the talk was read, so the notice stays and its talk button comes back.
 */
export const noticeAfterTurn = (
  notice: Notice | null,
  isAborted: boolean,
): Notice | null =>
  notice === null || notice.talk !== 'queued'
    ? notice
    : isAborted
      ? { cost: notice.cost, talk: 'none' }
      : null;
