// What the main session asked the person at the end of its last turn, read from the turn's
// final visible text (`turn.complete`'s `answer`). A question asked in the chat leaves no
// file and no dialog: this text is the only place it can be read.
import type { ChatAsk } from '../types';

type Option = ChatAsk['options'][number];

/**
 * A line without the marks markdown sets before it: the `> ` of a quote, which lemony's gates
 * are shown in, and the `## ` of a heading. What indents the text after a quote mark stays.
 */
const bare = (line: string): string =>
  line.replace(/^\s*(?:>[ \t]?)+/, '').replace(/^\s*#{1,6}\s+/, '');

/**
 * The sentences of a line that end in a question mark, wherever they sit in it: a question
 * can be followed by a sentence that explains it (`should I merge PR #5? It would be squashed`).
 */
const questionsOf = (line: string): string[] => {
  const plain = line
    .replaceAll('**', '')
    .trim()
    .replace(/^[-*]\s+/, '');
  // A sentence ends at `.`, `!`, `?` or `:` followed by a space.
  const sentences = plain.split(/(?<=[.!?:])\s+(?=\S)/);
  return sentences
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.endsWith('?'))
    .map((sentence) => sentence.charAt(0).toUpperCase() + sentence.slice(1));
};

const clean = (text: string): string =>
  text.replaceAll('**', '').replace(/\s+/g, ' ').trim();

/**
 * An option as the pane shows it: its name, the bold words its writer opened it with
 * (`**Stop here** — the task waits`, `**Stop here:** the task waits`), without the colon or the
 * full stop that closes them, and its detail, the rest without the dash or the colon that led
 * into it. Every option of lemony's gate before code and of its design stop opens so.
 *
 * Only that shape gives a name: the bold words open the option, and a space, a colon and a
 * space, or the option's end follows their closing mark, the four ways recorded sessions write
 * it. Anything else (`**Merge it**, squashed`, `***both***`, a mark never closed) has no name,
 * and its detail is its whole text: nothing here guesses where a name would end.
 */
const named = (raw: string, text: string): Pick<Option, 'name' | 'detail'> => {
  const lead = clean(
    /^\s*\*\*((?:(?!\*\*).)+)\*\*(?=:?(?:\s|$))/s.exec(raw)?.[1] ?? '',
  );
  const name = lead.replace(/(?<!\.)[.:]$/, '').trim();
  return name === '' || !text.startsWith(lead)
    ? { name: null, detail: text }
    : {
        name,
        detail: text
          .slice(lead.length)
          .trim()
          .replace(/^[—–:-](?:\s+|$)/, ''),
      };
};

/** A run of options and the lines it takes: `from` its first, `to` the one after its last. */
type Found = { options: Option[]; from: number; to: number };

/**
 * The numbered list that starts at a line (`1. …` or `1) …`, from 1, at least two), read as
 * markdown draws its paragraphs: an item runs on over the lines written under it, indented or
 * not, and a blank line ends the list unless the next item follows it. (A bullet, a fence or a
 * table written right under an item, with no blank line, runs on into it too.) The numbers only grow: lemony's
 * gate keeps its numbers when it leaves an option out (`1.`, `2.`, `4.`). A list of questions
 * is what the turn asks, not what it offers: it gives no options.
 */
const listAt = (lines: readonly string[], start: number): Found | null => {
  const options: { number: string; text: string }[] = [];
  // The first item is 1, and each one after it a greater number.
  const follows = (number: string | undefined): boolean => {
    const before = options.at(-1);
    return before === undefined
      ? number === '1'
      : Number(number) > Number(before.number);
  };
  let to = start;
  for (let at = start; at < lines.length; at += 1) {
    const line = lines[at] ?? '';
    const item = /^\s*(\d+)[.)]\s+(.+)$/.exec(line);
    if (item !== null) {
      if (!follows(item[1])) break;
      options.push({ number: item[1] ?? '', text: item[2] ?? '' });
      to = at + 1;
      continue;
    }
    const last = options.at(-1);
    if (last === undefined) break;
    if (line.trim() === '') {
      let next = at + 1;
      while (next < lines.length && (lines[next] ?? '').trim() === '')
        next += 1;
      if (!follows(/^\s*(\d+)[.)]\s+/.exec(lines[next] ?? '')?.[1])) break;
      continue;
    }
    last.text = `${last.text} ${line.trim()}`;
    to = at + 1;
  }
  const listed = options.map((one) => {
    const text = clean(one.text);
    return { number: one.number, text, ...named(one.text, text) };
  });
  return listed.length < 2 || listed.every((one) => one.text.endsWith('?'))
    ? null
    : { options: listed, from: start, to };
};

/**
 * The options a paragraph names inside its sentences, as lemony's merge gate and design stop
 * do: `… is here: <url>. (1) merge it yourself, (2) I'll merge it, or (3) …`, from 1, at least
 * two. The first mark opens a sentence, as in both of lemony's:
 * `two things remain: (1) the docs and (2) the flake` numbers the parts of a report, and offers
 * nothing. Each one's text runs to the next mark, without the comma, the semicolon or the word
 * (`or`, `and`, `o`, `y`) that joins it to the next.
 *
 * Not told apart: an option whose own text holds the next number in brackets ends there, and a
 * gate reworded to lead into its options with a colon, a dash or no full stop reads as a report:
 * it gets no buttons, and the person answers in the chat.
 */
const inlineIn = (paragraph: string): Option[] => {
  const marks = [...paragraph.matchAll(/\((\d+)\)\s+/g)];
  const first = marks.findIndex((mark) => mark[1] === '1');
  const opening = marks[first];
  if (opening === undefined) return [];
  const before = paragraph.slice(0, opening.index).replace(/[\s*_]+$/, '');
  if (before !== '' && !/[.?!]$/.test(before)) return [];
  const options: Option[] = [];
  for (const [index, mark] of marks.slice(first).entries()) {
    if (mark[1] !== String(index + 1)) break;
    const next = marks[first + index + 1];
    const isJoined = next !== undefined && next[1] === String(index + 2);
    const raw = paragraph.slice(
      mark.index + mark[0].length,
      isJoined ? next.index : paragraph.length,
    );
    const text = isJoined
      ? clean(raw).replace(/[,;]?(?:\s+(?:or|and|o|y))?$/i, '')
      : clean(raw);
    options.push({ number: mark[1], text, ...named(raw, text) });
  }
  return options.length < 2 ? [] : options;
};

/**
 * The option that hands the task on: the first whose text gives the example of its own number
 * followed by a GitHub user (`4 @ana`, in a code span or not). An example with another number
 * belongs to another option and does not count, and neither does a number that is the end of
 * something else (`#4 @ana`, `v4 @next`) or a user that is the start of an address (`4 @x.com`).
 */
const handsOnOf = (options: readonly Option[]): string | null =>
  options.find((option) =>
    [
      ...option.text.matchAll(/(?<![\w@#])(\d+) @[A-Za-z\d_-]+(?![\w-]|\.\w)/g),
    ].some((example) => example[1] === option.number),
  )?.number ?? null;

/** Each paragraph of the text: its lines, from `from` to the line before `to`, joined. */
const paragraphsOf = (
  lines: readonly string[],
): { from: number; to: number; text: string }[] => {
  const found: { from: number; to: number; text: string }[] = [];
  let from: number | null = null;
  for (const [at, line] of [...lines, ''].entries()) {
    if (line.trim() !== '') {
      from ??= at;
      continue;
    }
    if (from === null) continue;
    found.push({ from, to: at, text: lines.slice(from, at).join(' ') });
    from = null;
  }
  return found;
};

/** What a turn's final text asks, and the question its options answer (`chatAsked`). */
type Read = { ask: ChatAsk | null; asked: string | null };

const readAsk = (answer: string): Read => {
  const lines = answer.split(/\r?\n/).map(bare);
  const questions = lines.flatMap(questionsOf);
  // The questions of the nearest line above, anywhere in it: lemony's gate goes on after its
  // question on the same line (`**How do we go on?** You can also change a call`).
  const questionsAbove = (from: number): string[] => {
    let at = from - 1;
    while (at >= 0 && (lines[at] ?? '').trim() === '') at -= 1;
    return questionsOf(lines[at] ?? '');
  };
  const asksAbove = (from: number): boolean => questionsAbove(from).length > 0;

  let options: Option[] = [];
  let asked: string | null = null;
  let found = -1;
  let upTo = 0;
  for (const [at] of lines.entries()) {
    if (at < upTo) continue;
    const list = listAt(lines, at);
    if (list === null) continue;
    upTo = list.to;
    if (asksAbove(list.from)) {
      options = list.options;
      asked = questionsAbove(list.from).at(-1) ?? null;
      found = list.from;
    }
  }

  const paragraphs = paragraphsOf(lines);
  for (const [index, paragraph] of paragraphs.entries()) {
    const named = inlineIn(paragraph.text);
    if (named.length === 0) continue;
    const before = paragraph.text.slice(0, paragraph.text.indexOf('(1)'));
    const askedBefore =
      questionsOf(before).at(-1) ?? questionsAbove(paragraph.from).at(-1);
    const isAsked = askedBefore !== undefined;
    const isLastSaid = paragraphs
      .slice(index + 1)
      .every(
        (later) =>
          questionsOf(later.text).length > 0 &&
          inlineIn(later.text).length === 0,
      );
    if ((isAsked || isLastSaid) && paragraph.from > found) {
      options = named;
      asked = askedBefore ?? null;
      found = paragraph.from;
    }
  }

  return {
    ask:
      questions.length === 0 && options.length === 0
        ? null
        : { questions, options, handsOn: handsOnOf(options) },
    asked,
  };
};

// The pane reads the same answer at every draw: the last one read is kept.
let last: ({ answer: string } & Read) | null = null;

const readOnce = (answer: string): Read => {
  if (last?.answer !== answer) last = { answer, ...readAsk(answer) };
  return last;
};

/**
 * The questions a turn's final text asks, in order, and the numbered options it gives the
 * person to answer with. Null when it asks nothing and offers no options.
 *
 * The options are one of two things, the later in the text when it holds both:
 * - a numbered list (`1. …`, `2. …`) whose nearest line above asks a question;
 * - the options a paragraph names inside its sentences (`(1) …, (2) …`), when a question
 *   comes before them, in the paragraph or on the line above it, or when the paragraph is the
 *   last thing said, only questions after it: lemony's merge gate ends on such a paragraph and
 *   asks nothing in words.
 * A numbered list no question leads to is a report, and gives no options.
 *
 * Not told apart: such a paragraph with a remark after it gives no options (the person
 * answers in the chat, as before); a quote of an earlier question with its list reads as asked
 * again; and so does a report whose list follows a line that holds a question
 * (`What changed? Three things:`).
 */
export const chatAsk = (answer: string): ChatAsk | null => readOnce(answer).ask;

/**
 * The question a turn's options answer, of the questions `chatAsk` reads: the last one on the
 * nearest line above the list, or, for options named in a paragraph, the last one before them
 * in it, else on the line above it. Null with no options, or with options no question leads
 * to (lemony's merge gate before #873). The merge gate's box asks it alone: the gate's message
 * holds the review's notes and the steps to try the change, free text a question mark can end.
 */
export const chatAsked = (answer: string): string | null =>
  readOnce(answer).asked;

/**
 * The words of the merge gate's first option, as the catalog quotes them in English: in a list
 * (`1. **Merge it yourself** — in GitHub or with \`gh\`.`) and in the older sentence
 * (`(1) merge it yourself, (2) …`). A spec in `src/` reads this line and checks the catalog's
 * quote still holds them.
 */
export const GATE_FIRST_OPTION = 'Merge it yourself';

/**
 * Whether the options a turn gives are the merge gate's own: its first option holds the gate's
 * first words, in either case. Another question at the merge stage (checks red, a stale
 * approval, no checks seen) gives options of its own.
 */
export const isMergeGateAsk = (ask: ChatAsk | null): boolean =>
  ask?.options[0]?.text
    .toLowerCase()
    .includes(GATE_FIRST_OPTION.toLowerCase()) ?? false;
