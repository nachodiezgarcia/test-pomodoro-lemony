// What GitHub says of the task in hand, read through the `gh` CLI the project already uses
// (lemony's `task_storage`). Pure: each function takes what `gh` printed. No model call.
import type {
  FailedCheck,
  GitHubError,
  GitHubPr,
  GitHubReading,
  TrySteps,
} from '../types';

/** The `task_storage` block of `harness.config.yml`: its type and repository. */
export const parseTaskStorage = (
  yaml: string,
): { type: string; repo: string | null } | null => {
  const block = /^task_storage:\s*\n((?:[ \t]+.*\n?)*)/m.exec(yaml)?.[1];
  if (block === undefined) return null;
  const type = /^\s+type:\s*['"]?([\w-]+)/m.exec(block)?.[1];
  const repo = /^\s+repo:\s*['"]?([\w.-]+\/[\w.-]+)/m.exec(block)?.[1] ?? null;
  return type === undefined ? null : { type, repo };
};

/** An issue's or a PR's page on github.com, for `owner/name` as `task_storage` names it. */
export const githubUrl = (
  repo: string,
  kind: 'issues' | 'pull',
  num: string,
): string => `https://github.com/${repo}/${kind}/${num}`;

/** What went wrong in a `gh` call, from its stderr, as the person can act on it. */
export const classifyGhError = (stderr: string): GitHubError => {
  const first = stderr.trim().split('\n')[0] ?? '';
  if (/HTTP 401|gh auth login|not logged in/i.test(stderr)) {
    return { kind: 'auth', text: 'gh is not logged in: run gh auth login.' };
  }
  if (/Could not resolve to a Repository/i.test(stderr)) {
    return {
      kind: 'not-found',
      text: 'The repository in task_storage is not found on GitHub.',
    };
  }
  if (
    /dial tcp|no such host|connection refused|timeout|network is unreachable|proxyconnect/i.test(
      stderr,
    )
  ) {
    return { kind: 'offline', text: 'No connection to GitHub.' };
  }
  return {
    kind: 'other',
    text: first === '' ? 'gh failed with no message.' : first,
  };
};

/**
 * The issue's state, its `harness:status:*` label, its assignees and whether it carries
 * `harness:needs-design`, from `gh issue view --json`.
 */
export const parseIssue = (json: string): GitHubReading['issue'] => {
  const raw = JSON.parse(json) as {
    state: string;
    labels: { name: string }[];
    assignees: { login: string }[];
  };
  const labels = raw.labels.map((label) => label.name);
  const status = labels.find((name) => name.startsWith('harness:status:'));
  return {
    state: raw.state === 'CLOSED' ? 'closed' : 'open',
    status:
      status === undefined ? null : status.slice('harness:status:'.length),
    assignees: raw.assignees.map((one) => one.login),
    needsDesign: labels.includes('harness:needs-design'),
  };
};

/**
 * The task's PR among those `gh pr list --search head:<branch>` found: an open one first,
 * else the newest. Null when there is none. GitHub's `head:` matches the start of a branch's
 * name, so `head:harness/closeout-10` also finds `harness/closeout-104`: with `branch`, only
 * a PR whose `headRefName` is that branch counts.
 */
export const pickPr = (
  json: string,
  branch?: string,
): Omit<GitHubPr, 'checks' | 'conversations'> | null => {
  const found = (
    JSON.parse(json) as {
      number: number;
      state: string;
      isDraft: boolean;
      headRefName?: string;
      body?: unknown;
    }[]
  ).filter((pr) => branch === undefined || pr.headRefName === branch);
  const open = found.filter((pr) => pr.state === 'OPEN');
  const pick = (open.length > 0 ? open : found).toSorted(
    (a, b) => b.number - a.number,
  )[0];
  if (pick === undefined) return null;
  return {
    number: pick.number,
    state:
      pick.state === 'MERGED'
        ? 'merged'
        : pick.state === 'CLOSED'
          ? 'closed'
          : 'open',
    isDraft: pick.isDraft,
    trySteps: typeof pick.body === 'string' ? parseTrySteps(pick.body) : null,
  };
};

// The merge gate's block at the end of a task PR's description, as `lemony issue-body
// answer-block` writes it (`src/issue-body/answer-block.ts`), and its section of the steps.
const ANSWER_BLOCK_START = '<!-- lemony:needs-answer:start -->';
const ANSWER_BLOCK_END = '<!-- lemony:needs-answer:end -->';
const TRY_HEADING = '## How to try it';
// A step: a numbered line at the start of the line. Three digits at most: its number is
// drawn in a column of its own, as wide as the widest.
const STEP = /^(\d{1,3})[.)][ \t]+(.*)$/;
// A line that opens or closes a fenced block, and a nested list's item.
const FENCE = /^\s*(`{3,}|~{3,})/;
const NESTED = /^\s+(?:[-*+]|\d+[.)])\s/;

// The PR's description is anyone's with write access to the repository: what is drawn of it
// is bounded, as the panel bounds the other text it reads from GitHub.
/** The most of a step, or of the checks line, that is drawn, in characters, its ellipsis counted. */
export const TRY_STEP_MAX = 500;
/** The most rows of steps that are drawn. */
export const TRY_STEPS_MAX = 30;

/** A line of a step without the indent of the step's text, `indent` spaces at most. */
const dedent = (line: string, indent: number): string =>
  line.replace(new RegExp(`^ {0,${indent}}`), '');

/** A text cut to `TRY_STEP_MAX` characters, by code point, and closed with an ellipsis. */
const bounded = (text: string): { text: string; isCut: boolean } => {
  const letters = [...text];
  return letters.length <= TRY_STEP_MAX
    ? { text, isCut: false }
    : {
        text: `${letters.slice(0, TRY_STEP_MAX - 1).join('')}…`,
        isCut: true,
      };
};

/**
 * The steps to try the change, from the `How to try it` section of the merge gate's block in a
 * PR's description (#873): the block's last start marker, its heading, then each line to the
 * next heading or the block's end, a fenced block's lines included whatever they hold.
 *
 * A numbered line at the start of the line starts a step. What follows it is the step's too:
 * a line right under it, run on with a space; an indented line, a nested list's item or a
 * fenced block, kept on lines of their own (`\n`), each line without the indent of the step's
 * text; after a blank line, an indented line or a fenced block, as a paragraph of its own. An
 * unnumbered line that is not, before any step or after a blank line, stands on its own, with
 * the lines right under it. The last of those, after a blank line and with something before
 * it, is the line of the checks that ran.
 *
 * Bounded: each text to `TRY_STEP_MAX` characters and the steps to `TRY_STEPS_MAX`, and
 * `isCut` says something was left out. Null when the description holds no such section or
 * nothing under it.
 */
export const parseTrySteps = (body: string): TrySteps | null => {
  const lines = body.replaceAll('\r\n', '\n').split('\n');
  const start = lines.lastIndexOf(ANSWER_BLOCK_START);
  if (start === -1) return null;
  const heading = lines.indexOf(TRY_HEADING, start);
  if (heading === -1) return null;
  type Item = {
    number: string | null;
    text: string;
    // The columns the step's text is indented by, which its own lines drop.
    indent: number;
    hasBlock: boolean;
  };
  const items: Item[] = [];
  let current: Item | null = null;
  let isAfterBlank = false;
  // The mark that closes the fenced block the lines are in, or null outside one.
  let fence: string | null = null;
  for (const line of lines.slice(heading + 1)) {
    if (fence !== null && current !== null) {
      current.text = `${current.text}\n${dedent(line, current.indent)}`;
      const closes = FENCE.exec(line)?.[1];
      if (
        closes !== undefined &&
        closes.startsWith(fence) &&
        line.trim() === closes
      )
        fence = null;
      continue;
    }
    if (line.startsWith('## ') || line.trim() === ANSWER_BLOCK_END) break;
    if (line.trim() === '') {
      isAfterBlank = current !== null;
      continue;
    }
    const opens = FENCE.exec(line)?.[1] ?? null;
    const step = STEP.exec(line);
    if (step !== null) {
      current = {
        number: step[1] ?? '',
        text: (step[2] ?? '').trim(),
        indent: line.length - (step[2] ?? '').length,
        hasBlock: false,
      };
      items.push(current);
    } else if (
      current !== null &&
      current.number !== null &&
      (opens !== null || /^\s/.test(line))
    ) {
      // An indented line, a nested list or a fenced block: the step's own lines.
      const isOwnLine = isAfterBlank || opens !== null || NESTED.test(line);
      current.text = isOwnLine
        ? `${current.text}${isAfterBlank ? '\n\n' : '\n'}${dedent(line, current.indent)}`
        : `${current.text} ${line.trim()}`;
      current.hasBlock ||= isOwnLine;
    } else if (current !== null && !isAfterBlank) {
      current.text =
        opens === null
          ? `${current.text} ${line.trim()}`
          : `${current.text}\n${line}`;
      current.hasBlock ||= opens !== null;
    } else {
      current = {
        number: null,
        text: opens === null ? line.trim() : line,
        indent: 0,
        hasBlock: opens !== null,
      };
      items.push(current);
    }
    fence = opens;
    isAfterBlank = false;
  }
  const last = items.at(-1);
  const isChecks =
    items.length > 1 &&
    last !== undefined &&
    last.number === null &&
    !last.hasBlock;
  const checks = isChecks ? bounded(last.text) : null;
  const written = isChecks ? items.slice(0, -1) : items;
  const kept = written.slice(0, TRY_STEPS_MAX).map((item) => ({
    number: item.number,
    ...bounded(item.text),
  }));
  if (kept.length === 0 && checks === null) return null;
  return {
    steps: kept.map(({ number, text }) => ({ number, text })),
    checks: checks?.text ?? null,
    isCut:
      written.length > TRY_STEPS_MAX ||
      kept.some((step) => step.isCut) ||
      checks?.isCut === true,
  };
};

/** The longest address a `Link` takes; a longer one refuses the tree it is in. */
const LINK_MAX = 2048;

/** A check's link when it may be drawn as a `Link`: an https URL no longer than one takes. */
const linkOf = (link: unknown): string | null =>
  typeof link === 'string' &&
  link.startsWith('https://') &&
  link.length <= LINK_MAX
    ? link
    : null;

/**
 * The PR's checks from `gh pr checks --json name,bucket,link`; none when gh reports none. A
 * failed check's link is drawn as a link: anything but an https URL no longer than a `Link`
 * takes is no link.
 */
export const parseChecks = (stdout: string): GitHubPr['checks'] => {
  const text = stdout.trim();
  if (text === '' || !text.startsWith('['))
    return { total: 0, done: 0, failed: [], pending: [] };
  const found = JSON.parse(text) as {
    name: string;
    bucket: string;
    link?: unknown;
  }[];
  return {
    total: found.length,
    done: found.filter((check) => check.bucket !== 'pending').length,
    failed: found
      .filter((check) => check.bucket === 'fail' || check.bucket === 'cancel')
      .map((check) => ({ name: check.name, link: linkOf(check.link) })),
    pending: found
      .filter((check) => check.bucket === 'pending')
      .map((check) => linkOf(check.link))
      .filter((link) => link !== null),
  };
};

/** The GitHub Actions run of `repo` (`owner/name`, any case) a link on github.com belongs to. */
const runOf = (link: string | null, repo: string): string | undefined => {
  const prefix = `https://github.com/${repo}/actions/runs/`.toLowerCase();
  // The link's own start, lowered: the rest is cut where the prefix ends in the link itself.
  if (link === null || link.slice(0, prefix.length).toLowerCase() !== prefix)
    return undefined;
  return /^(\d+)(?:[/?#]|$)/.exec(link.slice(prefix.length))?.[1];
};

/**
 * The GitHub Actions runs to re-run for these failed checks, each once, in the order found: a
 * check counts when its link is a run of `repo` (`owner/name`, any case) on github.com. A check
 * of another service, of another repository, or with no link is not re-run, and neither is a
 * run one of the `pending` links belongs to: it is still going.
 */
export const rerunIds = (
  failed: readonly FailedCheck[],
  repo: string,
  pending: readonly string[] = [],
): string[] => {
  const going = pending.map((link) => runOf(link, repo));
  const ids: string[] = [];
  for (const { link } of failed) {
    const id = runOf(link, repo);
    if (id !== undefined && !going.includes(id) && !ids.includes(id))
      ids.push(id);
  }
  return ids;
};

/**
 * The logins `gh api repos/<repo>/assignees --jq .[].login` printed, one a line: each once, in
 * the order given. A login goes into the prompt as typed text: one with anything but letters,
 * digits, hyphens and underscores (a managed user's ends in `_<org>`) is dropped.
 */
export const parseLogins = (stdout: string): string[] => {
  const logins: string[] = [];
  for (const line of stdout.split('\n')) {
    const login = line.trim();
    if (/^[A-Za-z\d_-]+$/.test(login) && !logins.includes(login))
      logins.push(login);
  }
  return logins;
};

/** The most people one read of a repository's assignees asks for. */
export const ASSIGNEES_PAGE = 100;

/**
 * The people of one read of at most `ASSIGNEES_PAGE` assignees: none when the page came back
 * full, since there may be more. A list that long is not one to pick from: the person types
 * the user, as the option says.
 */
export const parseAssignees = (stdout: string): string[] =>
  stdout.split('\n').filter((line) => line.trim() !== '').length >=
  ASSIGNEES_PAGE
    ? []
    : parseLogins(stdout);

/** The query of a PR's review conversations, for `gh api graphql`: read-only. */
export const CONVERSATIONS_QUERY =
  'query($o:String!,$r:String!,$n:Int!){repository(owner:$o,name:$r){pullRequest(number:$n){reviewDecision reviewThreads(last:100){totalCount nodes{isResolved isOutdated}}}}}';

/**
 * A PR's review conversations from what `gh api graphql` printed for `CONVERSATIONS_QUERY`:
 * the ones not resolved, whether there are more than were read, whether changes were requested.
 * Null for anything else (not JSON, errors with no data, no such PR): not known.
 */
export const parseConversations = (
  stdout: string,
): GitHubPr['conversations'] => {
  let raw: unknown;
  try {
    raw = JSON.parse(stdout);
  } catch {
    return null;
  }
  const pr = (
    raw as {
      data?: {
        repository?: {
          pullRequest?: {
            reviewDecision?: unknown;
            reviewThreads?: { totalCount?: unknown; nodes?: unknown };
          } | null;
        } | null;
      } | null;
    } | null
  )?.data?.repository?.pullRequest;
  const threads = pr?.reviewThreads;
  if (
    threads === undefined ||
    typeof threads.totalCount !== 'number' ||
    !Array.isArray(threads.nodes)
  )
    return null;
  const nodes = threads.nodes as unknown[];
  if (
    !nodes.every(
      (node) =>
        typeof node === 'object' &&
        node !== null &&
        typeof (node as { isResolved?: unknown }).isResolved === 'boolean',
    )
  )
    return null;
  return {
    open: nodes.filter((node) => !(node as { isResolved: boolean }).isResolved)
      .length,
    isMore: threads.totalCount > 100,
    changesRequested: pr?.reviewDecision === 'CHANGES_REQUESTED',
  };
};

/** Whole minutes since a reading, for "read 12 min ago". */
/** A time of day as the person's clock shows it, `09:05:07`: when GitHub was last read. */
export const clockTime = (at: number): string => {
  const time = new Date(at);
  return [time.getHours(), time.getMinutes(), time.getSeconds()]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
};

export const minutesSince = (readAt: number, now: number): number =>
  Math.floor((now - readAt) / 60_000);

/** A reading this old, or older, is said to be stale. */
export const STALE_MINUTES = 5;
