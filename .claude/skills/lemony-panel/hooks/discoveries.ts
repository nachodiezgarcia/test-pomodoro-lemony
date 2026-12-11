// A task's open discoveries, from `discoveries.md` (lemony's `raise-discovery`, step 2). The
// header line has a fixed shape; the fields under it are free text. An entry is open while
// the Orchestrator has not appended its `**Resolution**` block.
import type { OpenDiscovery } from '../types';

// What each tag of the taxonomy means to the person, as the box's title says it.
const KINDS: Readonly<Record<string, string>> = {
  T1: 'the code contradicts the plan',
  T2: 'the plan leaves a decision open',
  T3: 'the plan reaches out of scope',
  T4: 'what the plan builds already exists',
  T5: 'the plan cannot be built as written',
  T6: 'the plan breaks a project convention',
};

// The roles a discovery's context names first, as lemony's agents are called.
const ROLES = [
  'Orchestrator',
  'Planner',
  'Implementer',
  'Reviewer',
  'Architect',
];

/**
 * The text of a `- **<name>:**` field, up to the next line of the entry's own list (another
 * field, or the `- paused_from:` line the Orchestrator adds), a blank line or a block; null
 * when absent. A field's own sub-list is indented, so it stays in.
 */
const fieldOf = (entry: string, name: string): string | null => {
  const match = new RegExp(
    `\\*\\*${name}:\\*\\*([\\s\\S]*?)(?=\\n- |\\n\\s*\\n|\\n\\*\\*Resolution|\\n## |$)`,
  ).exec(entry);
  const text = match?.[1]?.replace(/\s+/g, ' ').trim();
  return text === undefined || text === '' ? null : text;
};

/**
 * The options a text marks with letters, `(a) … (b) …`, in order from (a) and at least two,
 * each with the words after its mark, and the words before the first mark; null when the
 * text marks none that way. A text that puts each letter after its option instead ("reject
 * it (a), or measure it (b)?") keeps its letters with no words: where its first option
 * starts cannot be told, so that text is shown whole.
 */
export const lettered = (
  text: string,
): {
  lead: string | null;
  options: { letter: string; text: string }[];
} | null => {
  const marks = [...text.matchAll(/\*{0,2}\(([a-h])\)\*{0,2}/g)];
  const options: { letter: string; text: string }[] = [];
  for (const [index, mark] of marks.entries()) {
    const letter = mark[1] ?? '';
    // Only the run a, b, c… counts: a letter out of turn is part of the text around it.
    if (letter !== String.fromCharCode(97 + options.length)) continue;
    const start = (mark.index ?? 0) + mark[0].length;
    const next = marks
      .slice(index + 1)
      .find((one) => one[1] === String.fromCharCode(98 + options.length));
    const words = text
      .slice(start, next?.index ?? text.length)
      .trim()
      .replace(/^[-–—:]\s*/, '')
      // In a list, the next option's bullet ends this one's run.
      .replace(/\s*[-*]$/, '')
      .replace(/(,?\s+or|,|;)$/, '')
      .replace(/\?$/, '')
      // Bold that spans a mark and the words after it leaves stray marks behind.
      .replaceAll('**', '')
      .trim();
    options.push({ letter, text: words });
  }
  if (options.length < 2) return null;
  const first = marks.find((mark) => mark[1] === 'a');
  const afterFirst = text
    .slice((first?.index ?? 0) + (first?.[0].length ?? 0))
    .trimStart();
  if (afterFirst === '' || /^([,;?]|or\b)/.test(afterFirst)) {
    return {
      lead: null,
      options: options.map(({ letter }) => ({ letter, text: '' })),
    };
  }
  const lead = text
    .slice(0, first?.index ?? 0)
    .trim()
    .replace(/[:,—–-]\s*$/, '')
    .trim();
  return { lead, options };
};

/** The open entries of a `discoveries.md`, in the order raised. */
export const parseDiscoveries = (text: string): OpenDiscovery[] =>
  text
    .split(/^(?=## D\d)/m)
    .filter(
      (entry) => /^## D\d/.test(entry) && !entry.includes('**Resolution**'),
    )
    .map((entry) => {
      const header = entry.split('\n')[0] ?? '';
      const id = /^## (D\d+)/.exec(header)?.[1] ?? 'D?';
      const tag = /\b(T[1-6])\b/.exec(header)?.[1] ?? null;
      const context = fieldOf(entry, 'Subtask context') ?? '';
      const question = fieldOf(entry, 'Question');
      const proposed = fieldOf(entry, 'Proposed');
      // The question usually names each option in a few words; the proposal at length.
      const fromQuestion = question === null ? null : lettered(question);
      const fromProposed = proposed === null ? null : lettered(proposed);
      // A question that only names the letters ("Which: (a), (b) or (c)?") leaves their
      // words to the proposal, when the proposal marks the same options.
      const isBare =
        fromQuestion !== null &&
        fromQuestion.options.every((option) => option.text === '');
      const options =
        isBare &&
        fromProposed !== null &&
        fromProposed.lead !== null &&
        fromProposed.options.length === fromQuestion.options.length
          ? fromProposed
          : (fromQuestion ?? fromProposed);
      return {
        id,
        tag,
        kind: tag === null ? null : (KINDS[tag] ?? null),
        raised: /raised (\d{4}-\d\d-\d\d)/.exec(header)?.[1] ?? null,
        raisedBy: ROLES.find((role) => context.startsWith(role)) ?? null,
        // Cut from the question, its options are drawn apart: what is left is its lead.
        question:
          fromQuestion === null || fromQuestion.lead === null
            ? question
            : fromQuestion.lead === ''
              ? null
              : fromQuestion.lead.replace(/\??$/, '?'),
        options: options?.options ?? [],
        // A proposal with no lettered options is shown as written.
        prose: options === null ? proposed : null,
      };
    });
