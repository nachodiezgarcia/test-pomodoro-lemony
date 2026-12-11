// The project's slash commands, read from its own command files so the help
// tab never falls behind the catalog, and which of them fit the moment; and
// `/define` read out of a prompt that was sent as text.
import type { LemonyCommand } from '../types';

/** A command file's name and the `description:` of its frontmatter, without a leading emoji. */
export const parseCommand = (fileName: string, text: string): LemonyCommand => {
  const frontmatter = /^---\n([\s\S]*?)\n---/.exec(text)?.[1] ?? '';
  const described = /^description:\s*(.+)$/m.exec(frontmatter)?.[1] ?? '';
  return {
    name: fileName.replace(/\.md$/, ''),
    description: described.replace(/^[^\p{L}\p{N}/"'(]+/u, '').trim(),
  };
};

// What fits each of the two moments the pane can tell apart today, in the
// order shown. The mod's own reading of the commands: nothing in a command
// file says when it applies.
const WITH_TASK = ['resume', 'pause', 'spinoff'];
const WITHOUT_TASK = ['define', 'triage', 'resume', 'hotfix'];

/** The commands that fit the moment, in the table's order, and the rest by name. */
export const splitCommands = (
  commands: readonly LemonyCommand[],
  hasTask: boolean,
): { now: LemonyCommand[]; rest: LemonyCommand[] } => {
  const fitting = hasTask ? WITH_TASK : WITHOUT_TASK;
  const byName = new Map(commands.map((command) => [command.name, command]));
  return {
    now: fitting.flatMap((name) => byName.get(name) ?? []),
    rest: commands
      .filter((command) => !fitting.includes(command.name))
      .sort((a, b) => a.name.localeCompare(b.name)),
  };
};

// How Claude Code hands over a paste of four lines or more, or a long one: the text inside a
// block whose closing tag repeats the opening one's id (`<pasted_content id="e866">`, measured
// on 2.1.333).
const PASTE_OPEN = '<pasted_content id="';
const DEFINE = '/define';

/**
 * What follows `/define` in a prompt sent as text: `/define` at its start, alone or at the start
 * of a pasted block, then whitespace or the end. Inside a block the topic ends at its closing
 * tag. Null when the prompt does not start so. Read with string operations: the text is
 * whatever was pasted, of any length.
 */
export const definedTopic = (text: string): string | null => {
  let body = text.trimStart();
  if (body.startsWith(PASTE_OPEN)) {
    const idEnd = body.indexOf('"', PASTE_OPEN.length);
    if (idEnd === -1 || body[idEnd + 1] !== '>') return null;
    const close = `</pasted_content id="${body.slice(PASTE_OPEN.length, idEnd)}">`;
    body = body.slice(idEnd + 2);
    const closeAt = body.indexOf(close);
    body = (closeAt === -1 ? body : body.slice(0, closeAt)).trimStart();
  }
  if (!body.startsWith(DEFINE)) return null;
  const rest = body.slice(DEFINE.length);
  // `/definex` is another word: `/define` ends at whitespace or at the end.
  if (rest !== '' && rest.trimStart() === rest) return null;
  return rest.trim();
};
