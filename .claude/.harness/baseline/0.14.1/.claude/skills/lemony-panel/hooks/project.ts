// The Project tab's list: lemony's open tasks as GitHub lists them, joined with the task
// folders of this checkout, the cut features whose parts some of them are, and the filters the
// person narrows the list with. Pure: each function takes what `gh` printed or what was read
// already. No model call.
import type {
  FeatureHead,
  FeaturePart,
  HubFeature,
  HubTask,
  PartIssue,
  PartWait,
  ProjectEntry,
  ProjectFilter,
  ProjectRow,
  ProjectTask,
} from '../types';

/** The status labels of a task that is not done, as lemony's flow writes them. */
const OPEN_STATUSES = [
  'pending',
  'planning',
  'plan-ready',
  'in-progress',
  'in-review',
  'paused-for-clarification',
  'closeout-pending',
  'spec-in-progress',
  'spec-ready',
] as const;

const STATUS_PREFIX = 'harness:status:';

/** How many tasks one reading lists; one more is asked for, to know that there are more. */
export const HUB_TASKS_MAX = 100;

/**
 * The arguments of the one `gh` call that lists a repository's open lemony tasks: the open
 * issues that carry any status label of a task not done, the most recently active first.
 */
export const hubTasksArgs = (repo: string): string[] => [
  'issue',
  'list',
  '-R',
  repo,
  '--state',
  'open',
  '--limit',
  String(HUB_TASKS_MAX + 1),
  '--search',
  `label:${OPEN_STATUSES.map((status) => `"${STATUS_PREFIX}${status}"`).join(',')} sort:updated-desc`,
  '--json',
  'number,title,labels,assignees',
];

// A login and a title are drawn: each is bounded before it reaches a prop.
const TITLE_MAX = 200;
// Letters, digits, hyphens and underscores, the characters `parseLogins` takes: a managed
// user's login ends in `_<org>`, and can pass the 39 characters of a personal one. One that
// is longer or holds anything else is no login of GitHub's, and is dropped.
const LOGIN = /^[A-Za-z\d_-]{1,64}$/;

/**
 * A text with nothing in it the pane refuses to draw. The engine draws no tree that holds a
 * control character, in a `Text` or in an `Input`'s value: measured on every character of
 * Unicode's control category, all of which it refuses but the tab (and, in an `Input`, the
 * line breaks), and on the format characters (a right-to-left mark, a zero-width space),
 * which it draws. The whole category goes: none of it belongs in a row of the pane.
 */
export const drawable = (text: string): string => text.replace(/\p{Cc}/gu, ' ');

/**
 * A `Markdown`'s text with nothing in it the engine refuses: as `drawable`, but the tab and the
 * line break stay, the two control characters a `Markdown` takes. A carriage return goes, with
 * no space where it was before a line break.
 */
export const drawableMarkdown = (text: string): string =>
  text.replace(/\r\n/g, '\n').replace(/[^\P{Cc}\t\n]/gu, ' ');

/** A task from an issue's number, title, labels and assignees; null for one that carries no status label. */
const hubTaskOf = (issue: Record<string, unknown>): HubTask | null => {
  if (typeof issue.number !== 'number' || !Number.isInteger(issue.number))
    return null;
  const labels = (Array.isArray(issue.labels) ? issue.labels : [])
    .map((label: unknown) =>
      typeof label === 'object' && label !== null
        ? (label as Record<string, unknown>).name
        : null,
    )
    .filter((name): name is string => typeof name === 'string');
  const status = labels
    .find((name) => name.startsWith(STATUS_PREFIX))
    ?.slice(STATUS_PREFIX.length);
  if (status === undefined) return null;
  return {
    id: String(issue.number),
    title:
      typeof issue.title === 'string'
        ? drawable(issue.title).replace(/\s+/g, ' ').trim().slice(0, TITLE_MAX)
        : '',
    status,
    assignees: (Array.isArray(issue.assignees) ? issue.assignees : [])
      .map((who: unknown) =>
        typeof who === 'object' && who !== null
          ? (who as Record<string, unknown>).login
          : null,
      )
      .filter(
        (login): login is string =>
          typeof login === 'string' && LOGIN.test(login),
      ),
    isPaused: labels.includes('harness:paused'),
    waits: labels.includes('harness:waits:owner')
      ? 'owner'
      : labels.includes('harness:waits:designer')
        ? 'designer'
        : null,
    needsDesign: labels.includes('harness:needs-design'),
  };
};

/**
 * The tasks `gh issue list --json number,title,labels,assignees` printed; null for an answer
 * that is no list, which is not a repository with no task.
 */
export const parseHubTasks = (
  stdout: string,
): { tasks: HubTask[]; isMore: boolean } | null => {
  let raw: unknown;
  try {
    raw = JSON.parse(stdout);
  } catch {
    return null;
  }
  if (!Array.isArray(raw)) return null;
  const tasks = (raw as unknown[]).flatMap((one) => {
    const task =
      typeof one === 'object' && one !== null
        ? hubTaskOf(one as Record<string, unknown>)
        : null;
    return task === null ? [] : [task];
  });
  return {
    tasks: tasks.slice(0, HUB_TASKS_MAX),
    isMore: tasks.length > HUB_TASKS_MAX,
  };
};

/** How many cut features one reading lists: each comes with its whole plan. */
export const HUB_FEATURES_MAX = 30;

/**
 * The arguments of the one `gh` call that lists a repository's cut features: the open issues
 * that hold a partition plan, each with the plan itself. They carry no status label, so the
 * call for the tasks does not list them.
 */
export const hubFeaturesArgs = (repo: string): string[] => [
  'issue',
  'list',
  '-R',
  repo,
  '--state',
  'open',
  '--label',
  'harness:partition-plan',
  '--limit',
  String(HUB_FEATURES_MAX),
  '--json',
  'number,title,body',
];

// A plan is read line by line, and a line longer than any row lemony writes is none of them.
const PLAN_LINE_MAX = 2000;
const PLAN_PARTS_MAX = 100;
const PLAN_TITLE = /^Partition plan\s*[—–-]\s*/i;
// The shapes of a plan, as `lemony issue-body` writes and reads them (its
// `issue-body.constant.ts`): a row is `- [ ] Part <k> — <slice>` followed by its state.
const SECTION_END = /^#{1,2} /;
const STATUS_ROW = /^- \[( |x)\] Part (\d{1,4}) — (.+)$/;
// An issue's number is kept without the zeros a hand may have put in front of it: GitHub's
// query language refuses a number that starts with one.
const ROW_OPENED =
  / → #0*([1-9]\d{0,8}) ([a-z][a-z-]*)(?: \(stacked on #0*([1-9]\d{0,8})\))?$/;
// A dropped row is ticked and ends in ` — dropped <date> (<why>)`, after the issue it had.
const ROW_DROP = / — dropped \d{4}-\d{2}-\d{2} \(/g;
const ROW_DROPPED_ISSUE = / → #0*([1-9]\d{0,8})$/;

/** The lines of the one section a heading opens, down to the next heading; none when it is missing. */
const sectionLines = (lines: readonly string[], heading: RegExp): string[] => {
  const start = lines.findIndex((line) => heading.test(line));
  if (start === -1) return [];
  const after = lines.findIndex(
    (line, index) => index > start && SECTION_END.test(line),
  );
  return lines.slice(start + 1, after === -1 ? undefined : after);
};

/**
 * What a row of a plan says of its part, by how it ends. A ticked row is a part merged or
 * dropped: dropped when it ends in a dated drop, whose issue is the one named before it (before
 * an earlier one, when the reason quotes a drop itself).
 */
const rowOf = (
  isTicked: boolean,
  rest: string,
): Pick<FeaturePart, 'issue' | 'state' | 'stackedOn'> => {
  const opened = ROW_OPENED.exec(rest);
  if (opened !== null)
    return {
      issue: opened[1] ?? null,
      state: isTicked ? 'merged' : 'open',
      stackedOn: opened[3] ?? null,
    };
  const drops = [...rest.matchAll(ROW_DROP)].map((drop) => drop.index);
  if (isTicked && drops.length > 0 && rest.endsWith(')'))
    return {
      issue:
        drops
          .toReversed()
          .map((at) => ROW_DROPPED_ISSUE.exec(rest.slice(0, at))?.[1])
          .find((issue) => issue !== undefined) ?? null,
      state: 'dropped',
      stackedOn: null,
    };
  return {
    issue: null,
    state: isTicked ? 'merged' : 'no-issue',
    stackedOn: null,
  };
};

/** The parts of a partition plan: its `## Status` rows, each once. */
const partsOf = (body: string): FeaturePart[] => {
  const lines = body
    .split(/\r?\n/)
    .map((line) => line.trimEnd())
    .filter((line) => line.length <= PLAN_LINE_MAX);
  const parts: FeaturePart[] = [];
  for (const line of sectionLines(lines, /^## Status$/)) {
    const row = STATUS_ROW.exec(line);
    if (row === null) continue;
    const [, mark = ' ', digits = '', rest = ''] = row;
    const number = Number(digits);
    if (parts.some((part) => part.number === number)) continue;
    parts.push({ number, ...rowOf(mark === 'x', rest), depends: [] });
    if (parts.length === PLAN_PARTS_MAX) break;
  }
  return parts;
};

/**
 * The cut features `gh issue list --json number,title,body` printed, each with the parts its
 * plan holds, as the plan's rows give them; null for an answer that is no list. An issue whose
 * body holds no part is none.
 */
export const parseHubFeatures = (stdout: string): HubFeature[] | null => {
  let raw: unknown;
  try {
    raw = JSON.parse(stdout);
  } catch {
    return null;
  }
  if (!Array.isArray(raw)) return null;
  const features: HubFeature[] = [];
  for (const one of (raw as unknown[]).slice(0, HUB_FEATURES_MAX)) {
    if (typeof one !== 'object' || one === null) continue;
    const issue = one as Record<string, unknown>;
    if (typeof issue.number !== 'number' || !Number.isInteger(issue.number))
      continue;
    const parts = typeof issue.body === 'string' ? partsOf(issue.body) : [];
    if (parts.length === 0) continue;
    features.push({
      id: String(issue.number),
      title:
        typeof issue.title === 'string'
          ? drawable(issue.title)
              .replace(/\s+/g, ' ')
              .trim()
              .replace(PLAN_TITLE, '')
              .slice(0, TITLE_MAX)
          : '',
      parts,
    });
  }
  return features;
};

/** How many parts' issues one reading asks GitHub for. */
export const PART_ISSUES_MAX = 100;

/**
 * The issues of the parts a plan gives as opened, each once: a row is written when the issue
 * is opened and at the part's closeout, so where such a part stands now is on its issue.
 */
export const openPartIssues = (features: readonly HubFeature[]): string[] =>
  [
    ...new Set(
      features.flatMap((feature) =>
        feature.parts.flatMap((part) =>
          part.state === 'open' && part.issue !== null ? [part.issue] : [],
        ),
      ),
    ),
  ].slice(0, PART_ISSUES_MAX);

const PART_FIELDS =
  'fragment part on Issue{number title state body labels(first:50){nodes{name}} assignees(first:20){nodes{login}} timelineItems(itemTypes:[CLOSED_EVENT],last:1){nodes{... on ClosedEvent{closer{__typename ... on PullRequest{merged}}}}}}';

/**
 * The arguments of the one `gh api graphql` call that reads the parts' issues by their numbers,
 * read-only: whether each is open, what closed it, its labels and assignees, and its body, whose
 * first lines say which parts it depends on. Null for a repository that is no `owner/name`, or
 * with no issue to ask for.
 */
export const partIssuesArgs = (
  repo: string,
  issues: readonly string[],
): string[] | null => {
  const [owner, name, ...more] = repo.split('/');
  const asked = issues.filter((issue) => /^[1-9]\d{0,8}$/.test(issue));
  if (owner === undefined || name === undefined || more.length > 0) return null;
  if (asked.length === 0) return null;
  return [
    'api',
    'graphql',
    '-f',
    `query=query($o:String!,$r:String!){repository(owner:$o,name:$r){${asked
      .map((issue) => `i${issue}:issue(number:${issue}){...part}`)
      .join(' ')}}} ${PART_FIELDS}`,
    '-f',
    `o=${owner}`,
    '-f',
    `r=${name}`,
  ];
};

// A part's body opens with its trace lines, blank lines between them allowed: `Part <k> of
// #<parent> — <slice>`, then one `Depends on #<sibling> (<where it stood>)` per part it
// depends on (a stub captured during another task carries `Discovered during #<n>` there
// too). What the parentheses say was true when the line was written, but for a part started
// on top of its sibling, which stays so.
const PART_LINE = /^(?:Part \d+ of #\d+ — \S.*|Discovered during #\d+)$/;
const DEPENDS_LINE = /^Depends on #0*([1-9]\d{0,8})(?: \((.+)\))?$/;
const BODY_HEAD_LINES = 200;

/** The parts a part's body says it depends on, by their issues, each once. */
const dependsOf = (body: string): FeaturePart['depends'] => {
  const depends: FeaturePart['depends'] = [];
  for (const raw of body.split(/\r?\n/, BODY_HEAD_LINES)) {
    const line = raw.trimEnd();
    if (line === '' || PART_LINE.test(line)) continue;
    const found = line.length > PLAN_LINE_MAX ? null : DEPENDS_LINE.exec(line);
    if (found === null) break;
    const [, issue = '', words = ''] = found;
    if (depends.some((one) => one.issue === issue)) continue;
    depends.push({ issue, isStacked: words.startsWith('stacked') });
  }
  return depends;
};

const nodesOf = (list: unknown): unknown[] =>
  typeof list === 'object' &&
  list !== null &&
  Array.isArray((list as Record<string, unknown>).nodes)
    ? ((list as Record<string, unknown>).nodes as unknown[])
    : [];

/** The task an open part's issue is: null unless it carries a status the list of tasks asks for. */
const openTaskOf = (issue: Record<string, unknown>): HubTask | null => {
  const task = hubTaskOf({
    number: issue.number,
    title: issue.title,
    labels: nodesOf(issue.labels),
    assignees: nodesOf(issue.assignees),
  });
  return task !== null &&
    (OPEN_STATUSES as readonly string[]).includes(task.status)
    ? task
    : null;
};

/**
 * The parts' issues `gh api graphql` printed for `partIssuesArgs`, by number. An issue GitHub
 * does not have (a number that is a pull request's, or nobody's) makes `gh` fail with the
 * others answered: it is left out. Null for an answer with no repository in it.
 */
export const parsePartIssues = (
  stdout: string,
): Map<string, PartIssue> | null => {
  let raw: unknown;
  try {
    raw = JSON.parse(stdout);
  } catch {
    return null;
  }
  const repository = (
    (raw as { data?: { repository?: unknown } } | null)?.data ?? {}
  ).repository;
  if (typeof repository !== 'object' || repository === null) return null;
  const read = new Map<string, PartIssue>();
  for (const one of Object.values(repository)) {
    if (typeof one !== 'object' || one === null) continue;
    const issue = one as Record<string, unknown>;
    if (typeof issue.number !== 'number' || !Number.isInteger(issue.number))
      continue;
    const isOpen = issue.state === 'OPEN';
    read.set(String(issue.number), {
      isOpen,
      // GitHub names as what closed it the pull request that merged or, as often, the commit
      // its merge made: a commit closes an issue only once it is on the default branch.
      isMerged:
        issue.state === 'CLOSED' &&
        nodesOf(issue.timelineItems).some((event) => {
          const closer = (event as { closer?: unknown } | null)?.closer as
            Record<string, unknown> | null | undefined;
          return (
            closer?.__typename === 'Commit' ||
            (closer?.__typename === 'PullRequest' && closer.merged === true)
          );
        }),
      task: isOpen ? openTaskOf(issue) : null,
      depends: typeof issue.body === 'string' ? dependsOf(issue.body) : [],
    });
  }
  return read;
};

/**
 * The features with each opened part as its issue says it stands: merged when a pull request
 * that merged (or the commit of its merge) closed it, closed when something else did, and with
 * the parts its body says it depends on. A part whose issue was not read stays as its row gives it.
 */
export const settleFeatures = (
  features: readonly HubFeature[],
  read: ReadonlyMap<string, PartIssue>,
): HubFeature[] =>
  features.map((feature) => ({
    ...feature,
    parts: feature.parts.map((part) => {
      const issue =
        part.state === 'open' && part.issue !== null
          ? read.get(part.issue)
          : undefined;
      if (issue === undefined) return part;
      return {
        ...part,
        state: issue.isOpen ? 'open' : issue.isMerged ? 'merged' : 'closed',
        depends: issue.depends.map((one) => ({
          issue: one.issue,
          isStacked: one.isStacked || one.issue === part.stackedOn,
        })),
      };
    }),
  }));

/** The open parts GitHub was asked for that the list of tasks does not hold, as tasks. */
export const unlistedParts = (
  tasks: readonly HubTask[],
  read: ReadonlyMap<string, PartIssue>,
): HubTask[] => {
  const listed = new Set(tasks.map((task) => task.id));
  return [...read.values()].flatMap(({ task }) =>
    task === null || listed.has(task.id) ? [] : [task],
  );
};

/** Where a status label says a task stands; null for one not started. */
const stageOfStatus = (task: HubTask): ProjectRow['stage'] => {
  if (task.status === 'pending') return null;
  if (task.status === 'planning') return task.needsDesign ? 'Design' : 'Plan';
  if (task.status === 'plan-ready') return 'Gate';
  if (task.status === 'in-progress') return 'Build';
  if (task.status === 'paused-for-clarification') return 'Build';
  if (task.status === 'in-review') return 'Merge';
  if (task.status === 'closeout-pending') return 'Close';
  return 'Define';
};

/** The parts of its feature a part depends on that have neither merged nor been dropped. */
const waitsOf = (feature: HubFeature, part: FeaturePart): PartWait[] =>
  part.depends.flatMap(({ issue, isStacked }) => {
    const needed = feature.parts.find((one) => one.issue === issue);
    return needed === undefined ||
      needed.state === 'merged' ||
      needed.state === 'dropped'
      ? []
      : [{ part: needed.number, issue, isStacked }];
  });

/**
 * The list's rows: every task GitHub lists and every task folder of this checkout, once each.
 * Where a task has a folder here its files say where it stands, since they are ahead of its
 * label; who has it and what it waits for come from GitHub. A task that is a part of a cut
 * feature says which, and which parts it depends on have not merged: one not started that
 * waits for such a part waits for nobody, whatever its labels say. The task in hand comes
 * first, then the ones that wait for the person, then the rest by number.
 */
export const projectRows = (
  local: readonly ProjectTask[],
  hub: readonly HubTask[] | null,
  me: string | null,
  inHand: string | null,
  features: readonly HubFeature[] = [],
): ProjectRow[] => {
  const mine = me?.toLowerCase() ?? null;
  const folders = new Map(local.map((task) => [task.id, task]));
  const listed = new Map((hub ?? []).map((task) => [task.id, task]));
  const ids = [...new Set([...folders.keys(), ...listed.keys()])];
  // A part two plans name belongs to the first: the list draws it once. One its plan gives as
  // merged or dropped is counted on its feature's row: when its issue is open all the same, or
  // its folder is still here, it is drawn as the task it is and not a second time as a part.
  const partOf = new Map<string, NonNullable<ProjectRow['part']>>();
  for (const feature of features) {
    for (const part of feature.parts) {
      if (part.issue === null || partOf.has(part.issue)) continue;
      if (part.state !== 'open') continue;
      partOf.set(part.issue, {
        feature: feature.id,
        featureTitle: feature.title,
        number: part.number,
        waits: waitsOf(feature, part),
      });
    }
  }
  const rows = ids.map((id): ProjectRow => {
    const folder = folders.get(id);
    const issue = listed.get(id);
    const assignees = issue?.assignees ?? [];
    const isMine =
      mine !== null && assignees.some((login) => login.toLowerCase() === mine);
    // A folder with no plan reads as Plan unless its design's file says otherwise: the issue
    // that still carries `harness:needs-design` says the design is what is in hand.
    const stage =
      folder?.stage === 'Plan' && issue?.needsDesign === true
        ? 'Design'
        : (folder?.stage ??
          (issue === undefined ? 'Define' : stageOfStatus(issue)));
    const part = partOf.get(id) ?? null;
    const isHeld =
      stage === null && (part?.waits.some((one) => !one.isStacked) ?? false);
    return {
      id,
      title:
        folder?.title ?? (issue?.title === '' ? null : issue?.title) ?? null,
      stage,
      done: folder?.done ?? 0,
      total: folder?.total ?? 0,
      assignees: issue === undefined ? null : assignees,
      isMine,
      waits:
        issue === undefined || issue.waits === null || isHeld
          ? null
          : issue.waits === 'designer'
            ? 'designer'
            : isMine
              ? 'you'
              : 'owner',
      isPaused: issue?.isPaused ?? false,
      isInHand: id === inHand,
      part,
    };
  });
  const rank = (row: ProjectRow): number =>
    row.isInHand ? 0 : row.waits === 'you' ? 1 : 2;
  return rows.toSorted(
    (a, b) => rank(a) - rank(b) || Number(a.id) - Number(b.id),
  );
};

/** How much of what the person typed is searched for, and drawn back. */
export const QUERY_MAX = 100;

/** What the search field keeps of what was typed or pasted into it. */
export const typedQuery = (value: string): string =>
  drawable(value).slice(0, QUERY_MAX);

// Compared without case and without accents: `diseno` finds `Diseño`.
const plain = (text: string): string =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/**
 * The rows that hold every word the person typed, in their number (`12` or `#12`), their name,
 * the people they are assigned to (`ana` or `@ana`) or, for a part, the number and the name of
 * its feature; every row for an empty search.
 */
export const searchRows = (
  rows: readonly ProjectRow[],
  query: string,
): ProjectRow[] => {
  const words = plain(query.slice(0, QUERY_MAX))
    .split(/\s+/)
    .filter((word) => word !== '');
  if (words.length === 0) return [...rows];
  return rows.filter((row) => {
    const held = plain(
      [
        `#${row.id}`,
        row.title ?? '',
        ...(row.assignees ?? []).map((login) => `@${login}`),
        ...(row.part === null
          ? []
          : [`#${row.part.feature}`, row.part.featureTitle]),
      ].join(' '),
    );
    return words.every((word) => held.includes(word));
  });
};

/** The filters in the order their buttons are drawn: the person's own first, then the project's. */
export const PROJECT_FILTERS: readonly ProjectFilter[] = [
  'mine',
  'waiting',
  'active',
  'pending',
  'all',
];

const FILTERS: Readonly<Record<ProjectFilter, (row: ProjectRow) => boolean>> = {
  // Started and not done: a task whose closeout is recorded has nothing under way.
  active: (row) => row.stage !== null && row.stage !== 'Done',
  pending: (row) => row.stage === null,
  mine: (row) => row.isMine,
  waiting: (row) => row.waits === 'you',
  all: () => true,
};

/** The rows a filter keeps, in the order given. */
export const filterRows = (
  rows: readonly ProjectRow[],
  filter: ProjectFilter,
): ProjectRow[] => rows.filter(FILTERS[filter]);

/** How many rows each filter keeps: the figure its button carries. */
export const countRows = (
  rows: readonly ProjectRow[],
): Record<ProjectFilter, number> => ({
  active: filterRows(rows, 'active').length,
  pending: filterRows(rows, 'pending').length,
  mine: filterRows(rows, 'mine').length,
  waiting: filterRows(rows, 'waiting').length,
  all: rows.length,
});

/** What a cut feature's row says: its parts counted, and those the list does not draw under it. */
const headOf = (feature: HubFeature): FeatureHead => {
  const count = (state: FeaturePart['state']): number =>
    feature.parts.filter((part) => part.state === state).length;
  return {
    id: feature.id,
    title: feature.title,
    parts: feature.parts.length,
    merged: count('merged'),
    dropped: count('dropped'),
    noIssue: count('no-issue'),
    closed: count('closed'),
  };
};

/**
 * The list as it is drawn: the rows kept, each part under its feature, by its number in the
 * plan. A feature sits where the first of its parts kept would, so the task in hand still
 * comes first. `withBare` adds, last, the features none of whose parts is a row at all (their
 * parts have no issue yet, or their issues are closed): asked for where nothing narrows the list.
 * `rows` is every row there is, kept or not.
 */
export const projectEntries = (
  kept: readonly ProjectRow[],
  rows: readonly ProjectRow[],
  features: readonly HubFeature[],
  { withBare }: { withBare: boolean },
): ProjectEntry[] => {
  const heads = new Map(
    features.map((feature) => [feature.id, headOf(feature)]),
  );
  const drawn = new Set<string>();
  const entries: ProjectEntry[] = [];
  for (const row of kept) {
    const head = row.part === null ? undefined : heads.get(row.part.feature);
    if (row.part === null || head === undefined) {
      entries.push({ kind: 'task', row });
      continue;
    }
    if (drawn.has(head.id)) continue;
    drawn.add(head.id);
    entries.push({
      kind: 'feature',
      head,
      rows: kept
        .filter((one) => one.part?.feature === head.id)
        .toSorted((a, b) => (a.part?.number ?? 0) - (b.part?.number ?? 0)),
    });
  }
  if (!withBare) return entries;
  const held = new Set(rows.flatMap((row) => row.part?.feature ?? []));
  return [
    ...entries,
    ...[...heads.values()]
      .filter((head) => !held.has(head.id))
      .map((head): ProjectEntry => ({ kind: 'feature', head, rows: [] })),
  ];
};
