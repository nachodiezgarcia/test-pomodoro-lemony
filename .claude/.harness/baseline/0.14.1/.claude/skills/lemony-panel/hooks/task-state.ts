import type {
  GitHubPr,
  PlanCall,
  PlanDigest,
  ReviewNotes,
  TaskView,
  TrySteps,
} from '../types';

// The two task-branch shapes lemony works a task on (`src/status/parse-task-branch.ts`).
const TASK_BRANCH = /^harness\/(\d+)-.+$/;
const CLOSEOUT_BRANCH = /^harness\/closeout-(\d+)$/;

/** The task a branch names, and whether it is the task's own branch or its closeout's. */
export const parseBranch = (
  branch: string,
): Pick<TaskView, 'id' | 'branchKind'> | null => {
  // The closeout shape first: `harness/closeout-12` also matches the task shape.
  const closeout = CLOSEOUT_BRANCH.exec(branch)?.[1];
  if (closeout !== undefined) return { id: closeout, branchKind: 'closeout' };
  const task = TASK_BRANCH.exec(branch)?.[1];
  return task === undefined ? null : { id: task, branchKind: 'task' };
};

/** The task id a task branch names; null for any other branch. */
export const parseTaskBranch = (branch: string): string | null =>
  parseBranch(branch)?.id ?? null;

/** First paragraph under a `## <heading>` line, joined on one line; null when absent or empty. */
const firstParagraph = (text: string, heading: string): string | null => {
  const lines = text.split('\n');
  const start = lines.findIndex((line) => line.trim() === `## ${heading}`);
  if (start === -1) return null;
  const paragraph: string[] = [];
  for (const line of lines.slice(start + 1)) {
    if (line.startsWith('#')) break;
    if (line.trim() === '') {
      if (paragraph.length > 0) break;
      continue;
    }
    paragraph.push(line.trim());
  }
  return paragraph.length > 0 ? paragraph.join(' ') : null;
};

const field = (text: string, name: string): string | null =>
  new RegExp(`^${name}: (.+)$`, 'm').exec(text)?.[1]?.trim() ?? null;

type Progress = Pick<
  TaskView,
  'title' | 'mode' | 'autoCommit' | 'prd' | 'isAwaitingDesign' | 'blockers'
>;

/**
 * What the pane takes from a task's `progress.md`. Only the lines the catalog fixes are read
 * for the flow (`Mode:`, `Auto-commit:`, `PRD:`); the status is free prose, written as a
 * `## Status` paragraph or a `Status:` line, and never read for the stage.
 */
export const parseProgress = (text: string): Progress => {
  const blockers = firstParagraph(text, 'Blockers') ?? field(text, 'Blockers');
  const heading = /^# (.+)$/m.exec(text)?.[1]?.trim() ?? null;
  const autoCommit = field(text, 'Auto-commit');
  return {
    // `# Task #1 — pluck command` names the task by what it does.
    title:
      heading === null ? null : heading.replace(/^Task #\d+\s*[—–-]\s*/, ''),
    mode: field(text, 'Mode'),
    autoCommit: autoCommit === null ? null : /^on\b/i.test(autoCommit),
    prd: field(text, 'PRD'),
    isAwaitingDesign: /awaiting design definition/i.test(text),
    blockers:
      blockers === null || /^none\.?$/i.test(blockers) ? null : blockers,
  };
};

// The line of a plan that names its PRD, up to the name.
const PRD_LINE = '> PRD: ';

/** A file's lines, with a CRLF line end read as LF: no `\r` is left at the end of a line. */
const textLines = (text: string): string[] => text.split(/\r?\n/);

/**
 * The PRD a plan links on its `> PRD:` line (`` > PRD: `docs/prds/x.md` `` or `> PRD: none`);
 * null without one. The closeout drops `progress.md` but keeps the plan, so an archived task
 * names its PRD from here.
 */
export const planPrd = (text: string): string | null => {
  // Read by position, not by a pattern over the line: a line of the file can be as long as
  // its writer made it, and the panel reads it again every few seconds.
  for (const line of textLines(text)) {
    if (!line.startsWith(PRD_LINE)) continue;
    const value = line.slice(PRD_LINE.length).trimEnd();
    const closed = value.endsWith('`') ? value.slice(0, -1) : value;
    const name = (closed.startsWith('`') ? closed.slice(1) : closed).trim();
    if (name !== '') return name;
  }
  return null;
};

/**
 * The name a PRD gives itself in its heading: `# PRD — pluck --pretty`, or the template's
 * `# PRD: <topic>`; null without one.
 */
export const prdTitle = (text: string): string | null =>
  /^# PRD\s*(?:[—–-]|:)\s*(.+)$/m.exec(text)?.[1]?.trim() ?? null;

/**
 * A PRD's `Status:` value, written in its frontmatter (`Status: in_progress`) or in its body as
 * the grill's template has it (`**Status**: in_progress`); null without one.
 */
export const prdStatus = (text: string): string | null =>
  /^(?:\*\*Status\*\*|Status):\s*`?([\w-]+)/m.exec(text)?.[1] ?? null;

/**
 * Whether a `ui-handoff.md` says its design is still being defined: the `Status` line of its
 * head, written as a PRD's, holds anything but `completed` (or `complete`, the word the
 * agents' own text uses for a closed design). The design interview writes the file from its
 * first closed branch, so the file alone does not say the design is done. One with no such
 * line reads as closed, as every handoff did before the line was read; a `Status:` further
 * down belongs to a section, not to the file.
 */
export const isHandoffOpen = (text: string): boolean => {
  const status = prdStatus(text.split(/^## /m)[0] ?? '');
  return status !== null && !/^completed?$/i.test(status);
};

/**
 * The text a paused grill asks to be sent to pick it up: the first fenced block of its
 * `## Resume prompt` section, else the section's lines; null when the section is absent or empty.
 */
export const resumePrompt = (text: string): string | null => {
  const section =
    /^## Resume prompt[ \t]*\n([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(text)?.[1];
  if (section === undefined) return null;
  const fenced = /^(`{3,})[^\n]*\n([\s\S]*?)^\1/m.exec(section)?.[2]?.trim();
  if (fenced !== undefined && fenced !== '') return fenced;
  const lines = section
    .split('\n')
    .map((line) => line.trim())
    .filter(
      (line) => line !== '' && !/^exact prompt for next session:?$/i.test(line),
    );
  return lines.length === 0 ? null : lines.join(' ');
};

type Plan = Pick<
  TaskView,
  | 'done'
  | 'total'
  | 'group'
  | 'groups'
  | 'isGroupStarted'
  | 'current'
  | 'upcoming'
>;

/**
 * Checked and total item lines of a `plan/tasks.md`, the group the work is in, and the first
 * two open items. A plan written outside lemony may have no `## Group` headings (its groups are
 * then 0) and its items in bold (`**T1 — …**`).
 */
export const parsePlan = (text: string): Plan => {
  const groups: { done: number; total: number }[] = [];
  const loose = { done: 0, total: 0 };
  const open: NonNullable<Plan['current']>[] = [];
  for (const line of textLines(text)) {
    if (/^## Group \d+/.test(line)) {
      groups.push({ done: 0, total: 0 });
      continue;
    }
    const box = /^- \[([ xX])\] (.+)$/.exec(line);
    if (box === null) continue;
    const group = groups.at(-1) ?? loose;
    group.total += 1;
    if (box[1] !== ' ') {
      group.done += 1;
      continue;
    }
    if (open.length === 2) continue;
    const words = (box[2] ?? '').replace(/^\*\*/, '').replace(/\*\*/, '');
    // An item reads `T4 — what it does`; one written another way is shown whole.
    const named = /^(T\d+)\s*[—–-]\s*(.+)$/.exec(words);
    open.push(
      named === null
        ? { code: '', text: words.trim() }
        : { code: named[1] ?? '', text: (named[2] ?? '').trim() },
    );
  }
  const all = [loose, ...groups];
  const inHand = groups.findIndex((group) => group.done < group.total);
  return {
    done: all.reduce((sum, group) => sum + group.done, 0),
    total: all.reduce((sum, group) => sum + group.total, 0),
    group: inHand === -1 ? groups.length : inHand + 1,
    groups: groups.length,
    isGroupStarted: inHand === -1 ? false : (groups[inHand]?.done ?? 0) > 0,
    current: open[0] ?? null,
    upcoming: open[1] ?? null,
  };
};

/**
 * The lines under a heading written exactly as `heading` (`## Before code`, `### Internal`), up
 * to the next heading of the same level or higher; null when the plan has no such heading.
 */
const sectionLines = (
  lines: readonly string[],
  heading: string,
): string[] | null => {
  const level = /^#+/.exec(heading)?.[0].length ?? 2;
  const start = lines.findIndex((line) => line.trim() === heading);
  if (start === -1) return null;
  const body: string[] = [];
  for (const line of lines.slice(start + 1)) {
    const mark = /^(#+)\s/.exec(line)?.[1];
    if (mark !== undefined && mark.length <= level) break;
    body.push(line);
  }
  return body;
};

/** A section's bullets, each joined onto one line with the lines that continue it. */
const bullets = (body: readonly string[]): string[] => {
  const found: string[] = [];
  for (const line of body) {
    if (line.startsWith('- ')) found.push(line.slice(2).trim());
    else if (line.trim() !== '' && /^\s/.test(line) && found.length > 0)
      found[found.length - 1] = `${found.at(-1) ?? ''} ${line.trim()}`;
  }
  return found;
};

/**
 * A bullet's bold lead and the text after it, as written; null for a bullet that does not
 * open with one. Found by position, not by a pattern: a pattern over a long line can take
 * seconds, and the panel reads the file again every few seconds.
 */
const boldLead = (bullet: string): { bold: string; after: string } | null => {
  if (!bullet.startsWith('**')) return null;
  const end = bullet.indexOf('**', 3);
  if (end === -1) return null;
  return { bold: bullet.slice(2, end), after: bullet.slice(end + 2) };
};

// The two words a call's text continues with after the option taken, in either order.
const DISCARDED = ' Discarded:';
const PICKING_THE_OTHER = ' Picking the other:';

// The marks a lead ends its sentence with, in the template's shape `**<the call>.**`, in the
// scripts a plan may be written in.
const SENTENCE_ENDS = new Set(['.', ':', '?', '!', '…', '。', '！', '？']);
// What may close after a sentence's end: a quote, a bracket, a code span, emphasis.
const CLOSING_MARKS = new Set([
  '"',
  "'",
  '“',
  '”',
  '‘',
  '’',
  '«',
  '»',
  '「',
  '」',
  '『',
  '』',
  ')',
  ']',
  '`',
  '*',
]);

/** Whether a text ends its sentence: its last mark, once the marks that close after it are dropped. */
const endsItsSentence = (text: string): boolean => {
  const trimmed = text.trimEnd();
  let end = trimmed.length;
  while (end > 0 && CLOSING_MARKS.has(trimmed[end - 1] ?? '')) end -= 1;
  return SENTENCE_ENDS.has(trimmed[end - 1] ?? '');
};

/**
 * One call as a plan writes it, `**<the call>.** <the option taken>. Discarded: <the other>.
 * Picking the other: <what changes>.`: its lead without the full stop, the option taken (up to
 * `Discarded:` or `Picking the other:`), and the text after each of those two words up to the
 * other one or the end. The two come in either order, and either can be missing (null). A
 * bullet with no bold lead is a call whose whole text is the lead. A bold lead that does not
 * end its sentence (`**El uso … de la CLI**, ampliado con …`) is the start of the option
 * taken: the option taken is then the whole sentence, the lead and what follows it as written.
 * A colon right after the bold ends the lead, as in a PRD's decisions (`**Lead**: text`), and
 * so does a full stop, `?` or `!` written there instead of inside the bold (`**Lead**. Text`):
 * the option taken is what follows it.
 */
const planCall = (bullet: string): PlanCall => {
  const found = boldLead(bullet);
  const lead = (found?.bold ?? bullet).trim().replace(/\.$/, '');
  const after = found?.after.trimStart() ?? '';
  // The lead's end written outside the bold: a colon, or a sentence end before a space.
  const isLeadClosed = after.startsWith(':') || /^[.?!](?:\s|$)/.test(after);
  // A space in front, so a word at the very start of the text is found as one after a word.
  const rest = ` ${isLeadClosed ? after.slice(1).trimStart() : after}`;
  const marks = [DISCARDED, PICKING_THE_OTHER]
    .map((word) => ({ word, at: rest.indexOf(word) }))
    .filter((mark) => mark.at !== -1)
    .toSorted((one, other) => one.at - other.at);
  const part = (word: string): string | null => {
    const index = marks.findIndex((mark) => mark.word === word);
    const mark = marks[index];
    if (mark === undefined) return null;
    const from = mark.at + word.length;
    const text = rest.slice(from, marks[index + 1]?.at ?? rest.length).trim();
    return text === '' ? null : text;
  };
  const takenEnd = marks[0]?.at ?? rest.length;
  const taken = rest.slice(0, takenEnd).trim();
  const isSentenceStart =
    found !== null &&
    taken !== '' &&
    !isLeadClosed &&
    !endsItsSentence(found.bold);
  // What follows the bold up to the first mark, as written: the text after the bold and before
  // the mark is the same in `found.after` as in `rest`, so it is cut from the end.
  const written =
    found === null
      ? ''
      : found.after.slice(0, found.after.length - (rest.length - takenEnd));
  return {
    lead,
    // The lead and what follows it, so `**… de la CLI**, ampliado` keeps its comma against the
    // lead and a word after the bold keeps its space.
    taken: isSentenceStart ? `${found.bold.trim()}${written}`.trimEnd() : taken,
    discarded: part(DISCARDED),
    other: part(PICKING_THE_OTHER),
  };
};

/**
 * The text under `## What this delivers` as the plan writes it, markdown kept (its paragraphs,
 * its list lines), without the blank lines around it; null when it holds no text.
 */
const delivers = (body: readonly string[]): string | null => {
  const first = body.findIndex((line) => line.trim() !== '');
  if (first === -1) return null;
  const last = body.findLastIndex((line) => line.trim() !== '');
  return body.slice(first, last + 1).join('\n');
};

/**
 * What a `plan/tasks.md` tells the person before code (#863): what it delivers, the calls of
 * `## Before code` and `### User-visible` in file order, and how many calls `### Internal`
 * holds. A section with no call reads `None…` and gives none. Null for a plan with none of
 * these sections: one written outside lemony, or before they existed.
 */
export const parsePlanDigest = (text: string): PlanDigest | null => {
  const lines = textLines(text);
  const what = sectionLines(lines, '## What this delivers');
  const before = sectionLines(lines, '## Before code');
  const decided = sectionLines(lines, '## Agent-decided');
  if (what === null && before === null && decided === null) return null;
  const visible =
    decided === null ? null : sectionLines(decided, '### User-visible');
  const internal =
    decided === null ? null : sectionLines(decided, '### Internal');
  return {
    delivers: what === null ? null : delivers(what),
    calls: [...bullets(before ?? []), ...bullets(visible ?? [])].map(planCall),
    internal: bullets(internal ?? []).length,
  };
};

// The sentence a PRD taken down without a grill opens with (`catalog/agents/task-flow.md`,
// step 3), at the start of a line; its writer may wrap it over the next line.
const NO_GRILL = 'No grill: the requester asked the agent to decide.';

/**
 * The text a paragraph holds from line `at` on, its whitespace collapsed, joined only until it is
 * as long as the `No grill:` sentence: no more of it is needed to tell whether it opens with it.
 */
const sentenceAt = (lines: readonly string[], at: number): string => {
  let text = '';
  for (
    let index = at;
    index < lines.length && text.length < NO_GRILL.length;
    index += 1
  ) {
    const line = lines[index] ?? '';
    if (line.trim() === '') break;
    text = `${text} ${line}`.trim().split(/\s+/).join(' ');
  }
  return text;
};

/**
 * Whether a PRD was taken down without a grill: a paragraph of it opens with the `No grill:`
 * sentence, read with its lines joined, so a sentence wrapped over two lines still counts. Each
 * line is read a bounded number of times, however many lines open with `No grill:`.
 */
const isTakenDown = (lines: readonly string[]): boolean =>
  lines.some(
    (line, at) =>
      line.startsWith('No grill:') &&
      sentenceAt(lines, at).startsWith(NO_GRILL),
  );

// The words a PRD decision's option taken ends with, and those its discarded option opens with.
// Each opens with a fixed character, so neither backtracks over a run of spaces.
const AGENT_DECIDED = /—\s*agent-decided\b/i;
const DISCARDED_WORD = /discarded:/i;

/** Where `pattern` first matches in `text` at or after `from`; -1 when it does not. */
const indexFrom = (text: string, pattern: RegExp, from: number): number => {
  const found = text.slice(from).search(pattern);
  return found === -1 ? -1 : from + found;
};

/**
 * One decision of a PRD taken down without a grill, as the flow writes it:
 * `**PD1 — <decision area>**: <the option taken> — agent-decided; discarded: <the other>.`
 * Its lead is the decision area without its `PD<n> — ` id, the option taken is the text up to
 * ` — agent-decided` (or up to `discarded:` when those words are missing), and the discarded
 * option is the text after the `discarded:` that follows them, so the word inside the option
 * taken does not start it. A bullet with no bold lead is a decision whose whole text is the
 * lead.
 */
const prdDecision = (bullet: string): PlanCall => {
  const found = boldLead(bullet);
  const lead = (found?.bold ?? bullet).replace(/^PD\d+\s*[—–-]\s*/, '').trim();
  const after = found?.after ?? '';
  const rest = (after.startsWith(':') ? after.slice(1) : after).trimStart();
  const decidedAt = indexFrom(rest, AGENT_DECIDED, 0);
  const discardedAt = indexFrom(rest, DISCARDED_WORD, Math.max(decidedAt, 0));
  const takenText = rest.slice(
    0,
    decidedAt !== -1
      ? decidedAt
      : discardedAt !== -1
        ? discardedAt
        : rest.length,
  );
  const trimmed = takenText.trimEnd();
  const taken = (trimmed.endsWith(';') ? trimmed.slice(0, -1) : trimmed).trim();
  const discarded =
    discardedAt === -1
      ? null
      : rest.slice(discardedAt + 'discarded:'.length).trim();
  return {
    lead,
    taken,
    discarded: discarded === '' ? null : discarded,
    other: null,
  };
};

/**
 * The decisions a PRD taken down without a grill holds under its `## Decisions` heading, in
 * the order written: the agent took them when the requester said "just do it", and the gate
 * lists them before the plan's calls. None for a PRD the grill wrote (no `No grill:` line);
 * a later `## Decisions from the gate` is the requester's, not read.
 */
export const parsePrdDecisions = (text: string): PlanCall[] => {
  const lines = textLines(text);
  if (!isTakenDown(lines)) return [];
  const section = sectionLines(lines, '## Decisions');
  return section === null ? [] : bullets(section).map(prdDecision);
};

/**
 * What the Plan tab and the gate's line show for a task: the plan's digest with the
 * decisions of a PRD taken down without a grill before its calls, numbered with them as the
 * gate numbers them. A plan with none of its sections still shows those decisions.
 */
export const taskDigest = (
  plan: string,
  prd: string | null,
): PlanDigest | null => {
  const fromPlan = parsePlanDigest(plan);
  const decisions = prd === null ? [] : parsePrdDecisions(prd);
  if (decisions.length === 0) return fromPlan;
  return {
    delivers: fromPlan?.delivers ?? null,
    calls: [...decisions, ...(fromPlan?.calls ?? [])],
    internal: fromPlan?.internal ?? 0,
  };
};

// The merge gate's file of the review's notes and findings (#873), in the one shape
// `lemony review-notes write` prints (`src/review-notes/review-notes.ts`): change both or neither.
const NOTES_HEADING = '## Notes that do not block';
const FINDINGS_HEADING = '## Findings outside this change';
const LETTERS = 'abcdefghijklmnopqrstuvwxyz';
const NOTE_LINE = /^([a-z])\. (\S(?:.*\S)?)$/;
const TAKEN = /^(.*\S) → issue #([1-9]\d*)$/;

/**
 * What `.claude/state/tasks/<id>/review-notes.md` holds: each heading only with lines under it,
 * the notes' first, a blank line under each heading and between the two sections, a newline at
 * the end (LF or CRLF), the letters in one run from `a`, a finding's issue after ` → issue #`. Null for any
 * other text: the file is a verb's, and a text it did not print is not drawn as if it were.
 */
export const parseReviewNotes = (text: string): ReviewNotes | null => {
  // CRLF line ends are taken as LF ones; a lone CR is not a line end and fails its line.
  const plain = text.replaceAll('\r\n', '\n');
  if (!plain.endsWith('\n')) return null;
  const lines = plain.slice(0, -1).split('\n');
  const notes: ReviewNotes['notes'] = [];
  const findings: ReviewNotes['findings'] = [];
  let at = 0;
  for (const heading of [NOTES_HEADING, FINDINGS_HEADING]) {
    if (lines[at] !== heading) continue;
    if (lines[at + 1] !== '') return null;
    at += 2;
    const before = notes.length + findings.length;
    while (at < lines.length && lines[at] !== '') {
      const line = NOTE_LINE.exec(lines[at] ?? '');
      const letter = line?.[1];
      const rest = line?.[2];
      if (letter === undefined || rest === undefined) return null;
      if (letter !== LETTERS[notes.length + findings.length]) return null;
      if (heading === NOTES_HEADING) {
        if (rest.includes('→ issue #')) return null;
        notes.push({ letter, title: rest });
      } else {
        const taken = TAKEN.exec(rest);
        findings.push({
          letter,
          title: taken?.[1] ?? rest,
          issue: taken?.[2] === undefined ? null : Number(taken[2]),
        });
      }
      at += 1;
    }
    if (notes.length + findings.length === before) return null;
    if (at < lines.length) at += 1;
  }
  if (at < lines.length || notes.length + findings.length === 0) return null;
  return { notes, findings };
};

/**
 * What the merge gate draws of a task and its PR: the review's notes, and the steps of the PR
 * while it is open. A value stored before #873 lacks both fields, and outlives a reload: it
 * reads as none.
 */
export const mergeGateLists = (
  view: TaskView,
  pr: GitHubPr | null,
): { reviewNotes: ReviewNotes | null; trySteps: TrySteps | null } => ({
  reviewNotes: view.reviewNotes ?? null,
  trySteps: pr?.state === 'open' ? (pr.trySteps ?? null) : null,
});
