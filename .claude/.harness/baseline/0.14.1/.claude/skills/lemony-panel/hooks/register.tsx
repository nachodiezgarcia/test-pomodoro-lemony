import { atom, read, update } from 'claude-code';
import type { ElementTable, EngineInterface, On, Register } from 'claude-code';

import type {
  Arrival,
  Assignees,
  BandSetting,
  FailedCheck,
  FeatureHead,
  GitHubError,
  GitHubPr,
  GitHubReading,
  GitHubState,
  GrillState,
  HubTasks,
  Language,
  LemonyCommand,
  Notice,
  OptionsPage,
  PanelTab,
  PartIssue,
  PausedGrill,
  PlanCall,
  PendingPermission,
  ProgressSeen,
  ProjectFilter,
  ProjectRow,
  ProjectTask,
  ProjectView,
  Rerun,
  TaskView,
} from '../types';
import {
  MODEL_CHOICES,
  MODEL_LABEL,
  MODEL_ROLES,
  choiceOf,
  choose,
  modelFor,
  modelName,
  nextChoice,
  readChoices,
} from './agent-models';
import type { ModelChoice, ModelRole } from './agent-models';
import { agentRows, countTurn, readAgents, refreshAgents } from './agents';
import { chatAsk, chatAsked, isMergeGateAsk } from './chat';
import { definedTopic, parseCommand, splitCommands } from './commands';
import { parseDiscoveries } from './discoveries';
import {
  assignedWords,
  HANDBACK_TOOL,
  SETTLE_MS,
  buildFlow,
  heldAfterTurn,
  heldLeft,
  holdLeft,
  buildGrillFlow,
  grillTitle,
  holderWords,
  pendingPermission,
  requestedCall,
  roleWords,
  STAGE_ORDER,
  stageOfFiles,
} from './flow';
import type { Flow, FlowStage, Holder } from './flow';
import { FIGURE_COLUMNS, figureColor } from './figures';
import {
  ASSIGNEES_PAGE,
  CONVERSATIONS_QUERY,
  STALE_MINUTES,
  clockTime,
  classifyGhError,
  githubUrl,
  minutesSince,
  parseAssignees,
  parseChecks,
  parseConversations,
  parseIssue,
  parseTaskStorage,
  pickPr,
  rerunIds,
} from './github';
import { PANE_PADDING_X, PANE_PADDING_Y, avatar, drawableTree } from './look';
import {
  HUB_TASKS_MAX,
  PROJECT_FILTERS,
  countRows,
  filterRows,
  hubFeaturesArgs,
  hubTasksArgs,
  openPartIssues,
  parseHubFeatures,
  parseHubTasks,
  parsePartIssues,
  partIssuesArgs,
  projectEntries,
  projectRows,
  settleFeatures,
  unlistedParts,
  searchRows,
  typedQuery,
} from './project';
import {
  OPTIONS_DIR,
  PAGE_PATH,
  SAFARI,
  VIEW_PATH,
  browserOpener,
  fileShower,
  httpsHandler,
  namesPage,
  viewPage,
} from './options';
import {
  NOTICE_RESULT,
  NOTICE_SPEC,
  costOf,
  noticeAfterPrompt,
  noticeAfterTurn,
  openNotice,
} from './notice';
import { memoryOfClose, opensByItself } from './pane-memory';
import type { PaneMemory } from './pane-memory';
import {
  isHandoffOpen,
  mergeGateLists,
  parseBranch,
  parsePlan,
  parseProgress,
  parseReviewNotes,
  planPrd,
  prdStatus,
  prdTitle,
  resumePrompt,
  taskDigest,
} from './task-state';
import { LANGUAGES, WORDS, actorColumn, prName, stageColumn } from './words';
import type { Role, Words } from './words';

const PANE = 'lemony';
const TITLE = 'Lemony';
const COMMAND = 'lemony';
// The command's line in the slash menu, where it stands beside lemony's installed commands:
// in English whatever the pane's language, as theirs are, and opening with the mark and the
// space the installer puts before each of theirs. `/lemony` is registered by the mod as it
// runs, so the installer never marks it: the mark here and the installer's change together.
const COMMAND_DESCRIPTION =
  '🍋 Open the lemony panel: the task in hand, settings and more';
const REFRESH_MS = 3000;
// GitHub is read less often than the files: each read is a few API calls.
const GITHUB_MS = 60_000;
// …except while a check of the task's PR runs.
const CHECKS_MS = 5000;
// How long an advance of the task is announced above its path.
const ARRIVAL_MS = 20_000;
// The announcement's mark moves while it lasts, as the session's own mark does while it thinks:
// its drawings, out and back, and how long each stays.
const SPARKS = ['✢', '✳', '✶', '✻', '✽', '✻', '✶', '✳'] as const;
const SPARK_MS = 400;
// GitHub can go on reporting a failure for a moment after its re-run was asked: the box says it
// was asked for at most this long while the same failure is read.
const RERUN_HOLD_MS = 120_000;
// A re-run being sent this long has ended, answered or not: a reload can drop the call that
// would have said so, and the button comes back.
const RERUN_SENDING_MS = 30_000;
// A reading the person asked for this long ago has ended, answered or not: a reload can drop
// the call that would have said so.
const GITHUB_ASKED_MS = 30_000;
// The people a task can be handed to change seldom: a list this fresh is not read again.
const ASSIGNEES_MS = 600_000;
// Up to this many people are a button each; more are one list to pick from.
const HAND_BUTTONS = 8;
// A `Select` takes 64 options at most: a longer one makes the surface refuse the whole pane. One
// is the list's own first line, so this many people fit. More are too many to pick from, as a
// full page is: the person types the user.
const HAND_PICKS = 63;
// The list's first line, shown until the person picks: with nothing picked a `Select` says
// `none`, in English. No GitHub user is named with a hyphen alone.
const NO_PICK = '-';

const TABS: readonly { id: PanelTab; hotkey: string }[] = [
  { id: 'task', hotkey: '1' },
  { id: 'plan', hotkey: '2' },
  { id: 'project', hotkey: '3' },
  { id: 'settings', hotkey: '4' },
  { id: 'help', hotkey: '5' },
];

// The roles a discovery's context names, as lemony's agents are called in its files.
const ROLE_BY_NAME: Readonly<Record<string, Role>> = {
  Orchestrator: 'orchestrator',
  Planner: 'planner',
  Implementer: 'implementer',
  Reviewer: 'reviewer',
  Architect: 'architect',
};

// The store keys of what is kept for the next session: the language, the band setting, the
// model of each agent, and whether the person last closed the pane or opened it. Each agent's
// model has a key of its own, so a choice made in another session of the person's is not
// written over by this one's.
const LANGUAGE_KEY = 'language';
const BAND_KEY = 'band';
const OPTIONS_KEY = 'options';
const modelKey = (role: ModelRole): string => `model-${role}`;
const PANE_KEY = 'pane';

// The agent models in Settings: the cells between a name and the next column.
const MODEL_GAP = 2;
// The columns the band leaves free at its far side where the surface draws the dismiss mark.
const DISMISS_COLUMNS = 4;
// How far a Settings group's settings sit in from its title.
const GROUP_INDENT = 2;
// What is chosen among several, wherever the pane offers a choice: a model, a filter.
const PICKED_COLOR = 'success';

// The colours of who holds the move.
const YOU_COLOR = 'warning';
const AGENT_COLOR = 'claude';
const MACHINE_COLOR = '#30b0a0';
const HOLDER_COLOR: Record<Holder['kind'], string> = {
  you: YOU_COLOR,
  agent: AGENT_COLOR,
  machine: MACHINE_COLOR,
  broken: 'error',
};

// Change a tag when its value's fields change: it declines what an earlier
// version stored, which outlives a reload.
const task = atom({ plugin: 'lemony-panel', key: 'task' } as const, null, {
  shape: 'task-6',
});
const grill = atom(
  { plugin: 'lemony-panel', key: 'grill' } as const,
  null as GrillState | null,
  {
    shape: 'grill-1',
  },
);
const tab = atom({ plugin: 'lemony-panel', key: 'tab' } as const, 'task', {
  shape: 'tab-3',
});
// The Plan tab's calls the person opened, for the task and the list of calls they were opened
// on (#863): `calls` is that list as `callsKey` writes it.
const planOpen = atom(
  { plugin: 'lemony-panel', key: 'planOpen' } as const,
  null as { task: string; calls: string; open: number[] } | null,
  { shape: 'plan-open-2' },
);

// The colour the engine draws a plain Button's key in, as the tab row's digits.
const KEY_COLOR = 'permission';

/**
 * A bracketed Button pressed by a letter, its key drawn before its label as the tab row draws
 * its digits (`[ p: Read the plan ]`): a key nobody sees is a key nobody presses, and the engine
 * draws a bracketed Button's label alone. Every Button with a letter key goes through here, so
 * none can leave its key out or draw another than the one it is pressed by. The label still
 * names the control; a Button whose label is its key (`[ 1 ]`, `(a)`) does not need this.
 */
const keyedButton = (
  ui: ElementTable,
  props: {
    key: string;
    label: string;
    hotkey: string;
    variant?: 'primary';
    onPress: () => void;
  },
): JSX.Element => (
  <ui.Button {...props}>
    <ui.Text color={KEY_COLOR}>{props.hotkey}</ui.Text>
    {`: ${props.label}`}
  </ui.Button>
);

/** A task's list of calls as one string, to tell when a rewrite of the plan changed it. */
const callsKey = (view: TaskView | null): string =>
  JSON.stringify(view?.digest?.calls ?? []);

/**
 * Whether the gate before code is the person's move now: its stage in hand (no `Mode:` line
 * yet), the task waiting for the person, and no permission, question dialog or discovery in the
 * box, whose answer is not the gate's. A question in the chat, or none at all, keeps it. The
 * Task tab's line to the Plan tab and the Plan tab's line on how to change a call both follow it.
 */
const isGateTheMove = (flow: Flow | null): boolean =>
  flow !== null &&
  flow.holder.kind === 'you' &&
  flow.holder.dialog === null &&
  flow.holder.permission === null &&
  flow.holder.discovery === null &&
  flow.stages.find((stage) => stage.state === 'now')?.name === 'Gate';
const commands = atom(
  { plugin: 'lemony-panel', key: 'commands' } as const,
  [],
  {
    shape: 'commands-1',
  },
);
const busy = atom({ plugin: 'lemony-panel', key: 'busy' } as const, false);
const asking = atom({ plugin: 'lemony-panel', key: 'asking' } as const, null, {
  shape: 'asking-1',
});
const optionsPage = atom(
  { plugin: 'lemony-panel', key: 'optionsPage' } as const,
  null as OptionsPage | null,
  { shape: 'options-page-1' },
);
const opensOptions = atom(
  { plugin: 'lemony-panel', key: 'opensOptions' } as const,
  true,
);
const permission = atom(
  { plugin: 'lemony-panel', key: 'permission' } as const,
  null as PendingPermission | null,
  {
    shape: 'permission-1',
  },
);
const lastAnswer = atom(
  { plugin: 'lemony-panel', key: 'lastAnswer' } as const,
  null,
);
const settlingUntil = atom(
  { plugin: 'lemony-panel', key: 'settlingUntil' } as const,
  0,
);
const heldUntil = atom(
  { plugin: 'lemony-panel', key: 'heldUntil' } as const,
  {} as Readonly<Record<string, number>>,
  { shape: 'held-until-1' },
);
// The cost the session sees in the person's last correction (#810), until they close it.
const notice = atom(
  { plugin: 'lemony-panel', key: 'notice' } as const,
  null as Notice | null,
  { shape: 'notice-1' },
);
const sessionTask = atom(
  { plugin: 'lemony-panel', key: 'sessionTask' } as const,
  null,
);
const band = atom(
  { plugin: 'lemony-panel', key: 'band' } as const,
  'always' as BandSetting,
);
const language = atom(
  { plugin: 'lemony-panel', key: 'language' } as const,
  'en' as Language,
);

const models = atom(
  { plugin: 'lemony-panel', key: 'models' } as const,
  {},
  { shape: 'models-1' },
);
const sessionModel = atom(
  { plugin: 'lemony-panel', key: 'sessionModel' } as const,
  null as string | null,
);

// Whether the language, the band and the agent models were read back from the store into this
// session's state: false again whenever the state starts over.
const recalled = atom(
  { plugin: 'lemony-panel', key: 'recalled' } as const,
  false,
);

const isLanguage = (value: unknown): value is Language =>
  LANGUAGES.some((one) => one.value === value);

const isBandSetting = (value: unknown): value is BandSetting =>
  value === 'always' || value === 'needs-you' || value === 'never';

/**
 * Keeps a value in the store for later sessions, best-effort: a write that fails is
 * dropped, and the choice still holds for this session through its atom.
 */
async function keep(
  $: EngineInterface,
  key: string,
  value: unknown,
): Promise<void> {
  try {
    await $.store.set(key, value);
  } catch {
    // Nothing kept: the next session starts as if the person never chose.
  }
}

/** What the store holds under `key`, best-effort: a read that fails is nothing stored. */
async function recall($: EngineInterface, key: string): Promise<unknown> {
  try {
    return await $.store.get(key);
  } catch {
    return undefined;
  }
}

/** The band setting, for this session and kept for the next. */
async function setBand($: EngineInterface, value: BandSetting): Promise<void> {
  await update($, band, () => value);
  await keep($, BAND_KEY, value);
}

/**
 * The person picked a model for an agent, as `pick` gives it from the role's choice at that
 * moment: this session's table shows it, and the store keeps it under the role's own key
 * ("Session" removes the key).
 */
async function chooseModel(
  $: EngineInterface,
  role: ModelRole,
  pick: (now: ModelChoice) => ModelChoice,
): Promise<void> {
  let picked: ModelChoice = 'session';
  await update($, models, (now) => {
    const choices = readChoices(now);
    picked = pick(choiceOf(choices, role));
    return choose(choices, role, picked);
  });
  if (picked === 'session') {
    try {
      await $.store.delete(modelKey(role));
    } catch {
      // The stored choice stays for the next session; this one runs on the session's model.
    }
  } else {
    await keep($, modelKey(role), picked);
  }
}

/** The main loop's model, as `/model` shows it, for the Orchestrator's row; best-effort. */
async function noteSessionModel($: EngineInterface): Promise<void> {
  try {
    const model = await $.session.model();
    await update($, sessionModel, () => model);
  } catch {
    // The row keeps what it said.
  }
}

/** The person opened the pane: later sessions open it by themselves again. */
async function rememberPaneOpen($: EngineInterface): Promise<void> {
  const opened: PaneMemory = 'open';
  await keep($, PANE_KEY, opened);
}

// A question's page (#806) may be written in the same message as the question: the panel gives
// it this long to appear before it lets the question go on without one.
const PAGE_WAIT_MS = 2000;
const PAGE_POLL_MS = 200;

/** Whether the panel opens a question's options in the browser by itself, for this session and kept for the next. */
async function setOpensOptions(
  $: EngineInterface,
  value: boolean,
): Promise<void> {
  await update($, opensOptions, () => value);
  await keep($, OPTIONS_KEY, value);
}

/**
 * The page's folder with every link resolved, when it is the repository's own `.lemony/options`:
 * a folder that is a link out of the repository is not one the panel opens or deletes in.
 */
async function optionsFolder($: EngineInterface): Promise<string | null> {
  const root = await $.session.root();
  const resolved = async (path: string) =>
    (await $.fs.stat(path, { resolve: true }).catch(() => undefined))?.realPath;
  const real = await resolved(root);
  const folder = await resolved(`${root}/${OPTIONS_DIR}`);
  return real !== undefined && folder === `${real}/${OPTIONS_DIR}`
    ? folder
    : null;
}

/** The question's page, when it is a file of its own in the repository's own folder: not a link, not a folder. */
async function ownPage($: EngineInterface): Promise<string | null> {
  const folder = await optionsFolder($);
  if (folder === null) return null;
  const page = `${folder}/${PAGE_PATH.slice(OPTIONS_DIR.length + 1)}`;
  const own = await $.fs.stat(page, { resolve: false }).catch(() => undefined);
  return own !== undefined && own.kind === 'file' && !own.isLink ? page : null;
}

/**
 * The page a question names, once it is there; null if it does not come in time, or the question
 * closes first: a question already answered waits for no page.
 */
async function waitForPage(
  $: EngineInterface,
  isClosed: () => boolean,
): Promise<string | null> {
  for (let waited = 0; ; waited += PAGE_POLL_MS) {
    if (isClosed()) return null;
    const page = await ownPage($);
    if (page !== null) return page;
    if (waited >= PAGE_WAIT_MS) return null;
    await $.clock.sleep(PAGE_POLL_MS);
  }
}

/** The panel's own page around the question's, written beside it; its path, or null when it could not be written. */
async function writeView(
  $: EngineInterface,
  page: string,
  title: string,
): Promise<string | null> {
  const view = `${page.slice(0, page.length - PAGE_PATH.length)}${VIEW_PATH}`;
  try {
    // Whatever holds the view's name goes first: a link left there is removed, not written through.
    await $.process.run(['rm', '-f', view]);
    await $.fs.write(view, viewPage(await $.fs.read(page), title));
    return view;
  } catch {
    return null;
  }
}

/** Whether the panel opens a page in the browser on this system at all. */
async function opensHere($: EngineInterface): Promise<boolean> {
  const { sysname } = await $.session.machine();
  return browserOpener(sysname, null, '') !== null;
}

/** Opens a local page in the person's browser; whether the command ran. */
async function openInBrowser(
  $: EngineInterface,
  path: string,
): Promise<boolean> {
  try {
    const { sysname } = await $.session.machine();
    if (browserOpener(sysname, null, path) === null) return false;
    const browser = httpsHandler(
      (
        await $.process.run([
          'defaults',
          'read',
          'com.apple.LaunchServices/com.apple.launchservices.secure',
          'LSHandlers',
        ])
      ).stdout,
    );
    for (const app of browser === null || browser === SAFARI
      ? [SAFARI]
      : // The browser set for web links can be gone from the machine while its entry stays.
        [browser, SAFARI]) {
      const argv = browserOpener(sysname, app, path);
      if (argv !== null && (await $.process.run(argv)).exitCode === 0)
        return true;
    }
    return false;
  } catch {
    return false;
  }
}

/** Shows a file in the system's file manager. */
async function showFile($: EngineInterface, path: string): Promise<void> {
  try {
    await $.process.run(fileShower(path));
  } catch {
    // Nothing shown: the page's path is in the question.
  }
}

/**
 * Opens the question's options as the panel's own page shows them; whether the browser opened.
 * The page is looked at again on every call, the button's too: it is opened only while it is a
 * file of its own in the repository's own folder.
 */
async function openOptions($: EngineInterface): Promise<boolean> {
  const page = await ownPage($);
  if (page === null) return false;
  const view = await writeView($, page, (await wordsOf($)).optionsTitle);
  return view !== null && (await openInBrowser($, view));
}

/** Deletes the question's page and the panel's around it, in the repository's own folder only, when either is there. */
async function removeOptions($: EngineInterface): Promise<void> {
  const folder = await optionsFolder($);
  if (folder === null) return;
  const base = folder.slice(0, folder.length - OPTIONS_DIR.length);
  const paths = [`${base}${PAGE_PATH}`, `${base}${VIEW_PATH}`];
  try {
    const there = await Promise.all(
      paths.map((path) =>
        $.fs.stat(path, { resolve: false }).then(
          () => true,
          () => false,
        ),
      ),
    );
    if (there.includes(true)) await $.process.run(['rm', '-f', ...paths]);
  } catch {
    // Left behind: the next question's page is written over it.
  }
}

/** A role a state file names in English, in the pane's language; a name it does not know, as written. */
const roleName = (name: string, w: Words): string => {
  const role = ROLE_BY_NAME[name];
  return role === undefined ? name : w.role[role];
};

/** The pane's words in the language Settings holds; read while drawing, it redraws on a change. */
async function wordsOf($: EngineInterface): Promise<Words> {
  return WORDS[await read($, language)];
}
const project = atom(
  { plugin: 'lemony-panel', key: 'project' } as const,
  { tasks: [], grills: [] } as ProjectView,
  { shape: 'project-1' },
);
const NO_HUB_TASKS: HubTasks = {
  repo: null,
  tasks: null,
  isMore: false,
  features: [],
  me: null,
  readAt: null,
  error: null,
};
const hubTasks = atom(
  { plugin: 'lemony-panel', key: 'hubTasks' } as const,
  NO_HUB_TASKS,
  { shape: 'hub-tasks-2' },
);
const projectFilter = atom(
  { plugin: 'lemony-panel', key: 'projectFilter' } as const,
  'active' as ProjectFilter,
);
const seen = atom(
  { plugin: 'lemony-panel', key: 'seen' } as const,
  null as ProgressSeen | null,
  { shape: 'seen-3' },
);
const arrival = atom(
  { plugin: 'lemony-panel', key: 'arrival' } as const,
  null as Arrival | null,
  { shape: 'arrival-1' },
);
const arrivalFrame = atom(
  { plugin: 'lemony-panel', key: 'arrivalFrame' } as const,
  0,
);
const projectQuery = atom(
  { plugin: 'lemony-panel', key: 'projectQuery' } as const,
  '',
);
const github = atom(
  { plugin: 'lemony-panel', key: 'github' } as const,
  { repo: null, taskId: null, reading: null, readAt: null, error: null },
  { shape: 'github-6' },
);

/**
 * What GitHub says of one task: the kept reading when it was taken for that task, else none.
 * The repository stays, and so does the last failure, which can be that of a reading of another task.
 */
const githubOf = (state: GitHubState, taskId: string | null): GitHubState =>
  state.taskId === taskId
    ? state
    : { ...state, taskId: null, reading: null, readAt: null };
const githubAsked = atom(
  { plugin: 'lemony-panel', key: 'githubAsked' } as const,
  null as number | null,
);
const assignees = atom(
  { plugin: 'lemony-panel', key: 'assignees' } as const,
  null as Assignees | null,
  { shape: 'assignees-1' },
);
const rerun = atom(
  { plugin: 'lemony-panel', key: 'rerun' } as const,
  null as Rerun | null,
  { shape: 'rerun-1' },
);

async function readIfThere(
  $: EngineInterface,
  path: string,
): Promise<string | null> {
  return (await $.fs.exists(path)) ? await $.fs.read(path) : null;
}

/** The task the live branch names, read from its state files; null on any other branch. */
/**
 * The task the live branch names, read from its state files. On a branch that names none (the
 * default branch after a merge, before the closeout's branch exists) the session keeps the task
 * it last had; null when it never had one.
 */
async function loadTask($: EngineInterface): Promise<TaskView | null> {
  const root = await $.session.root();
  const git = await $.process.run([
    'git',
    '-C',
    root,
    'branch',
    '--show-current',
  ]);
  const branch = git.exitCode === 0 ? git.stdout.trim() : '';
  const fromBranch = parseBranch(branch);
  await refreshGrill($, root, branch);
  if (fromBranch !== null) await update($, sessionTask, () => fromBranch.id);
  const kept = await read($, sessionTask);
  const named =
    fromBranch ??
    (kept === null ? null : { id: kept, branchKind: 'other' as const });
  if (named === null) return null;
  return readTask($, root, named, branch, true);
}

/** A task read from its state files, live or archived, as the branch it is seen from names it. */
async function readTask(
  $: EngineInterface,
  root: string,
  named: Pick<TaskView, 'id' | 'branchKind'>,
  branch: string,
  isInHand = false,
): Promise<TaskView> {
  // The closeout moves what it keeps of a task to `_archive/<id>/` and drops `progress.md`.
  const live = `${root}/.claude/state/tasks/${named.id}`;
  const archive = `${root}/.claude/state/tasks/_archive/${named.id}`;
  const isArchived = !(await $.fs.exists(live)) && (await $.fs.exists(archive));
  const dir = isArchived ? archive : live;
  const progress = await readIfThere($, `${dir}/progress.md`);
  const plan = await readIfThere($, `${dir}/plan/tasks.md`);
  const discoveries = await readIfThere($, `${dir}/discoveries.md`);
  const handoff = await readIfThere($, `${dir}/plan/ui-handoff.md`);
  // The merge gate's list of the review's notes: the task in hand's, live, alone; the
  // closeout drops it, and the Project list does not show it.
  const reviewNotes =
    isArchived || !isInHand
      ? null
      : await readIfThere($, `${dir}/review-notes.md`);
  const history =
    (await readIfThere($, `${root}/.claude/state/history.md`)) ?? '';
  const recorded = new RegExp(
    `^## #${named.id} — (.+?)(?: \\(.*\\))?$`,
    'm',
  ).exec(history);
  const fromProgress = progress === null ? null : parseProgress(progress);
  const prd = fromProgress?.prd ?? (plan === null ? null : planPrd(plan));
  // A task opened from a grill may have no heading in progress.md and no plan yet: its PRD names it.
  const prdText =
    prd === null || /^none\b/i.test(prd)
      ? null
      : await readIfThere($, `${root}/${prd}`);

  return {
    discoveries: discoveries === null ? [] : parseDiscoveries(discoveries),
    ...named,
    branch,
    isArchived,
    isDone: recorded !== null,
    hasProgress: progress !== null,
    hasPlan: plan !== null,
    hasDesign: handoff !== null,
    isDesignOpen: handoff !== null && isHandoffOpen(handoff),
    ...(fromProgress ?? {
      mode: null,
      autoCommit: null,
      prd: null,
      isAwaitingDesign: false,
      blockers: null,
    }),
    // An archived task has no `progress.md`: its plan still links the PRD.
    prd,
    // Its name: the progress heading, else the history line, else the plan's heading, else the PRD's.
    title:
      [
        fromProgress?.title,
        recorded?.[1]?.trim(),
        plan === null ? null : /^# Tasks — (.+)$/m.exec(plan)?.[1]?.trim(),
        prdText === null ? null : prdTitle(prdText),
      ].find((name) => name != null) ?? null,
    ...(plan === null
      ? {
          done: 0,
          total: 0,
          group: 0,
          groups: 0,
          isGroupStarted: false,
          current: null,
          upcoming: null,
        }
      : parsePlan(plan)),
    // The PRD's own decisions come first when it was taken down without a grill: it is read
    // above for the title, so nothing more is read for them.
    digest: plan === null ? null : taskDigest(plan, prdText),
    reviewNotes: reviewNotes === null ? null : parseReviewNotes(reviewNotes),
  };
}

/** The flow of the task in hand, with who holds the move now; null with no state on disk. */
async function flowOf(
  $: EngineInterface,
  view: TaskView | null,
  w: Words,
): Promise<Flow | null> {
  // Both deadlines are read by the clock, not by their timers alone: what is drawn after a
  // deadline is right even when its timer was lost to a reload.
  const now = await $.clock.now();
  const live = {
    isTurnRunning: await read($, busy),
    agents: await readAgents($),
    asking: await read($, asking),
    permission: await read($, permission),
    github: githubOf(await read($, github), view?.id ?? null),
    isFreshSession: (await $.session.turns()) === 0,
    lastAnswer: await read($, lastAnswer),
    isSettling: now < (await read($, settlingUntil)),
    held: Object.keys(heldLeft(await read($, heldUntil), now)),
  };
  // A grill open in this session comes before a task the session kept from earlier.
  const open = await read($, grill);
  if (open !== null) return buildGrillFlow(open, live, w);
  if (view === null || !(view.hasProgress || view.isArchived || view.isDone))
    return null;
  return buildFlow(view, live, w);
}

// The timer that moves the announcement's mark, while one runs: one at a time.
let sparkTimer: { cancel: () => void } | null = null;

/**
 * Moves the announcement's mark on every `SPARK_MS` for as long as an advance is announced,
 * then stops: nothing ticks while nothing is announced.
 */
function animateArrival($: EngineInterface): void {
  if (sparkTimer !== null) return;
  const stop = () => {
    sparkTimer?.cancel();
    sparkTimer = null;
  };
  sparkTimer = $.clock.every(SPARK_MS, () => {
    void (async () => {
      const now = await $.clock.now();
      // Only an announcement whose time has passed is taken down: one that landed in the
      // meantime stays, and the mark goes on moving for it.
      await update($, arrival, (current) =>
        current !== null && now - current.at >= ARRIVAL_MS ? null : current,
      );
      if ((await read($, arrival)) === null) return stop();
      await update($, arrivalFrame, (frame) => (frame + 1) % SPARKS.length);
    })().catch(stop);
  });
}

/**
 * Compares where the task in hand stands with the look before, and keeps an advance to be
 * announced for a while: a stage left behind, or items of the plan done inside the build. The
 * first look at a task announces nothing, and neither does a step back, a grill (it has one
 * stage, and a turn that runs after its PRD closed puts it back there), nor the first look
 * GitHub's reading of the task informs: the files alone place a task with an open PR a stage
 * short, and what GitHub then adds happened before the person looked. `readFor` is the task
 * GitHub was just read for, when the look follows such a reading.
 */
async function noteProgress(
  $: EngineInterface,
  readFor: string | null = null,
): Promise<void> {
  const now = await $.clock.now();
  await update($, arrival, (current) =>
    current !== null && now - current.at >= ARRIVAL_MS ? null : current,
  );
  const view = await shownView($);
  const flow = await flowOf($, view, WORDS.en);
  if (view === null || flow === null) {
    await update($, seen, (current) => (current === null ? current : null));
    return;
  }
  const before = await read($, seen);
  const here: ProgressSeen = {
    id: view.id,
    stage: flow.stages.find((stage) => stage.state === 'now')?.name ?? 'Done',
    done: view.done,
    item:
      view.current === null || view.current.code === ''
        ? null
        : view.current.code,
    isHubRead:
      readFor === view.id || (before?.id === view.id && before.isHubRead),
  };
  if (JSON.stringify(before) === JSON.stringify(here)) return;
  await update($, seen, () => here);
  if (before === null || before.id !== here.id || here.id === '') return;
  if (before.isHubRead !== here.isHubRead) return;
  const landed: Omit<Arrival, 'passed' | 'item' | 'count'> = {
    id: here.id,
    at: now,
    isTaskDone: here.stage === 'Done',
    left: view.total - view.done,
  };
  if (STAGE_ORDER.indexOf(here.stage) > STAGE_ORDER.indexOf(before.stage)) {
    await update($, arrival, () => ({
      ...landed,
      passed: before.stage,
      item: null,
      count: 0,
    }));
    animateArrival($);
  } else if (here.stage === before.stage && here.done > before.done) {
    const count = here.done - before.done;
    await update($, arrival, () => ({
      ...landed,
      passed: null,
      // The one item done has a name when it was the one in hand and has a code: an item
      // ticked out of order leaves that one in hand, and one written without a code would be
      // said by its whole sentence. Both are counted.
      item: count === 1 && here.item !== before.item ? before.item : null,
      count,
    }));
    animateArrival($);
  }
}

/**
 * A grill drawn as a task without one: no id, no branch, no state files. The pane and the band
 * read the flow from `flowOf`; this only stands where they read the task's own fields.
 */
const grillView = (open: GrillState): TaskView => ({
  id: '',
  branchKind: 'other',
  isArchived: false,
  isDone: false,
  branch: '',
  hasProgress: false,
  hasPlan: false,
  hasDesign: false,
  isDesignOpen: false,
  title: grillTitle(open.topic),
  mode: null,
  autoCommit: null,
  prd: open.prd,
  isAwaitingDesign: false,
  blockers: null,
  current: null,
  upcoming: null,
  done: 0,
  total: 0,
  group: 0,
  groups: 0,
  isGroupStarted: false,
  discoveries: [],
  digest: null,
  reviewNotes: null,
});

/** What the pane and the band show: a grill open in this session, else the task in hand. */
async function shownView($: EngineInterface): Promise<TaskView | null> {
  const open = await read($, grill);
  return open === null ? await read($, task) : grillView(open);
}

/**
 * The PRD a grill writes, once it exists: the newest under `docs/prds/` written since `/define`
 * was sent, with its state. Paused is an open PRD with its Resume prompt written.
 */
async function grillPrd(
  $: EngineInterface,
  root: string,
  since: number,
): Promise<Pick<GrillState, 'prd' | 'prdState'>> {
  const dir = `${root}/docs/prds`;
  const none = { prd: null, prdState: null };
  if (!(await $.fs.exists(dir))) return none;
  const newest = (await $.fs.list(dir))
    .filter(
      (entry) =>
        entry.kind === 'file' &&
        entry.name.endsWith('.md') &&
        entry.mtimeMs >= since,
    )
    .sort((a, b) => b.mtimeMs - a.mtimeMs)[0];
  if (newest === undefined) return none;
  const text = await $.fs.read(`${dir}/${newest.name}`);
  return {
    prd: `docs/prds/${newest.name}`,
    prdState:
      prdStatus(text) === 'completed'
        ? 'completed'
        : /^## Resume prompt/m.test(text)
          ? 'paused'
          : 'in_progress',
  };
}

/**
 * A grill's PRD read again, and the grill let go once its task is open: a task branch other than
 * the one `/define` was sent on.
 */
async function refreshGrill(
  $: EngineInterface,
  root: string,
  branch: string,
): Promise<void> {
  const open = await read($, grill);
  if (open === null) return;
  if (parseBranch(branch) !== null && branch !== open.branch) {
    await update($, grill, () => null);
    return;
  }
  const found = await grillPrd($, root, open.startedAt);
  if (found.prd === open.prd && found.prdState === open.prdState) return;
  await update($, grill, (current) =>
    current === null ? null : { ...current, ...found },
  );
}

/** The task folders the closeout has not archived yet, each with where its files say it stands. */
async function openTasks(
  $: EngineInterface,
  root: string,
): Promise<ProjectTask[]> {
  const dir = `${root}/.claude/state/tasks`;
  if (!(await $.fs.exists(dir))) return [];
  const found: ProjectTask[] = [];
  for (const entry of await $.fs.list(dir)) {
    if (entry.kind !== 'dir' || !/^\d+$/.test(entry.name)) continue;
    const view = await readTask(
      $,
      root,
      { id: entry.name, branchKind: 'other' },
      '',
    );
    found.push({
      id: view.id,
      title: view.title,
      stage: stageOfFiles(view),
      done: view.done,
      total: view.total,
    });
  }
  return found.toSorted((a, b) => Number(a.id) - Number(b.id));
}

/**
 * The grills paused in `docs/prds/`: open (`in_progress`) with their Resume prompt written. The
 * grill this session runs is left out: it writes that prompt while it runs too.
 */
async function pausedGrills(
  $: EngineInterface,
  root: string,
): Promise<PausedGrill[]> {
  const dir = `${root}/docs/prds`;
  if (!(await $.fs.exists(dir))) return [];
  const own = (await read($, grill))?.prd ?? null;
  const found: PausedGrill[] = [];
  for (const entry of await $.fs.list(dir)) {
    if (entry.kind !== 'file' || !entry.name.endsWith('.md')) continue;
    const prd = `docs/prds/${entry.name}`;
    if (prd === own) continue;
    const text = await $.fs.read(`${dir}/${entry.name}`);
    if (prdStatus(text) !== 'in_progress' || !/^## Resume prompt/m.test(text))
      continue;
    found.push({
      prd,
      title:
        prdTitle(text) ??
        entry.name.replace(/(?:-\d{4}-\d{2}-\d{2})?\.md$/, ''),
      prompt: resumePrompt(text),
    });
  }
  return found.toSorted((a, b) => a.prd.localeCompare(b.prd));
}

/** What is open in the project, read again; a reading equal to the last writes nothing. */
async function loadProject($: EngineInterface): Promise<void> {
  const root = await $.session.root();
  const found: ProjectView = {
    tasks: await openTasks($, root),
    grills: await pausedGrills($, root),
  };
  await update($, project, (current) =>
    JSON.stringify(current) === JSON.stringify(found) ? current : found,
  );
}

/** The project's command files, read into the help tab's list. */
async function loadCommands($: EngineInterface): Promise<void> {
  try {
    const dir = `${await $.session.root()}/.claude/commands`;
    const found: LemonyCommand[] = [];
    if (await $.fs.exists(dir)) {
      for (const entry of await $.fs.list(dir)) {
        if (entry.kind !== 'file' || !entry.name.endsWith('.md')) continue;
        found.push(
          parseCommand(entry.name, await $.fs.read(`${dir}/${entry.name}`)),
        );
      }
    }
    await update($, commands, (current) =>
      JSON.stringify(current) === JSON.stringify(found) ? current : found,
    );
  } catch (error) {
    $.ui.log(
      `lemony-panel: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

/**
 * Holds "Waits for you" back for `SETTLE_MS` from a turn's end (#852): the turn a sub-agent's
 * report starts often follows at once. A permission in the box stays there: the dialog is open
 * whoever's turn ended. Called before the turn end's own writes, so that no drawing between
 * them says it early. The timer takes down its own deadline alone, and the write draws the box
 * again. Where nothing draws, nothing is held and no timer starts.
 */
async function holdBack($: EngineInterface): Promise<void> {
  if (!isReading) return;
  const until = (await $.clock.now()) + SETTLE_MS;
  await update($, settlingUntil, () => until);
  $.clock.after(SETTLE_MS, () => {
    void update($, settlingUntil, (current) =>
      current === until ? 0 : current,
    ).catch(() => undefined);
  });
}

/**
 * Takes down a deadline of `holdBack` that has passed with its timer lost (a reload ends the
 * old copy's timers), and a held sub-agent's once it has passed: the write draws again a box
 * left on the agent.
 */
async function dropPassedHolds($: EngineInterface): Promise<void> {
  const now = await $.clock.now();
  // Nothing is written while nothing is left over: this runs on every refresh.
  const turnEnd = await read($, settlingUntil);
  if (turnEnd !== 0 && holdLeft(turnEnd, now) === 0)
    await update($, settlingUntil, (until) => holdLeft(until, now));
  // A held sub-agent's deadline has no timer of its own. The flow reads it by the clock; taking
  // it down here keeps the map from growing, and is a write for a pane left open to draw on.
  const held = await read($, heldUntil);
  if (heldLeft(held, now) !== held)
    await update($, heldUntil, (until) => heldLeft(until, now));
}

/** The calls whose check asked the person, by id, until something takes each. */
type AskedCalls = Map<string, PendingPermission>;

/**
 * An agent's turn that ended has left its calls behind: none of them is in the dialog, nor
 * will be. Null is the main session.
 */
async function leaveCalls(
  $: EngineInterface,
  asked: AskedCalls,
  agentId: string | null,
): Promise<void> {
  for (const call of asked.values())
    if (call.agentId === agentId) asked.delete(call.id);
  await settlePermission($, (call) => call.agentId === agentId);
}

/** A call that ended or that the classifier took is in no dialog. */
async function endCall(
  $: EngineInterface,
  asked: AskedCalls,
  id: string,
): Promise<void> {
  asked.delete(id);
  await settlePermission($, (call) => call.id === id);
}

/** Lets the pending permission go when its call is over, as `isOver` says of it. */
async function settlePermission(
  $: EngineInterface,
  isOver: (call: PendingPermission) => boolean,
): Promise<void> {
  await update($, permission, (current) =>
    current !== null && isOver(current) ? null : current,
  );
}

/** One `gh` call: its stdout, or what went wrong. */
async function gh(
  $: EngineInterface,
  argv: readonly string[],
): Promise<{ stdout: string } | { error: ReturnType<typeof classifyGhError> }> {
  try {
    const ran = await $.process.run(['gh', ...argv], { timeoutMs: 20_000 });
    return ran.exitCode === 0
      ? { stdout: ran.stdout }
      : { error: classifyGhError(ran.stderr) };
  } catch {
    return {
      error: { kind: 'missing-gh', text: WORDS.en.githubError['missing-gh'] },
    };
  }
}

/** A PR's checks. `gh pr checks` exits 8 while some are pending: its stdout is the answer either way. */
async function checksOf(
  $: EngineInterface,
  repo: string,
  pr: number,
): Promise<GitHubPr['checks']> {
  const ran = await $.process
    .run(
      [
        'gh',
        'pr',
        'checks',
        String(pr),
        '-R',
        repo,
        '--json',
        'name,bucket,link',
      ],
      { timeoutMs: 20_000 },
    )
    .catch(() => null);
  return parseChecks(ran?.stdout ?? '');
}

/**
 * The review conversations of the task's open PR, in one read-only GraphQL call. Null when it
 * fails or answers anything else: what GitHub says of the PR otherwise stands.
 */
async function conversationsOf(
  $: EngineInterface,
  repo: string,
  pr: number,
): Promise<GitHubPr['conversations']> {
  const [owner, name] = repo.split('/');
  if (owner === undefined || name === undefined) return null;
  const ran = await gh($, [
    'api',
    'graphql',
    '-f',
    `query=${CONVERSATIONS_QUERY}`,
    '-f',
    `o=${owner}`,
    '-f',
    `r=${name}`,
    '-F',
    `n=${pr}`,
  ]);
  return 'error' in ran ? null : parseConversations(ran.stdout);
}

/** The GitHub repository the project keeps its tasks in; null when it keeps them elsewhere. */
async function taskRepo($: EngineInterface): Promise<string | null> {
  const root = await $.session.root();
  const config = await readIfThere($, `${root}/harness.config.yml`);
  const storage = config === null ? null : parseTaskStorage(config);
  return storage?.type === 'github' ? storage.repo : null;
}

/**
 * Reads GitHub for the task in hand: the issue, its PR by branch and the PR's checks. A failure
 * keeps the last good reading, with its time, and says what went wrong.
 */
async function loadGitHub($: EngineInterface): Promise<void> {
  try {
    const view = await read($, task);
    const repo = await taskRepo($);
    if (view === null || repo === null) {
      await update($, github, () => ({
        repo,
        taskId: null,
        reading: null,
        readAt: null,
        error: null,
      }));
      return;
    }
    // The calls take seconds, and the session can move to another task meanwhile: what a
    // reading of the task it left ends in, its answer or its error, is not this task's.
    const isLeft = async () => (await read($, task))?.id !== view.id;
    const fail = async (error: ReturnType<typeof classifyGhError>) => {
      if (await isLeft()) return;
      await update($, github, (current) => ({ ...current, repo, error }));
    };

    const me = await gh($, ['api', 'user', '--jq', '.login']);
    if ('error' in me) return void (await fail(me.error));
    const issue = await gh($, [
      'issue',
      'view',
      view.id,
      '-R',
      repo,
      '--json',
      'state,labels,assignees',
    ]);
    if ('error' in issue) return void (await fail(issue.error));
    const prs = await gh($, [
      'pr',
      'list',
      '-R',
      repo,
      '--state',
      'all',
      '--search',
      `head:harness/${view.id}-`,
      '--json',
      // The description too: the steps to try the change are read from the merge gate's block.
      'number,state,isDraft,body',
    ]);
    if ('error' in prs) return void (await fail(prs.error));
    const found = pickPr(prs.stdout);
    const closeoutPrs = await gh($, [
      'pr',
      'list',
      '-R',
      repo,
      '--state',
      'all',
      '--search',
      `head:harness/closeout-${view.id}`,
      '--json',
      'number,state,isDraft,headRefName',
    ]);
    if ('error' in closeoutPrs) return void (await fail(closeoutPrs.error));
    const closeoutFound = pickPr(
      closeoutPrs.stdout,
      `harness/closeout-${view.id}`,
    );
    let pr: GitHubReading['pr'] = null;
    if (found !== null) {
      const checks = await checksOf($, repo, found.number);
      // Only the task's own PR, and only while open: the person may answer its merge gate with
      // review comments. While its checks run GitHub is read every few seconds: the conversations
      // then keep what the last reading of that PR had, and are read again once the checks end.
      const before = githubOf(await read($, github), view.id).reading?.pr;
      pr = {
        ...found,
        checks,
        conversations:
          found.state !== 'open'
            ? null
            : checks.done < checks.total
              ? before?.number === found.number
                ? before.conversations
                : null
              : await conversationsOf($, repo, found.number),
      };
    }
    const reading: GitHubReading = {
      issue: parseIssue(issue.stdout),
      pr,
      closeoutPr:
        closeoutFound === null
          ? null
          : {
              ...closeoutFound,
              checks: await checksOf($, repo, closeoutFound.number),
              conversations: null,
            },
      me: me.stdout.trim(),
    };
    if (await isLeft()) return;
    await update($, github, () => ({
      repo,
      taskId: view.id,
      reading,
      readAt: Date.now(),
      error: null,
    }));
    await settleRerun($, reading);
    // The PR's state moves the task past its build: an advance GitHub alone shows.
    await noteProgress($, view.id);
  } catch (error) {
    $.ui.log(
      `lemony-panel: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

/**
 * Reads the repository's open lemony tasks for the Project tab, in one `gh issue list` call,
 * and its cut features in a second (and one more, once, for who the person is on GitHub when
 * nothing has read it yet): who has each task and what it waits for are on GitHub only, and so
 * is the plan that says which tasks are the parts of one feature. With a part opened in some
 * plan, a third call reads those parts' issues: a plan's row is not written again until the
 * part's closeout, so whether it merged, and what it depends on, is on its issue. A failure of
 * any call keeps the last list, with its time, and says what went wrong; an answer that is no
 * list changes nothing.
 */
async function loadHubTasks($: EngineInterface): Promise<void> {
  try {
    const repo = await taskRepo($);
    if (repo === null) {
      await update($, hubTasks, () => NO_HUB_TASKS);
      return;
    }
    // A failure keeps who the person is, once known: it is not asked again at the next reading.
    const fail = (error: GitHubError, me: string | null = null) =>
      update($, hubTasks, (current) => ({
        ...(current.repo === repo ? current : NO_HUB_TASKS),
        repo,
        me: me ?? current.me,
        error,
      }));
    // Who the person is on GitHub: read once, by this reading or the task's own.
    let me =
      (await read($, hubTasks)).me ?? (await read($, github)).reading?.me;
    if (me == null) {
      const asked = await gh($, ['api', 'user', '--jq', '.login']);
      if ('error' in asked) return void (await fail(asked.error));
      me = asked.stdout.trim();
    }
    const listed = await gh($, hubTasksArgs(repo));
    if ('error' in listed) return void (await fail(listed.error, me));
    const found = parseHubTasks(listed.stdout);
    if (found === null) return;
    // A feature's plan carries no status label: the call for the tasks does not list it.
    const plans = await gh($, hubFeaturesArgs(repo));
    if ('error' in plans) return void (await fail(plans.error, me));
    const planned = parseHubFeatures(plans.stdout);
    if (planned === null) return;
    const parts = await partIssuesOf($, repo, openPartIssues(planned));
    if (parts === null) return;
    if ('error' in parts) return void (await fail(parts.error, me));
    const login = me;
    await update($, hubTasks, () => ({
      repo,
      // A part just opened, or past the tasks one reading lists, is a task all the same.
      tasks: [...found.tasks, ...unlistedParts(found.tasks, parts.read)],
      isMore: found.isMore,
      features: settleFeatures(planned, parts.read),
      me: login,
      readAt: Date.now(),
      error: null,
    }));
  } catch (error) {
    $.ui.log(
      `lemony-panel: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

/**
 * What GitHub says of the parts' issues, in one `gh api graphql` call; none is asked for with
 * no issue to read. A plan that names an issue GitHub has not makes `gh` fail with the others
 * answered: what it printed is read all the same. Null for an answer that holds no repository
 * while `gh` reports no failure: nothing is known, and nothing changes.
 */
async function partIssuesOf(
  $: EngineInterface,
  repo: string,
  issues: readonly string[],
): Promise<
  | { read: Map<string, PartIssue> }
  | { error: ReturnType<typeof classifyGhError> }
  | null
> {
  const argv = partIssuesArgs(repo, issues);
  if (argv === null) return { read: new Map() };
  try {
    const ran = await $.process.run(['gh', ...argv], { timeoutMs: 20_000 });
    const read = parsePartIssues(ran.stdout);
    if (read !== null) return { read };
    return ran.exitCode === 0 ? null : { error: classifyGhError(ran.stderr) };
  } catch {
    return {
      error: { kind: 'missing-gh', text: WORDS.en.githubError['missing-gh'] },
    };
  }
}
/** The links of failed checks, to tell one failure from the next. */
const linksOf = (failed: readonly FailedCheck[]): (string | null)[] =>
  failed.map((check) => check.link);

/** The links as a sorted list: `gh` can list two checks in another order from one reading to the next. */
const sortedLinks = (links: readonly (string | null)[]): string =>
  JSON.stringify(links.map((link) => link ?? '').toSorted());

const isSameFailure = (
  failed: readonly FailedCheck[],
  links: readonly (string | null)[],
): boolean => sortedLinks(linksOf(failed)) === sortedLinks(links);

/**
 * A reading of GitHub moved past the re-run the person asked for unless its PR, still open, fails
 * with the same links: checks running again, or a failure with new links, end it. One being sent
 * waits for its own answer.
 */
async function settleRerun(
  $: EngineInterface,
  reading: GitHubReading,
): Promise<void> {
  await update($, rerun, (now) => {
    if (now === null || now.state === 'sending') return now;
    const pr = [reading.pr, reading.closeoutPr].find(
      (one) => one?.number === now.pr,
    );
    return pr != null &&
      pr.state === 'open' &&
      pr.checks.failed.length > 0 &&
      isSameFailure(pr.checks.failed, now.links)
      ? now
      : null;
  });
}

/**
 * The one write the panel makes to GitHub, and only on the person's press: `gh run rerun --failed`
 * for each run among the PR's failed checks. Taken by GitHub for at least one run, GitHub is read
 * again at once; refused for every run, the box says why for two minutes at most; taken for some
 * and refused for others, the reading that follows shows what still failed, with the button. A
 * press while one is being sent for the same PR does nothing, unless that one started more than
 * `RERUN_SENDING_MS` ago.
 */
async function rerunChecks(
  $: EngineInterface,
  repo: string,
  pr: number,
  failed: readonly FailedCheck[],
  pending: readonly string[],
): Promise<void> {
  const links = linksOf(failed);
  const startedAt = await $.clock.now();
  let isMine = false;
  await update($, rerun, (now): Rerun | null => {
    if (
      now !== null &&
      now.pr === pr &&
      now.state === 'sending' &&
      startedAt - now.at < RERUN_SENDING_MS
    )
      return now;
    isMine = true;
    return { pr, state: 'sending', links, at: startedAt, error: null };
  });
  if (!isMine) return;
  const ran = await Promise.all(
    rerunIds(failed, repo, pending).map((id) =>
      gh($, ['run', 'rerun', id, '--failed', '-R', repo]),
    ),
  );
  // The first refusal is the one said: each run was asked all the same. A call that did not
  // answer (`gh()` says `missing-gh` when the process call rejects) is no refusal: GitHub may
  // have taken it, and the reading that follows says.
  const error: GitHubError | null =
    ran
      .map((one) =>
        'error' in one && one.error.kind !== 'missing-gh' ? one.error : null,
      )
      .find((one) => one !== null) ?? null;
  const at = await $.clock.now();
  await update($, rerun, () => ({
    pr,
    state: error === null ? ('asked' as const) : ('refused' as const),
    links,
    at,
    error,
  }));
  // A run GitHub took moves on whatever another refused: read it again so the box follows.
  const isAnyTaken = ran.some(
    (one) => !('error' in one) || one.error.kind === 'missing-gh',
  );
  if (isAnyTaken) await loadGitHub($);
}

/**
 * The people the repository's issues can be assigned to, for an option that hands the task on.
 * Read unless this repository's list is less than ten minutes old; a failed read keeps what was
 * there and says nothing: the option's own words still tell the person to type the user.
 */
async function loadAssignees($: EngineInterface, repo: string): Promise<void> {
  const now = await $.clock.now();
  const known = await read($, assignees);
  if (
    known !== null &&
    known.repo === repo &&
    now - known.readAt < ASSIGNEES_MS
  )
    return;
  // One page, the query in the path so the call stays a GET.
  const ran = await gh($, [
    'api',
    `repos/${repo}/assignees?per_page=${ASSIGNEES_PAGE}`,
    '--jq',
    '.[].login',
  ]);
  // A failed read is recorded as tried, with what was there: a repository that cannot be read
  // is not tried again at every turn.
  await update($, assignees, (current) => ({
    repo,
    logins:
      'error' in ran
        ? current?.repo === repo
          ? current.logins
          : []
        : parseAssignees(ran.stdout),
    readAt: now,
  }));
}

/** Whether an open PR of the task, its own or its closeout's, has a check that has not ended. */
const hasChecksRunning = (reading: GitHubReading | null): boolean =>
  [reading?.pr, reading?.closeoutPr].some(
    (pr) =>
      pr != null && pr.state === 'open' && pr.checks.done < pr.checks.total,
  );

async function refresh($: EngineInterface): Promise<void> {
  try {
    const view = await loadTask($);
    // The calls opened on the Plan tab are those of one task and one list of calls: another
    // task, or the plan rewritten, starts with every call closed. This is the one place they
    // are forgotten, and it runs before the task changes, so no drawing pairs the new task
    // with the calls opened on the old one.
    await update($, planOpen, (current) =>
      current === null ||
      (current.task === view?.id && current.calls === callsKey(view))
        ? current
        : null,
    );
    await update($, task, (current) =>
      JSON.stringify(current) === JSON.stringify(view) ? current : view,
    );
    await refreshAgents($);
    await dropPassedHolds($);
    await loadProject($);
    await noteProgress($);
  } catch (error) {
    $.ui.log(
      `lemony-panel: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

// Whether this copy of the module reads the checkout and GitHub: from the session's start where
// a surface draws, else from the first surface that attaches. A reload starts the module over,
// its timers stopped, and its `session.start` starts the reads again.
let isReading = false;

/**
 * Reads GitHub now, on the person's press: the timer reads it once a minute, and a comment just
 * written on the PR is a long minute away. The line under the box says it is being read, then
 * the time of the new reading, or what could not be read.
 */
async function readGitHubNow($: EngineInterface): Promise<void> {
  const asked = await $.clock.now();
  await update($, githubAsked, () => asked);
  try {
    await loadGitHub($);
    // The Project tab's own list, when that is the tab the press came from.
    if ((await read($, tab)) === 'project') await loadHubTasks($);
  } finally {
    await update($, githubAsked, () => null);
  }
}

/**
 * Starts reading what the pane and the band draw: the files now, GitHub without holding up the
 * caller, then the timers. Once per copy of the module; a session nothing draws on never calls it.
 */
async function startReading($: EngineInterface): Promise<void> {
  if (isReading) return;
  isReading = true;
  // An announcement a reload found still up: its mark moves again.
  if ((await read($, arrival)) !== null) animateArrival($);
  await refresh($);
  await loadCommands($);
  // A few `gh` calls, each up to 20 s: the session goes on while they run.
  void loadGitHub($);
  $.clock.every(REFRESH_MS, () => void refresh($));
  $.clock.every(GITHUB_MS, () => void loadGitHub($));
  // The project's list, only while its tab is the one shown: the tab chosen, in a pane that is
  // open and placed. A closed pane keeps its tab, and nobody reads a list it does not draw.
  $.clock.every(GITHUB_MS, async () => {
    if ((await read($, tab)) !== 'project') return;
    const isDrawn = (await $.ui.panes()).some(
      (pane) => pane.id === PANE && pane.isPlaced,
    );
    if (!isDrawn) return;
    await loadHubTasks($);
  });
  // Checks often end in seconds: while one runs, GitHub is read often enough for its bar to move.
  $.clock.every(CHECKS_MS, async () => {
    const inHand = (await read($, task))?.id ?? null;
    if (!hasChecksRunning(githubOf(await read($, github), inHand).reading))
      return;
    await loadGitHub($);
  });
}

/**
 * What the person does with a notice, the same above the prompt and on the Task tab: talk it
 * over with the agent, or close it. The talk button puts its words in the prompt box, in
 * place of what was there, and sends nothing; where they went is said beside it. The words
 * are the panel's own and name the cost without quoting it: what the session wrote does not
 * go into the person's prompt, where an `@` or a `/` would mean something. It stays
 * while they wait in the box, which the person can empty; once sent over a running turn, the
 * line alone says so. `extra` are the seat's own buttons, drawn last.
 */
function noticeControls(
  $: EngineInterface,
  ui: ElementTable,
  shown: Notice,
  w: Words,
  seat: 'band' | 'pane',
  extra: JSX.Element[] = [],
): JSX.Element[] {
  const { Box, Text, Button } = ui;
  return [
    ...(shown.talk === 'none'
      ? []
      : [
          <Box key={`${seat}-notice-state`} flexShrink={0}>
            <Text dimColor>
              {shown.talk === 'in-prompt' ? w.noticeInPrompt : w.noticeQueued}
            </Text>
          </Box>,
        ]),
    ...(shown.talk === 'queued'
      ? []
      : [
          <Button
            key={`${seat}-notice-talk`}
            label={w.noticeTalk}
            onPress={() => {
              void $.prompt
                .fill({ text: w.noticeTalkPrompt, mode: 'replace' })
                .then(async (filled) => {
                  if (!filled.isFilled) {
                    $.ui.toast(w.promptBusy);
                    return;
                  }
                  // The notice the press was on: another one may have come since.
                  await update($, notice, (now) =>
                    now === null || now.cost !== shown.cost
                      ? now
                      : { cost: now.cost, talk: 'in-prompt' as const },
                  );
                });
            }}
          />,
        ]),
    <Button
      key={`${seat}-notice-dismiss`}
      label={w.noticeDismiss}
      onPress={() => {
        void update($, notice, () => null);
      }}
    />,
    ...extra,
  ];
}

/**
 * The language, the band and the agent models are the person's, not the session's: kept in the
 * store and read back into the session's state. A stored value the pane does not offer is left
 * alone.
 */
async function recallSettings($: EngineInterface): Promise<void> {
  const kept = await recall($, LANGUAGE_KEY);
  if (isLanguage(kept)) await update($, language, () => kept);
  const keptBand = await recall($, BAND_KEY);
  if (isBandSetting(keptBand)) await update($, band, () => keptBand);
  const keptOptions = await recall($, OPTIONS_KEY);
  if (typeof keptOptions === 'boolean')
    await update($, opensOptions, () => keptOptions);
  const keptModels: Record<string, unknown> = {};
  for (const role of MODEL_ROLES)
    keptModels[role] = await recall($, modelKey(role));
  await update($, models, () => readChoices(keptModels));
  await update($, recalled, () => true);
}

/** What the panel does as a session starts, or as a reload runs its `session.start` again. */
export async function startPanel($: EngineInterface): Promise<void> {
  // A reload keeps the session's state: what the person chose for this session stands.
  if (!(await read($, recalled))) await recallSettings($);
  await noteSessionModel($);
  await $.command.register({
    name: COMMAND,
    description: COMMAND_DESCRIPTION,
  });
  // The notice's tool (#810), best-effort: on a Claude Code that takes no tool from a mod, or
  // has no such call at all, the panel starts as it did before. Awaited: a tool registered
  // while the session starts is in the tool list of its first request. Once is enough: the
  // tool is still called after `/clear` (measured on 2.1.331).
  try {
    await $.tool.register(NOTICE_SPEC);
  } catch {
    // No tool: the panel goes on without the notice.
  }
  // No value is reset here: `$.state` is the session's, so a new session starts from the
  // atoms' first values, and a reload, which runs this hook again, keeps what it knew.
  // The pane opens by itself unless the person closed it last; `/lemony` opens it again.
  if (opensByItself(await recall($, PANE_KEY))) {
    void $.ui.open({ id: PANE, title: TITLE });
  }
  // The band above the prompt says who holds the move: a status line an earlier version
  // set would say it twice, so it is cleared.
  $.ui.status(undefined);
  // A `-p` run draws nowhere: it reads nothing. The desktop app attaches its page after the
  // session's first command: its reads start at `session.attach`.
  if ((await $.session.surfaces()).length > 0) await startReading($);
}

/**
 * Opens a grill on what follows `/define`, typed as the command or sent as text: the pane draws
 * it from now until its task's branch exists. One opened before gives way to it.
 */
async function openGrill($: EngineInterface, topic: string): Promise<void> {
  const root = await $.session.root();
  const git = await $.process.run([
    'git',
    '-C',
    root,
    'branch',
    '--show-current',
  ]);
  const opened: GrillState = {
    topic: topic.trim(),
    startedAt: await $.clock.now(),
    branch: git.exitCode === 0 ? git.stdout.trim() : '',
    prd: null,
    prdState: null,
  };
  await update($, grill, () => opened);
}

/**
 * Adds the panel's hooks but its `session.start` one, which runs `startPanel`; `register` joins
 * the two.
 */
export function registerPanelHooks(on: On): void {
  // The sub-agents that handed their report back in the run under way, from the hand-back to
  // that run's end, milliseconds later: nothing a reload needs to find again.
  const handedBack = new Set<string>();
  // The calls whose check asked the person and that nothing has taken since: the classifier,
  // the permission dialog or the call's end. Kept here for the same reason.
  const asked: AskedCalls = new Map();

  // `/define` opens a grill: the pane draws it from now until its task's branch exists.
  on('command.run', { command: 'define' }, async ($, e, next) => {
    await openGrill($, e.args);
    return next(e);
  });

  // While the main session runs a turn the move is the agent's; once it ends, the person's.
  on('turn.start', async ($, e, next) => {
    const started = await next(e);
    if (e.agentId === undefined) {
      await update($, busy, () => true);
      // A `/model` typed while no turn ran shows from the next prompt on.
      await noteSessionModel($);
    } else {
      // The run that starts owes a report of its own. Its deadline is left standing: taken
      // down here, before the list is read again, the box named the person for an instant
      // (seen in a driven session). In a turn the sub-agent is at work by that alone, and its
      // turn's end sets the deadline anew.
      handedBack.delete(e.agentId);
      await refreshAgents($).catch(() => undefined);
    }
    return started;
  });

  on('turn.complete', async ($, e, next) => {
    const ended = await next(e);
    // Whoever's turn it was, another may follow at once: the box waits before it names the person.
    await holdBack($);
    // A turn that ended, an Esc included, leaves no dialog of its own open. Another's stays:
    // a background sub-agent's call was in the dialog when the main turn ended under it (seen
    // in a driven session).
    await leaveCalls($, asked, e.agentId ?? null);
    if (e.agentId === undefined) {
      await update($, busy, () => false);
      // The Orchestrator's row names the session's model, as `/model` left it.
      await noteSessionModel($);
      // What the turn ended on is read for a question it asked; an aborted turn asked nothing.
      await update($, lastAnswer, () => (e.isAborted ? null : e.answer));
      // A talk about a notice sent while this turn ran: the agent's to read now, or, after
      // a stop, the person's to send again.
      await update($, notice, (now) => noticeAfterTurn(now, e.isAborted));
      // Where nothing draws, nothing is read.
      if (isReading) {
        await refresh($);
        await loadGitHub($);
        // An option that hands the task on: the people it can go to, read only then.
        const repo = (await read($, github)).repo;
        const ask = e.isAborted ? null : chatAsk(e.answer);
        if (repo !== null && ask !== null && ask.handsOn !== null)
          await loadAssignees($, repo);
      }
    } else {
      // Out of its turn it may be held on what it left running: taken to be at work on it for
      // a while, unless it handed its report back.
      const { agentId } = e;
      const now = await $.clock.now();
      const hasDelivered = handedBack.delete(agentId);
      await update($, heldUntil, (until) =>
        heldAfterTurn(until, agentId, now, hasDelivered),
      );
      await countTurn($, e.agentId, e.durationMs, e.usage).catch(
        () => undefined,
      );
    }
    return ended;
  });

  // The model the person chose for a lemony agent goes into each dispatch of it. Read from the
  // session's state, as the Settings table is drawn from it: what the table shows is what each
  // dispatch asks for, even when the store could not keep the choice. A call that names a model
  // already keeps it. Claude Code keeps the last word: `CLAUDE_CODE_SUBAGENT_MODEL_FORCE`, a
  // model mix chosen in `/model`, or a model the organisation does not allow, overrides it.
  // `/model` changes the session's model: the Orchestrator's row reads it once the command ends.
  on('command.run', { command: 'model' }, async ($, e, next) => {
    const ran = await next(e);
    await noteSessionModel($);
    return ran;
  });

  on('tool.call', { tool: 'Agent' }, async ($, e, next) => {
    if (e.model !== undefined) return next(e);
    const model = modelFor(readChoices(await read($, models)), e.subagent_type);
    return next(model === undefined ? e : { ...e, model });
  });

  // The notice of a correction's cost (#810). Only the main session is offered the tool: the
  // person corrects no sub-agent, and a sub-agent's call, were one made, is refused. A call is
  // answered here, so nothing asks the person for a permission, and the last call is the one
  // shown: the correction it is about is the latest.
  // The matchers spell the tool's name (`NOTICE_TOOL_NAME`) out: the validator reads a literal.
  on(
    'tool.offer',
    { tool: 'mcp__lemony-panel__correction_cost' },
    ($, e, next) => (e.agentId === undefined ? next(e) : { isOffered: false }),
  );
  on(
    'tool.call',
    { tool: 'mcp__lemony-panel__correction_cost' },
    async ($, e) => {
      if (e.agentId !== undefined)
        return {
          deny: 'correction_cost is for the main session: the person corrects no sub-agent.',
        };
      const cost = costOf(e);
      if (cost === null)
        return {
          deny: 'correction_cost needs `cost`: what gets worse, in one sentence.',
        };
      await update($, notice, () => openNotice(cost));
      return { result: NOTICE_RESULT };
    },
  );
  // The person sent a prompt: a talk waiting in the prompt box went with it. A slash command
  // and a prompt nobody typed (a notification, a peer session) are not that talk, and neither
  // is a prompt a hook beneath dropped: the agent never reads that one. The prompt goes on
  // first and comes back as it entered, whatever becomes of the notice or the grill.
  // A `/define` pasted whole, in four lines or more or a long one, arrives as text in a pasted
  // block, not as the command (#850): sent by the person to start a turn, it opens the grill as
  // the command does. Sent over a running turn it opens none: the person can stop that turn
  // and take the prompt back, and the grill would stay drawn with nothing behind it. The
  // command itself (`e.command`) opened its grill at `command.run`.
  on('prompt.submit', async ($, e, next) => {
    const entered = await next(e);
    const isTyped = e.origin.kind === 'composer' || e.origin.kind === 'bridge';
    if (
      isTyped &&
      e.command === undefined &&
      e.isMeta !== true &&
      entered.drop === undefined
    ) {
      await update($, notice, (now) =>
        noticeAfterPrompt(now, e.turnId !== undefined),
      ).catch(() => undefined);
      const topic = e.turnId === undefined ? definedTopic(e.text) : null;
      if (topic !== null) await openGrill($, topic).catch(() => undefined);
    }
    return entered;
  });

  // A question dialog: open from the call's start to its end, answered or dismissed. The
  // pane says it waits for the person; the answer is given in the dialog itself. A question
  // that names its options' page (#806) gets the page opened in the browser while it is open,
  // unless Settings says not to. Once a question closes the page is deleted, named or not: no
  // agent reads it after the choice, and a page left behind would be shown for the next question.
  on('tool.call', { tool: 'AskUserQuestion' }, async ($, e, next) => {
    await update($, asking, () =>
      e.questions.map((one) => ({
        question: one.question,
        options: one.options.map((option) => option.label),
      })),
    );
    // A page a hook that never ended left in the state (a reload mid-question) is not this one's.
    await update($, optionsPage, () => null);
    // Opened beside the dialog, not before it: the person can answer while the browser starts.
    // Once the question closes no page is waited for: one found in that same moment still opens.
    let closed = false;
    const isClosed = () => closed;
    const shown = namesPage(e.questions)
      ? (async () => {
          if (!(await opensHere($))) return;
          if ((await waitForPage($, isClosed)) === null) return;
          const state = !(await read($, opensOptions))
            ? 'off'
            : (await openOptions($))
              ? 'opened'
              : 'failed';
          await update($, optionsPage, () => ({ state }));
        })()
      : null;
    try {
      return await next(e);
    } finally {
      closed = true;
      await update($, asking, () => null);
      if (shown !== null) await shown.catch(() => undefined);
      // The page lives for one question: one left by a question that did not name it goes too.
      // The one name it has means one interview at a time in a checkout: a second session's
      // question that closes here takes the page of a question still open in the first.
      await removeOptions($);
    }
  });

  // A call Claude Code puts to the person in its permission dialog waits for them until it ends.
  // The check's verdict does not say that it does: in auto mode an ask the check calls the
  // person's goes to the classifier (`tool.judge`), 4 ms to 0.6 s later as measured on 2.1.333,
  // and no dialog opens (#852). The dialog is the permission request Claude Code raises: 4 to
  // 22 ms after the check in manual mode, for the main session's call as for a background
  // sub-agent's, and not at all for a call the classifier takes (same version). The request
  // names no call, so the check is kept for its id. Measured on 2.1.327: nothing is raised when
  // the person answers; the call's end (`PostToolUse`, `PostToolUseFailure`) or the turn's is
  // the first sign. The question dialog has its own hook.
  on('tool.check', async ($, e, next) => {
    const verdict = await next(e);
    // A query (`$.tool.check`, no call id) and the question dialog leave the pending one alone.
    if (e.tool_use_id === undefined || e.tool === 'AskUserQuestion')
      return verdict;
    // An agent that goes on to another call is taken to have had the one in the dialog
    // answered: a "no" raises nothing by itself. Not so for calls Claude Code runs side by
    // side, one of which may be checked while another waits in the dialog.
    const agentId = e.agentId ?? null;
    await settlePermission($, (drawn) => drawn.agentId === agentId);
    const call = pendingPermission(e, verdict.decision);
    if (call !== null) asked.set(call.id, call);
    return verdict;
  });
  on('classic.PermissionRequest', async ($, e, next) => {
    const answer = await next(e);
    // Asked for now, whoever answers: the call is no later request's.
    const call = requestedCall([...asked.values()], e);
    if (call === null) return answer;
    asked.delete(call.id);
    // A hook beneath that answers in the person's place: no dialog opens.
    if (answer.decision === undefined) await update($, permission, () => call);
    return answer;
  });
  on('tool.judge', async ($, e, next) => {
    const verdict = await next(e);
    // An `ask` here is the classifier giving no verdict (an outage, a conversation too long):
    // the call goes to the person after all, and its permission request is still to come.
    if (verdict.decision !== 'ask') await endCall($, asked, e.tool_use_id);
    return verdict;
  });
  on('classic.PostToolUse', async ($, e, next) => {
    await endCall($, asked, e.tool_use_id);
    // A sub-agent that handed its report back: held after it, it has nothing left to deliver.
    const { agent_id: agentId } = e;
    if (e.tool_name === HANDBACK_TOOL && agentId !== undefined)
      handedBack.add(agentId);
    return next(e);
  });
  on('classic.PostToolUseFailure', async ($, e, next) => {
    await endCall($, asked, e.tool_use_id);
    return next(e);
  });

  // `/clear` and a `/resume` go on in the same process as a new session: its `$.state` starts
  // over and no `session.start` follows, so the person's settings are read back here. Keyed on
  // the state having started over, not on the event's source. Read before the person's own
  // SessionStart hooks run beneath: the pane draws from the state while they do.
  on('classic.SessionStart', async ($, e, next) => {
    await noteSessionModel($);
    if (!(await read($, recalled))) await recallSettings($);
    return next(e);
  });

  // The first surface that attaches where none drew at the start (the desktop app's page) starts
  // the reads; a surface that attaches later finds them running.
  on('session.attach', async ($, e, next) => {
    const attached = await next(e);
    await startReading($);
    return attached;
  });

  // The person closed the pane: later sessions do not open it by themselves. A plugin's close
  // and an unload are not the person's.
  on('ui.close', async ($, e, next) => {
    const closed = await next(e);
    const memory = memoryOfClose(PANE, e);
    if (memory !== null) await keep($, PANE_KEY, memory);
    return closed;
  });

  on('command.run', { command: COMMAND }, async ($) => {
    const w = await wordsOf($);
    // Kept without holding up the open: the pane opens whatever the store does.
    void rememberPaneOpen($);
    await refresh($);
    await loadCommands($);
    await loadGitHub($);
    // A pane closed on the Project tab opens on it, with a list as old as the close: it is
    // read again, without holding up the open.
    if ((await read($, tab)) === 'project') void loadHubTasks($);
    // Open, or bring forward with the keys when it is open already: the command always
    // takes the person to the pane. Closing is the surface's own mark or key.
    const opened = await $.ui.open({ id: PANE, title: TITLE, focus: true });
    // Say where it is drawn: a client that shows the conversation may place no pane.
    const surfaces = await $.session.surfaces();
    if (opened.isPlaced) {
      return { text: w.paneOpened(surfaces.join(', ')) };
    }

    // The desktop app attaches its page after a session's first command: the pane
    // stays open and is drawn the moment a surface that places panes attaches.
    return {
      text:
        surfaces.length === 0
          ? w.paneWaitsForSurface
          : w.paneNotDrawn(String(opened.reason), surfaces.join(', ')),
    };
  });

  // The task above the prompt, the pane being its detail: who holds the move. One row on the
  // terminal; off it the title has a row of its own, and the rest a second one that wraps.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const shown = await read($, band);
    if (e.props.hasSurvey || shown === 'never') return next(e);
    const w = await wordsOf($);
    const ui = $.ui.resolve(e);
    const { Box, Text, Button } = ui;
    // The pane, opened on the Task tab: what the band's Open buttons do. Where it cannot be
    // drawn the press says why, as `/lemony` does: a notice's whole cost is read there.
    const openPane = () => {
      void update($, tab, () => 'task');
      void rememberPaneOpen($);
      void $.ui
        .open({ id: PANE, title: TITLE, focus: true })
        .then(async (opened) => {
          if (opened.isPlaced) return;
          const surfaces = await $.session.surfaces();
          $.ui.toast(
            surfaces.length === 0
              ? w.paneWaitsForSurface
              : w.paneNotDrawn(String(opened.reason), surfaces.join(', ')),
          );
        });
    };
    // A notice of a correction's cost (#810) has rows of its own, under the task's or alone: a
    // correction comes with a task in hand and without one, and a notice is the person's to
    // see whenever the band shows what needs them. The cost has a row to itself and the
    // buttons the next one: beside the buttons, with the pane open, the terminal had room
    // for two words of it. The terminal cuts the cost at its row's end, and the Task tab has
    // it whole: where no task's row is drawn above, the notice has an Open button of its own.
    // Off the terminal the cost wraps, clear of the surface's own close mark.
    const told = await read($, notice);
    const isTerminal = e.surface === 'terminal';
    const noticeRows = (isAlone: boolean) =>
      told === null ? null : (
        <Box key="band-notice" flexDirection="column">
          <Box
            key="band-notice-cost"
            paddingRight={isTerminal ? 0 : DISMISS_COLUMNS}
          >
            <Text color={YOU_COLOR} wrap={isTerminal ? 'truncate-end' : 'wrap'}>
              ▲ {w.noticeLead} {told.cost}
            </Text>
          </Box>
          <Box
            key="band-notice-buttons"
            flexDirection="row"
            gap={2}
            alignItems="center"
            flexWrap="wrap"
          >
            {noticeControls(
              $,
              ui,
              told,
              w,
              'band',
              isAlone
                ? [
                    <Button
                      key="band-notice-open"
                      label={w.bandOpen}
                      onPress={openPane}
                    />,
                  ]
                : [],
            )}
          </Box>
        </Box>
      );
    // The band's rows: the task's, when it shows, and the notice's under it.
    const rows = (taskRow: JSX.Element) =>
      told === null ? (
        taskRow
      ) : (
        <Box key="band-rows" flexDirection="column">
          {taskRow}
          {noticeRows(false)}
        </Box>
      );
    const alone = () =>
      told === null ? next(e) : drawableTree(noticeRows(true) as JSX.Element);
    const view = await shownView($);
    const flow = await flowOf($, view, w);
    if (view === null || flow === null) return alone();
    const now = flow.stages.find((stage) => stage.state === 'now');
    const { holder } = flow;
    const isYours =
      now !== undefined && (holder.kind === 'you' || holder.kind === 'broken');
    if (shown === 'needs-you' && !isYours) return alone();
    const bar = holder.kind === 'machine' ? holder.bar : now?.bar;
    const title = flow.title;
    // The title gives way first, cut at the edge; the stage and who holds it stay whole.
    const BAR_CELLS = 10;
    const filled =
      bar === undefined || bar.total === 0
        ? 0
        : Math.round((bar.done / bar.total) * BAR_CELLS);

    const name = (
      <Text bold wrap="truncate-end">
        <Text color={now === undefined ? 'success' : HOLDER_COLOR[holder.kind]}>
          {now === undefined ? '✓' : '●'}
        </Text>{' '}
        {view.id === '' ? '' : `#${view.id} `}
        {title}
      </Text>
    );
    const rest = [
      <Box key="band-stage" flexShrink={0}>
        {now === undefined ? (
          <Text color="success">{w.bandDone}</Text>
        ) : bar === undefined ? (
          <Text>{w.stage[now.name]}</Text>
        ) : (
          <Text>
            {holder.kind === 'machine' ? w.bandChecks : w.stage[now.name]}{' '}
            <Text color={holder.kind === 'machine' ? MACHINE_COLOR : '#34c759'}>
              {'█'.repeat(filled)}
            </Text>
            <Text dimColor>{'░'.repeat(BAR_CELLS - filled)}</Text>{' '}
            {w.of(bar.done, bar.total)}
          </Text>
        )}
      </Box>,
      now === undefined ? null : (
        <Box key="band-holder" flexShrink={0}>
          <Text bold={isYours} color={HOLDER_COLOR[holder.kind]}>
            {holderWords(holder, w)}
          </Text>
        </Box>
      ),
      <Button key="band-open" label={w.bandOpen} onPress={openPane} />,
      <Button
        key="band-hide"
        label="×"
        plain
        role="dismiss"
        onPress={() => {
          // For this session only: the store keeps the choice made in Settings.
          void update($, band, () => 'never' as BandSetting);
          $.ui.toast(w.bandHidden);
        }}
      />,
    ];

    // The terminal draws the band in one row, the dismiss mark at its end. Off the terminal
    // the surface draws that mark over the band's far corner, and what does not fit the row is
    // not seen: there the title has a row of its own, cut short of the corner, and the stage,
    // who holds the move and the buttons a second one.
    if (e.surface !== 'terminal') {
      return drawableTree(
        rows(
          <Box key="band" flexDirection="column">
            <Box key="band-title" paddingRight={DISMISS_COLUMNS}>
              {name}
            </Box>
            <Box
              flexDirection="row"
              gap={2}
              alignItems="center"
              flexWrap="wrap"
            >
              {rest}
            </Box>
          </Box>,
        ),
      );
    }
    return drawableTree(
      rows(
        <Box key="band" flexDirection="row" gap={2} alignItems="center">
          <Box flexShrink={1}>{name}</Box>
          {rest}
        </Box>,
      ),
    );
  });

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const ui = $.ui.resolve(e);
    const { Box, Text, Button, Progress, Select, Link, Input, Markdown } = ui;
    const shown = await read($, tab);
    const w = await wordsOf($);
    const view = await shownView($);
    const working = agentRows(ui, await readAgents($), w);
    const columns = e.props.bodyColumns;

    const tabs = (
      <Box flexDirection="row" gap={2}>
        {TABS.map((one) => (
          <Button
            key={`tab-${one.id}`}
            plain
            hotkey={one.hotkey}
            onPress={() => {
              void update($, tab, () => one.id);
              if (one.id === 'help') void loadCommands($);
              // A reload can drop the session under a read still in flight: nothing is left to tell.
              if (one.id === 'project')
                void loadHubTasks($).catch(() => undefined);
            }}
          >
            {one.id === shown ? (
              <Text bold underline>
                {w.tabs[one.id]}
              </Text>
            ) : (
              <Text dimColor>{w.tabs[one.id]}</Text>
            )}
          </Button>
        ))}
      </Box>
    );

    // The Task tab starts with the notice of a correction's cost (#810), whole, whatever the
    // tab shows under it: with a task in hand, with none, or with a task whose files are gone.
    // A blank row sets its buttons apart from its words, and another the notice from the rest.
    const told = shown === 'task' ? await read($, notice) : null;
    const noticeBlock =
      told === null
        ? []
        : [
            <Box key="notice" flexDirection="column">
              <Text bold color={YOU_COLOR} wrap="wrap">
                ▲ {w.noticeLead}
              </Text>
              <Text wrap="wrap">{told.cost}</Text>
              <Box
                key="pane-notice-buttons"
                flexDirection="row"
                gap={2}
                alignItems="center"
                flexWrap="wrap"
                marginTop={1}
              >
                {noticeControls($, ui, told, w, 'pane')}
              </Box>
            </Box>,
            <Text> </Text>,
          ];

    // Every tree the pane draws leaves through here, its texts made drawable.
    const pane = (...body: JSX.Element[]) =>
      drawableTree(
        <Box
          flexDirection="column"
          paddingX={PANE_PADDING_X}
          paddingY={PANE_PADDING_Y}
        >
          {tabs}
          <Text> </Text>
          {noticeBlock}
          {body}
        </Box>,
      );

    // Each agent's model. Where the pane is wide enough, a table: one row per role, one column
    // per choice, the chosen one a green ball. Where it is not, one line per role with its model,
    // which a press moves to the next choice: nothing on the screen moves.
    const modelsBlock = async () => {
      const chosen = readChoices(await read($, models));
      const label = (choice: ModelChoice) =>
        choice === 'session' ? w.modelSession : MODEL_LABEL[choice];
      const nameColumns =
        Math.max(
          ...(['orchestrator', ...MODEL_ROLES] as const).map(
            (role) => w.role[role].length,
          ),
        ) + MODEL_GAP;
      const choiceColumns = (choice: ModelChoice) =>
        label(choice).length + MODEL_GAP;
      const fits =
        nameColumns +
          MODEL_CHOICES.reduce((sum, one) => sum + choiceColumns(one), 0) <=
        columns - 2 * PANE_PADDING_X - GROUP_INDENT;
      const name = (text: string, color: string) => (
        <Box width={nameColumns} flexShrink={0}>
          <Text color={color} bold wrap="truncate-end">
            {text}
          </Text>
        </Box>
      );
      const sessionModelId = await read($, sessionModel);
      const orchestratorModel = w.orchestratorModel(
        sessionModelId === null ? null : modelName(sessionModelId),
      );
      // In the table the session's model sits where the choices start; in the list it wraps
      // under the name, the whole width of the pane.
      const head = [
        fits ? (
          <Box flexDirection="row">
            {name(w.role.orchestrator, figureColor('orchestrator'))}
            <Text dimColor>{orchestratorModel}</Text>
          </Box>
        ) : (
          <Text>
            <Text color={figureColor('orchestrator')} bold>
              {w.role.orchestrator}
            </Text>
            {'  '}
            <Text dimColor>{orchestratorModel}</Text>
          </Text>
        ),
        <Text> </Text>,
      ];
      const rows = fits
        ? [
            <Box flexDirection="row">
              <Box width={nameColumns} flexShrink={0}>
                <Text> </Text>
              </Box>
              {MODEL_CHOICES.map((choice) => (
                <Box width={choiceColumns(choice)} flexShrink={0}>
                  <Text dimColor>{label(choice)}</Text>
                </Box>
              ))}
            </Box>,
            ...MODEL_ROLES.map((role) => (
              <Box flexDirection="row">
                {name(w.role[role], figureColor(role))}
                {MODEL_CHOICES.map((choice) => (
                  <Box width={choiceColumns(choice)} flexShrink={0}>
                    <Button
                      key={`model-${role}-${choice}`}
                      plain
                      onPress={() => void chooseModel($, role, () => choice)}
                    >
                      {' '.repeat(Math.floor((label(choice).length - 1) / 2))}
                      {choiceOf(chosen, role) === choice ? (
                        <Text color={PICKED_COLOR}>●</Text>
                      ) : (
                        <Text dimColor>○</Text>
                      )}
                    </Button>
                  </Box>
                ))}
              </Box>
            )),
          ]
        : MODEL_ROLES.map((role) => {
            const choice = choiceOf(chosen, role);
            return (
              <Box flexDirection="row">
                {name(w.role[role], figureColor(role))}
                <Button
                  key={`model-${role}`}
                  plain
                  onPress={() => void chooseModel($, role, nextChoice)}
                >
                  {choice === 'session' ? (
                    <Text dimColor>{label(choice)} ›</Text>
                  ) : (
                    <Text color={PICKED_COLOR}>{label(choice)} ›</Text>
                  )}
                </Button>
              </Box>
            );
          });
      return (
        <Box flexDirection="column">
          {head}
          {rows}
          <Text> </Text>
          {fits ? null : <Text dimColor>{w.modelPressNext}</Text>}
          <Text dimColor>{w.modelSessionMeans}</Text>
        </Box>
      );
    };

    // When GitHub was last read and that the panel reads it by itself, with the button that
    // reads it now. What GitHub could not tell is said there too, with how old the last reading
    // is: never made up. The task's reading is taken every minute, so it only goes stale when
    // reading fails; the Project tab's list is read only while the pane is open on that tab, and
    // can be old with nothing wrong.
    const askedAt = await read($, githubAsked);
    const noticeNow = await $.clock.now();
    const isBeingRead =
      askedAt !== null && noticeNow - askedAt < GITHUB_ASKED_MS;
    const noticeOf = (
      state: { readAt: number | null; error: GitHubError | null },
      notRead: string,
    ) => {
      const age =
        state.readAt === null ? null : minutesSince(state.readAt, Date.now());
      const isFresh =
        state.error === null && age !== null && age < STALE_MINUTES;
      return (
        <Box flexDirection="column" marginTop={1}>
          {state.error !== null && (
            <Text bold color="error" wrap="wrap">
              {state.error.kind === 'other'
                ? state.error.text
                : w.githubError[state.error.kind]}
            </Text>
          )}
          <Text
            color={
              !isBeingRead && age !== null && age >= STALE_MINUTES
                ? 'warning'
                : undefined
            }
            dimColor={isBeingRead || age === null || age < STALE_MINUTES}
            wrap="wrap"
          >
            {isBeingRead
              ? w.githubBeingRead
              : state.readAt === null || age === null
                ? notRead
                : isFresh
                  ? w.githubReadAt(clockTime(state.readAt))
                  : w.githubReadAgo(age)}
          </Text>
          {!isBeingRead && (
            <Box flexDirection="row">
              {keyedButton(ui, {
                key: 'refresh',
                label: w.refresh,
                hotkey: 'f',
                onPress: () => {
                  // A reload can drop the session under a read still in flight: nothing is left to tell.
                  void readGitHubNow($).catch(() => undefined);
                },
              })}
            </Box>
          )}
        </Box>
      );
    };

    if (shown === 'settings') {
      // Each setting sits under the name of what it is of, so the person knows where to look:
      // a title, and its settings indented under it.
      const group = (id: string, title: string, ...body: JSX.Element[]) => (
        <Box key={`group-${id}`} flexDirection="column" marginTop={1}>
          <Text bold>{title}</Text>
          <Box flexDirection="column" paddingLeft={GROUP_INDENT}>
            {body}
          </Box>
        </Box>
      );
      return pane(
        // Every setting below is kept in the plugin's store, a file of the person's own under
        // Claude Code's folder: none travels with the repository.
        <Text dimColor wrap="wrap">
          {w.settingsKept}
        </Text>,
        group(
          'panel',
          w.groupPanel,
          <Select
            key="language"
            label={w.languageSetting}
            value={await read($, language)}
            options={LANGUAGES.map((one) => ({
              value: one.value,
              label: one.label,
            }))}
            onSelect={(value) => {
              if (!isLanguage(value)) return;
              void update($, language, () => value);
              void keep($, LANGUAGE_KEY, value);
            }}
          />,
          <Select
            key="band"
            label={w.bandSetting}
            value={await read($, band)}
            options={[
              { value: 'always', label: w.bandAlways },
              { value: 'needs-you', label: w.bandNeedsYou },
              { value: 'never', label: w.bandNever },
            ]}
            onSelect={(value) => {
              if (isBandSetting(value)) void setBand($, value);
            }}
          />,
        ),
        group(
          'options',
          w.groupOptions,
          <Text dimColor wrap="wrap">
            {w.optionsAbout}
          </Text>,
          <Select
            key="options"
            label={w.optionsSetting}
            value={(await read($, opensOptions)) ? 'open' : 'button'}
            options={[
              { value: 'open', label: w.optionsByThemselves },
              { value: 'button', label: w.optionsWithButton },
            ]}
            onSelect={(value) => {
              if (value === 'open' || value === 'button')
                void setOpensOptions($, value === 'open');
            }}
          />,
        ),
        group('models', w.modelsHeading, await modelsBlock()),
      );
    }

    // A button puts its words in the prompt box and sends nothing: the person sends them.
    const fill = (text: string, then: string) => () => {
      void $.prompt.fill({ text, mode: 'replace' }).then((filled) => {
        $.ui.toast(filled.isFilled ? then : w.promptBusy);
      });
    };

    // A task left open: its number and name, where its files say it stands, and the command
    // that picks it up; the task this session has in hand says so in place of the command.
    const { tasks: openTasks, grills: paused } = await read($, project);
    const inHand = (await read($, task))?.id ?? null;
    // The task in hand is marked in the colour of who holds its move, as the band is.
    const sessionFlow = await flowOf($, view, w);
    const inHandColor =
      sessionFlow === null ? undefined : HOLDER_COLOR[sessionFlow.holder.kind];
    const taskRow = (one: ProjectTask) => (
      <Box flexDirection="row" gap={2}>
        <Box flexShrink={1}>
          <Text wrap="truncate-end">
            #{one.id} {one.title ?? w.taskNumber(one.id)}
          </Text>
        </Box>
        <Box flexShrink={0}>
          <Text dimColor>
            {one.stage === 'Done' ? w.bandDone : w.stage[one.stage]}
            {one.stage === 'Build' && one.total > 0
              ? ` · ${w.of(one.done, one.total)}`
              : ''}
          </Text>
        </Box>
        {one.id === inHand ? (
          <Text color={inHandColor}>{w.inHand}</Text>
        ) : (
          <Button
            key={`resume-${one.id}`}
            label={`/resume #${one.id}`}
            plain
            onPress={fill(
              `/resume #${one.id}`,
              w.resumeInPrompt(`/resume #${one.id}`),
            )}
          />
        )}
      </Box>
    );

    if (shown === 'project') {
      // A paused grill: its name and PRD, and a button that puts its Resume prompt in the prompt box.
      const grillRow = (one: PausedGrill) => (
        <Box flexDirection="column">
          <Box flexDirection="row" gap={2}>
            <Box flexShrink={1}>
              <Text wrap="truncate-end">{one.title}</Text>
            </Box>
            {one.prompt === null ? (
              <Text dimColor>{w.noResumePrompt}</Text>
            ) : (
              <Button
                key={`grill-${one.prd}`}
                label={w.resumeGrill}
                plain
                onPress={() => {
                  if (one.prompt === null) return;
                  void $.prompt
                    .fill({ text: one.prompt, mode: 'replace' })
                    .then((filled) => {
                      $.ui.toast(
                        filled.isFilled ? w.grillPromptInPrompt : w.promptBusy,
                      );
                    });
                }}
              />
            )}
          </Box>
          <Text dimColor wrap="truncate-end">
            {'  '}
            {one.prd}
          </Text>
        </Box>
      );
      // With GitHub read, every open task of the repository, narrowed by a filter; without
      // it, the task folders of this checkout as they have always been listed.
      const listed = await read($, hubTasks);
      const rows = projectRows(
        openTasks,
        listed.tasks,
        listed.me,
        inHand,
        listed.features,
      );
      const filter = await read($, projectFilter);
      // What the person typed narrows the list first: each filter's figure counts what it found.
      const query = await read($, projectQuery);
      const found = searchRows(rows, query);
      const counts = countRows(found);
      const kept = filterRows(found, filter);
      // Each part goes under its feature; with nothing narrowing the list, a feature none of
      // whose parts is a task yet is listed too.
      const entries = projectEntries(kept, rows, listed.features, {
        withBare: filter === 'all' && query.trim() === '',
      });
      const typed = (value: string) =>
        void update($, projectQuery, () => typedQuery(value));
      const who = (row: ProjectRow): string | null =>
        row.assignees === null
          ? null
          : row.assignees.length === 0
            ? w.rowNobody
            : row.isMine
              ? w.rowYou
              : `@${row.assignees[0] ?? ''}${row.assignees.length > 1 ? ` +${row.assignees.length - 1}` : ''}`;
      const mark = (row: ProjectRow): JSX.Element | null =>
        row.waits === 'you' ? (
          <Text bold color={YOU_COLOR}>
            {w.rowWaitsYou}
          </Text>
        ) : row.waits === 'owner' ? (
          <Text>
            {w.rowWaitsOwner(
              row.assignees === null || row.assignees[0] === undefined
                ? null
                : `@${row.assignees[0]}`,
            )}
          </Text>
        ) : row.waits === 'designer' ? (
          <Text>{w.rowWaitsDesigner}</Text>
        ) : row.isPaused ? (
          <Text>{w.rowPaused}</Text>
        ) : null;
      // A part's own wait: the parts of its feature it depends on that have not merged, each by
      // its issue, and the ones it was started on top of.
      const partMark = (row: ProjectRow): JSX.Element | null => {
        const waits = row.part?.waits ?? [];
        const named = (isStacked: boolean): string[] =>
          waits
            .filter((one) => one.isStacked === isStacked)
            .map((one) => `#${one.issue}`);
        const said = [
          named(false).length === 0 ? null : w.rowWaitsParts(named(false)),
          named(true).length === 0 ? null : w.rowStackedOn(named(true)),
        ].filter((one) => one !== null);
        return said.length === 0 ? null : <Text>{said.join(' · ')}</Text>;
      };
      // A part not started that waits for another says that alone: nobody's move comes first.
      const marks = (row: ProjectRow): JSX.Element[] =>
        (row.stage === null &&
        (row.part?.waits.some((one) => !one.isStacked) ?? false)
          ? [partMark(row)]
          : [partMark(row), mark(row)]
        ).filter((one) => one !== null);
      // A task of the list: its number and name with the command that picks it up, and under
      // them where it stands, who has it and what it waits for. A part of a cut feature is
      // drawn under its feature, behind its number in the plan.
      // The command that picks a task up sits at the far side of its name.
      const projectRow = (row: ProjectRow) => (
        <Box
          key={`row-${row.id}`}
          flexDirection="column"
          paddingLeft={row.part === null ? 0 : 2}
        >
          <Box flexDirection="row" gap={2} justifyContent="space-between">
            <Box flexShrink={1}>
              <Text wrap="truncate-end">
                {row.part === null ? '' : `${row.part.number} · `}
                {listed.repo === null ? (
                  `#${row.id}`
                ) : (
                  <Link
                    href={githubUrl(listed.repo, 'issues', row.id)}
                    label={`#${row.id}`}
                  />
                )}{' '}
                {row.title ?? w.taskNumber(row.id)}
              </Text>
            </Box>
            {row.isInHand ? (
              <Text color={inHandColor}>{w.inHand}</Text>
            ) : (
              <Button
                key={`resume-${row.id}`}
                label={`/resume #${row.id}`}
                plain
                onPress={fill(
                  `/resume #${row.id}`,
                  w.resumeInPrompt(`/resume #${row.id}`),
                )}
              />
            )}
          </Box>
          <Box paddingLeft={2}>
            <Text dimColor wrap="truncate-end">
              {[
                row.stage === null
                  ? w.notStarted
                  : row.stage === 'Done'
                    ? w.bandDone
                    : `${w.stage[row.stage]}${row.stage === 'Build' && row.total > 0 ? ` ${w.of(row.done, row.total)}` : ''}`,
                who(row),
              ]
                .filter((part) => part !== null)
                .join(' · ')}
              {marks(row).flatMap((one) => [' · ', one])}
            </Text>
          </Box>
        </Box>
      );
      // A cut feature: its number and name with the command that shows its map, how many parts
      // it has and how many of them the list does not draw, then its parts the list keeps.
      const featureRow = (head: FeatureHead, parts: readonly ProjectRow[]) => (
        <Box key={`feature-${head.id}`} flexDirection="column">
          <Box flexDirection="row" gap={2} justifyContent="space-between">
            <Box flexShrink={1}>
              <Text wrap="truncate-end">
                {listed.repo === null ? (
                  `#${head.id}`
                ) : (
                  <Link
                    href={githubUrl(listed.repo, 'issues', head.id)}
                    label={`#${head.id}`}
                  />
                )}{' '}
                <Text bold>
                  {head.title === '' ? w.featureNumber(head.id) : head.title}
                </Text>
              </Text>
            </Box>
            <Button
              key={`resume-${head.id}`}
              label={`/resume #${head.id}`}
              plain
              onPress={fill(
                `/resume #${head.id}`,
                w.resumeInPrompt(`/resume #${head.id}`),
              )}
            />
          </Box>
          <Box paddingLeft={2}>
            {/* Every figure is read: a row too long goes on to a second one. */}
            <Text dimColor wrap="wrap">
              {[
                w.featureParts(head.parts, head.merged),
                head.dropped === 0 ? null : w.featureDropped(head.dropped),
                head.noIssue === 0 ? null : w.featureNoIssue(head.noIssue),
                head.closed === 0 ? null : w.featureClosed(head.closed),
              ]
                .filter((one) => one !== null)
                .join(' · ')}
            </Text>
          </Box>
          {parts.map(projectRow)}
        </Box>
      );
      const grills =
        paused.length === 0
          ? []
          : [<Text bold>{w.pausedGrills}</Text>, ...paused.map(grillRow)];
      const notice =
        listed.repo === null ? [] : [noticeOf(listed, w.projectNotRead)];
      if (listed.tasks === null) {
        if (openTasks.length === 0 && paused.length === 0) {
          return pane(
            <Text dimColor wrap="wrap">
              {w.nothingOpen}
            </Text>,
            ...notice,
          );
        }
        return pane(
          ...(openTasks.length === 0
            ? []
            : [
                <Text bold>{w.openTasks}</Text>,
                ...openTasks.map(taskRow),
                <Text> </Text>,
              ]),
          ...grills,
          ...notice,
        );
      }
      return pane(
        <Text bold>{w.openTasks}</Text>,
        <Text> </Text>,
        // The search field, and beside it, once something is typed, the button that empties it.
        // Never focused by itself: while it has the keyboard the tabs' keys are its own.
        <Box flexDirection="row" columnGap={1} flexWrap="wrap">
          <Input
            key="search"
            label={w.search}
            placeholder={w.searchPlaceholder}
            // The surface says `submit`, in English, unless told what Enter does.
            submitLabel={w.searchSubmit}
            value={query}
            onInput={typed}
            onSubmit={typed}
          />
          {query !== '' && (
            <Button
              key="search-clear"
              label={w.clearSearch}
              onPress={() => typed('')}
            />
          )}
        </Box>,
        // Each filter a button with its name and how many tasks it keeps; the one chosen is marked.
        <Box flexDirection="row" columnGap={1} flexWrap="wrap">
          {PROJECT_FILTERS.map((one) => (
            <Button
              key={`filter-${one}`}
              label={`${one === filter ? '● ' : ''}${w.filter[one]} ${counts[one]}`}
              onPress={() => void update($, projectFilter, () => one)}
            >
              {one === filter ? (
                <Text>
                  <Text color={PICKED_COLOR}>●</Text> {w.filter[one]}{' '}
                  {counts[one]}
                </Text>
              ) : (
                <Text dimColor={counts[one] === 0}>
                  {w.filter[one]} {counts[one]}
                </Text>
              )}
            </Button>
          ))}
        </Box>,
        <Text> </Text>,
        ...(entries.length === 0
          ? query.trim() === ''
            ? [<Text dimColor>{w.noneInFilter}</Text>]
            : found.length === 0
              ? [
                  <Text dimColor wrap="wrap">
                    {w.noneFoundAnywhere(query.trim())}
                  </Text>,
                ]
              : [
                  // What was typed is under other filters: how many, and the way to them.
                  <Text dimColor wrap="wrap">
                    {w.noneFoundHere(query.trim(), found.length)}
                  </Text>,
                  <Box flexDirection="row" marginTop={1}>
                    <Button
                      key="search-all"
                      label={w.seeAll}
                      onPress={() =>
                        void update($, projectFilter, () => 'all' as const)
                      }
                    />
                  </Box>,
                ]
          : [
              // A row of air sets each task apart from the next.
              <Box key="rows" flexDirection="column" gap={1}>
                {entries.map((one) =>
                  one.kind === 'task'
                    ? projectRow(one.row)
                    : featureRow(one.head, one.rows),
                )}
              </Box>,
            ]),
        ...(listed.isMore
          ? [
              <Text dimColor wrap="wrap">
                {w.moreTasks(HUB_TASKS_MAX)}{' '}
                <Link
                  href={`https://github.com/${listed.repo ?? ''}/issues`}
                  label={w.moreTasksLink}
                />
              </Text>,
            ]
          : []),
        ...notice,
        ...(grills.length === 0 ? [] : [<Text> </Text>, ...grills]),
      );
    }

    if (shown === 'help') {
      const { now, rest } = splitCommands(
        await read($, commands),
        view !== null,
      );
      // Each command and its description, a row of air below it; the description is indented by
      // its box, so a line it wraps onto keeps the indent.
      const row = (command: LemonyCommand, fits: boolean) => (
        <Box flexDirection="column" marginBottom={1}>
          <Button
            key={`command-${command.name}`}
            plain
            onPress={() => {
              void $.prompt.fill({ text: `/${command.name} ` });
              $.ui.toast(w.commandInPrompt(command.name));
            }}
          >
            {fits ? (
              // Bold alone: the pane keeps its colours for who holds the move and how it went.
              <Text bold>/{command.name}</Text>
            ) : (
              <Text>/{command.name}</Text>
            )}
          </Button>
          <Box paddingLeft={2}>
            <Text dimColor wrap="wrap">
              {command.description}
            </Text>
          </Box>
        </Box>
      );

      return pane(
        <Text bold>{w.fitsNow}</Text>,
        <Text dimColor>
          {view === null
            ? w.noTaskOnBranch
            : view.id === ''
              ? w.grillIsOpen
              : w.taskInHand(view.id)}
        </Text>,
        <Text> </Text>,
        ...now.map((command) => row(command, true)),
        ...(now.length === 0
          ? [<Text dimColor>{w.noCommandFile}</Text>, <Text> </Text>]
          : []),
        // A second row of air sets the next group apart from the rows of the first.
        ...(rest.length > 0
          ? [
              <Text> </Text>,
              <Text bold>{w.alsoAvailable}</Text>,
              <Text> </Text>,
            ]
          : []),
        ...rest.map((command) => row(command, false)),
      );
    }

    if (shown === 'plan') {
      // What the plan of the task in hand builds and the calls the agent made in it (#863): one
      // dim line where there is nothing to show. A grill open in this session is shown in place
      // of the task (its view has no id), on a task branch too: its task does not exist yet.
      if (view === null) return pane(<Text dimColor>{w.noLemonyTask}</Text>);
      if (view.id === '')
        return pane(
          <Text dimColor wrap="wrap">
            {w.grillIsOpen}
          </Text>,
        );
      const digest = view.digest;
      if (digest === null)
        return pane(
          <Text dimColor wrap="wrap">
            {view.hasPlan ? w.planNoSections : w.planNoPlanYet}
          </Text>,
        );
      const planFlow = await flowOf($, view, w);
      // The line on how to change a call is for the person's move at the gate, as the box's line
      // to this tab is.
      const isGateYours = isGateTheMove(planFlow);
      // The calls opened on this list of this task. Both this check and the reset in `refresh`
      // are needed: a press on a frame drawn before a change writes for the old task or list, and
      // only the next `refresh`, up to 3 s later, clears it; until then this check keeps it from
      // opening a call of the new list. The reset frees the store, so a task left and come back
      // to starts with every call closed.
      const calls = callsKey(view);
      const isThisList = (
        stored: { task: string; calls: string } | null,
      ): boolean => stored?.task === view.id && stored.calls === calls;
      const stored = await read($, planOpen);
      const open = stored !== null && isThisList(stored) ? stored.open : [];
      const toggle = (number: number) => () =>
        void update($, planOpen, (current) => {
          const was =
            current !== null && isThisList(current) ? current.open : [];
          return {
            task: view.id,
            calls,
            open: was.includes(number)
              ? was.filter((one) => one !== number)
              : [...was, number],
          };
        });
      const numberColumns = String(digest.calls.length).length + 2;
      const callRow = (call: PlanCall, index: number) => {
        const number = index + 1;
        const isOpen = open.includes(number);
        // What opening the call shows, each part a markdown block of its own: the option taken,
        // then what it discarded and what picking the other changes, each behind its label.
        const parts = [
          call.taken === '' ? null : call.taken,
          call.discarded === null
            ? null
            : `${w.planDiscarded} ${call.discarded}`,
          call.other === null ? null : `${w.planPickingTheOther} ${call.other}`,
        ].filter((part): part is string => part !== null);
        return (
          <Box key={`call-${number}`} flexDirection="column">
            <Box flexDirection="row">
              <Box width={numberColumns} flexShrink={0}>
                <Text dimColor>{`${number}.`.padStart(numberColumns - 1)}</Text>
              </Box>
              <Box flexGrow={1} flexShrink={1}>
                <Markdown text={call.lead} />
              </Box>
              {parts.length > 0 && (
                <Box flexShrink={0} marginLeft={1}>
                  <Button
                    key={`call-toggle-${number}`}
                    label={isOpen ? w.planHide : w.planShow}
                    onPress={toggle(number)}
                  />
                </Box>
              )}
            </Box>
            {isOpen && parts.length > 0 && (
              <Box
                paddingLeft={numberColumns}
                marginBottom={1}
                flexDirection="column"
              >
                {parts.map((part, at) => (
                  <Markdown key={`call-${number}-part-${at}`} text={part} />
                ))}
              </Box>
            )}
          </Box>
        );
      };
      return pane(
        <Text bold size="title">
          {planFlow?.title ?? view.title ?? w.taskNumber(view.id)}
        </Text>,
        <Text dimColor>#{view.id}</Text>,
        ...(digest.delivers === null
          ? []
          : [
              <Text> </Text>,
              <Text bold>{w.planDelivers}</Text>,
              // The section's own markdown, drawn as the chat draws it: its paragraphs and lists.
              <Markdown key="delivers" text={digest.delivers} />,
            ]),
        <Text> </Text>,
        ...(digest.calls.length === 0
          ? [
              <Text bold>{w.planDecidedNone}</Text>,
              <Text dimColor wrap="wrap">
                {w.planNothingDecided}
              </Text>,
            ]
          : [
              <Text bold>
                {w.planDecided(digest.calls.length, digest.internal)}
              </Text>,
              <Text> </Text>,
              ...digest.calls.map(callRow),
            ]),
        // The plan's size, in the counts the Task tab's Plan row gives: none for a plan with no
        // group, whose items the Task tab counts alone.
        ...(view.groups === 0
          ? []
          : [
              <Text> </Text>,
              <Text wrap="wrap">{w.planSize(view.groups, view.total)}</Text>,
            ]),
        // Last, and only while the gate is open: how one of the calls is changed.
        ...(isGateYours && digest.calls.length > 0
          ? [
              <Text> </Text>,
              <Text dimColor wrap="wrap">
                {w.planChangeOne(digest.calls.length)}
              </Text>,
            ]
          : []),
      );
    }

    // The page of a question dialog's options (#806), while the question that names it is open:
    // what the panel did with it, a button that opens it and one that shows its file in the
    // system's file manager. The file is shown, never linked: a link to a local page is the
    // terminal's to open, and one that hands it to the browser opens the page unwrapped. Drawn
    // with a task in hand and without one: a grill resumed by its prompt has no view of its own.
    const page =
      (await read($, asking)) === null ? null : await read($, optionsPage);
    const pagePath = `${await $.session.root()}/${PAGE_PATH}`;
    const pageLines =
      page === null
        ? []
        : [
            page.state === 'opened' ? (
              <Text color="success" wrap="wrap">
                ✓ {w.optionsOpened}
              </Text>
            ) : page.state === 'failed' ? (
              <Text color="warning" wrap="wrap">
                {w.optionsFailed}
              </Text>
            ) : (
              <Text dimColor wrap="wrap">
                {w.optionsOff}
              </Text>
            ),
          ];
    const pageButtons =
      page === null
        ? []
        : [
            <Button
              key="options-open"
              label={
                page.state === 'opened' ? w.optionsOpenAgain : w.optionsOpen
              }
              onPress={() =>
                void openOptions($).then((isOpen) =>
                  update($, optionsPage, (now): OptionsPage | null =>
                    now === null
                      ? null
                      : { state: isOpen ? 'opened' : 'failed' },
                  ),
                )
              }
            />,
            <Button
              key="options-source"
              label={w.optionsSource}
              onPress={() => void showFile($, pagePath)}
            />,
          ];

    // Where the pane has no box of who holds the task: under its one line.
    const pageBox =
      page === null
        ? []
        : [
            <Text> </Text>,
            ...pageLines,
            <Box flexDirection="row" gap={1} flexWrap="wrap" marginTop={1}>
              {pageButtons}
            </Box>,
          ];

    if (view === null) {
      // A session that has had no task yet: the tasks left open in this checkout, each a button.
      return pane(
        <Text dimColor>{w.noLemonyTask}</Text>,
        ...pageBox,
        ...(openTasks.length === 0
          ? []
          : [
              <Text> </Text>,
              <Text bold>{w.openInCheckout}</Text>,
              ...openTasks.map(taskRow),
            ]),
        <Text> </Text>,
        working,
      );
    }

    const flow = await flowOf($, view, w);
    if (flow === null) {
      // The branch names a task whose state is not here: never made up.
      return pane(
        <Text bold size="title">
          {w.taskNumber(view.id)}
        </Text>,
        <Text dimColor wrap="wrap">
          {w.noStateFiles(view.id)}
        </Text>,
        ...pageBox,
        <Text> </Text>,
        working,
      );
    }

    const { holder } = flow;
    const kept = await read($, github);
    const hub = githubOf(kept, view.id);
    // The re-run asked for this failure of this PR: once a reading moves past it, or past its
    // bound while GitHub reports the same failure, the box offers the button again.
    const pressed = await read($, rerun);
    const clockNow = await $.clock.now();
    const shownRerun =
      holder.kind === 'broken' &&
      pressed !== null &&
      pressed.pr === holder.pr &&
      isSameFailure(holder.failed, pressed.links) &&
      !(
        (pressed.state === 'asked' || pressed.state === 'refused') &&
        clockNow - pressed.at >= RERUN_HOLD_MS
      ) &&
      !(
        pressed.state === 'sending' && clockNow - pressed.at >= RERUN_SENDING_MS
      )
        ? pressed
        : null;
    // The PR the header links: the closeout's on its branch, else the task's own; a grill has none.
    const shownPr =
      view.id === ''
        ? null
        : ((view.branchKind === 'closeout'
            ? hub.reading?.closeoutPr?.number
            : hub.reading?.pr?.number) ?? null);
    const figure =
      holder.kind === 'you' ? (
        <Box key="figure" flexShrink={0}>
          {avatar(ui, e.surface, 'you', columns)}
        </Box>
      ) : holder.kind === 'agent' && holder.who !== null ? (
        <Box key="figure" flexShrink={0}>
          {avatar(ui, e.surface, holder.who, columns)}
        </Box>
      ) : (
        <Box key="figure" flexShrink={0} width={FIGURE_COLUMNS} />
      );

    // An open discovery: the question, its options as written, and a button per letter.
    // A question dialog open now comes first: the turn waits on it.
    const dialog = holder.kind === 'you' ? holder.dialog : null;
    const asksPermission = holder.kind === 'you' ? holder.permission : null;
    const permissionLines =
      asksPermission === null
        ? []
        : [
            ...(asksPermission.summary === ''
              ? []
              : [<Text wrap="truncate-end">{asksPermission.summary}</Text>]),
            ...(asksPermission.agentId === null
              ? []
              : [
                  <Text dimColor>
                    {w.permissionOf(
                      roleWords(
                        (await readAgents($)).find(
                          (agent) => agent.id === asksPermission.agentId,
                        )?.type ?? '',
                        w,
                      ),
                    )}
                  </Text>,
                ]),
            <Text dimColor wrap="wrap">
              {w.answerPermission}
            </Text>,
          ];
    const asked =
      holder.kind === 'you' && dialog === null && asksPermission === null
        ? holder.discovery
        : null;
    // A question the session asked in the chat when its last turn ended: shown as asked, with a
    // button per numbered option. A discovery on file comes first: the chat asks about it too.
    const chat =
      holder.kind === 'you' &&
      dialog === null &&
      asksPermission === null &&
      asked === null
        ? holder.chat
        : null;
    // The merge gate while it waits for the person, with no permission, dialog or discovery
    // in the box (#873).
    const isMergeWait =
      holder.kind === 'you' &&
      asksPermission === null &&
      dialog === null &&
      asked === null &&
      flow.stages.find((stage) => stage.state === 'now')?.name === 'Merge';
    // The questions the box asks. At the merge gate, the one its options answer alone: the
    // gate's message holds the review's notes and the steps, free text a question mark can end.
    const answered = isMergeWait ? await read($, lastAnswer) : null;
    const askedAlone = answered === null ? null : chatAsked(answered);
    const questions =
      chat === null ? [] : askedAlone === null ? chat.questions : [askedAlone];
    const chatLines =
      chat === null
        ? []
        : [
            ...questions.map((question) => <Text wrap="wrap">{question}</Text>),
            // An option's name stands out and what explains it is quiet: the pane is read at
            // a glance, and the chat holds the same words.
            ...chat.options.map((option) =>
              option.name === null ? (
                <Text wrap="wrap">
                  <Text bold>{option.number}.</Text> {option.detail}
                </Text>
              ) : (
                <Text wrap="wrap">
                  <Text bold>
                    {option.number}. {option.name}
                  </Text>
                  {option.detail !== '' && (
                    <Text dimColor italic>
                      {' '}
                      {option.detail}
                    </Text>
                  )}
                </Text>
              ),
            ),
            <Text dimColor wrap="wrap">
              {w.answerInChat}
            </Text>,
          ];
    const canResume = holder.kind === 'you' && holder.canResume;
    const dialogLines =
      dialog === null
        ? []
        : [
            ...dialog.flatMap((one) => [
              <Text wrap="wrap">{one.question}</Text>,
              <Text dimColor wrap="wrap">
                {one.options.join(' · ')}
              </Text>,
            ]),
            ...pageLines,
            <Text dimColor wrap="wrap">
              {w.answerInDialog}
            </Text>,
          ];
    const discoveryLines =
      asked === null
        ? []
        : [
            ...(asked.question === null
              ? []
              : [<Text wrap="wrap">{asked.question}</Text>]),
            // Letters set after their options carry no words: the question holds them.
            ...asked.options
              .filter((option) => option.text !== '')
              .map((option) => (
                <Text wrap="wrap">
                  <Text bold>({option.letter})</Text> {option.text}
                </Text>
              )),
            ...(asked.prose === null
              ? []
              : [<Text wrap="wrap">{asked.prose}</Text>]),
            <Text dimColor wrap="wrap">
              {[
                asked.id,
                asked.tag,
                asked.raisedBy === null
                  ? null
                  : w.raisedBy(roleName(asked.raisedBy, w)),
                asked.raised,
              ]
                .filter((part) => part !== null)
                .join(' · ')}
            </Text>,
            ...(holder.kind === 'you' && holder.alsoWaiting.length > 0
              ? [<Text dimColor>{w.alsoWaiting(holder.alsoWaiting)}</Text>]
              : []),
          ];
    const buttons =
      dialog !== null
        ? pageButtons
        : asksPermission !== null
          ? []
          : chat !== null
            ? chat.options.map((option) => (
                <Button
                  key={`answer-${option.number}`}
                  label={option.number}
                  // A hotkey is one character: option 10 and after have none.
                  {...(option.number.length === 1
                    ? { hotkey: option.number }
                    : {})}
                  onPress={fill(option.number, w.optionInPrompt(option.number))}
                />
              ))
            : asked === null
              ? canResume
                ? [
                    keyedButton(ui, {
                      key: 'resume',
                      label: w.resumeButton(flow.resume),
                      hotkey: 'r',
                      variant: 'primary',
                      onPress: fill(flow.resume, w.resumeSendIt(flow.resume)),
                    }),
                  ]
                : []
              : [
                  ...asked.options.map((option) => (
                    <Button
                      key={`option-${option.letter}`}
                      label={`(${option.letter})`}
                      hotkey={option.letter}
                      onPress={fill(
                        `${w.onDiscovery(asked.id)}(${option.letter})`,
                        w.answerInPrompt(asked.id),
                      )}
                    />
                  )),
                  keyedButton(ui, {
                    key: 'explain',
                    label: w.explainOptions,
                    hotkey: 'e',
                    onPress: fill(
                      w.explainOptionsOf(asked.id),
                      w.explainInPrompt,
                    ),
                  }),
                  keyedButton(ui, {
                    key: 'own-answer',
                    label: w.writeOwnAnswer,
                    hotkey: 'w',
                    onPress: fill(w.onDiscovery(asked.id), w.writeInPrompt),
                  }),
                ];

    // An option that hands the task on: the people it can go to, each a press that puts
    // `<n> @<login>` in the prompt. The person is left out: the option alone keeps it with them.
    const handsOn = chat?.handsOn ?? null;
    const people = await read($, assignees);
    // Who the person is on GitHub is no one task's: any reading says it.
    const me = kept.reading?.me?.toLowerCase() ?? null;
    const others =
      handsOn === null || people === null || people.repo !== hub.repo
        ? []
        : people.logins.filter((login) => login.toLowerCase() !== me);
    const handFill = (login: string) =>
      handsOn === null
        ? () => undefined
        : fill(`${handsOn} @${login}`, w.handInPrompt(`${handsOn} @${login}`));
    const handTo =
      others.length === 0 ||
      others.length > HAND_PICKS ? null : others.length <= HAND_BUTTONS ? (
        <Box flexDirection="column" marginTop={1}>
          <Text dimColor>{w.handTo}</Text>
          <Box flexDirection="row" gap={1} flexWrap="wrap">
            {others.map((login) => (
              <Button
                key={`hand-${login}`}
                label={`@${login}`}
                plain
                onPress={handFill(login)}
              />
            ))}
          </Box>
        </Box>
      ) : (
        // Too many for buttons: one list, nobody picked until the person picks.
        <Box flexDirection="column" marginTop={1}>
          <Select
            key="hand-to"
            // The surface sets its own colon after the label.
            label={w.handToOneOf}
            value={NO_PICK}
            options={[
              { value: NO_PICK, label: w.pickSomeone },
              ...others.map((login) => ({ value: login, label: `@${login}` })),
            ]}
            onSelect={(login) => {
              if (login !== NO_PICK) handFill(login)();
            }}
          />
        </Box>
      );

    // A line of the flow that names a PR of the task, with that name as a link to the PR's
    // page (#871): the words before the name, the link, the words after. The line as it is
    // when the repository is not known, when it names no PR, or when the name is not in it.
    const prLinked = (line: string, pr: number | null | undefined) => {
      const name = pr === null || pr === undefined ? null : prName(pr);
      const at = name === null ? -1 : line.indexOf(name);
      if (hub.repo === null || name === null || at === -1) return line;
      return [
        line.slice(0, at),
        <Link href={githubUrl(hub.repo, 'pull', String(pr))} label={name} />,
        line.slice(at + name.length),
      ];
    };

    // The review conversations left open on the task's PR, while the move is the person's: a
    // link to the PR and a button that puts a message in the prompt for the person to send.
    const ownPr = hub.reading?.pr ?? null;
    const talk =
      holder.kind === 'you' && ownPr?.state === 'open' && hub.repo !== null
        ? ownPr.conversations
        : null;
    const conversations =
      talk === null ||
      ownPr === null ||
      hub.repo === null ||
      (talk.open === 0 && !talk.changesRequested) ? null : (
        <Box flexDirection="column" marginTop={1}>
          <Text wrap="wrap">
            <Link
              href={githubUrl(hub.repo, 'pull', String(ownPr.number))}
              label={
                talk.open > 0
                  ? w.openComments(talk.open, talk.isMore, ownPr.number)
                  : w.changesRequested(ownPr.number)
              }
            />
          </Text>
          {/* A row apart from the line above it: the line is a link, not the button's label. */}
          <Box flexDirection="row" marginTop={1}>
            <Button
              key="address-conversations"
              label={w.askAgentToReview}
              onPress={fill(
                talk.open > 0
                  ? w.addressComments(ownPr.number)
                  : w.addressChanges(ownPr.number),
                w.addressInPrompt,
              )}
            />
          </Box>
        </Box>
      );

    // The line that leads to the Plan tab, while the gate before code is the person's move
    // (`isGateTheMove`): none when the plan says neither what it builds nor any call.
    const gateDigest = view.digest;
    const gateLead =
      isGateTheMove(flow) &&
      gateDigest !== null &&
      (gateDigest.delivers !== null || gateDigest.calls.length > 0)
        ? w.planBeforeCode(gateDigest.calls.length)
        : null;

    // The review's notes and findings from the gate's file, and the steps to try the change
    // from the PR's description, each a block of its own.
    const { reviewNotes, trySteps } = isMergeWait
      ? mergeGateLists(view, ownPr)
      : { reviewNotes: null, trySteps: null };
    const numberedSteps =
      trySteps?.steps.filter((step) => step.number !== null).length ?? 0;
    const toTake =
      reviewNotes?.findings.filter((finding) => finding.issue === null) ?? [];
    const onlyToTake = toTake.length === 1 ? (toTake[0] ?? null) : null;
    // A note or a finding: its letter in a column of its own, as a step's number, so a title
    // that wraps goes on under its text; the title drawn as the steps' text is.
    const lettered = (
      kind: 'note' | 'finding',
      letter: string,
      title: JSX.Element,
    ): JSX.Element => (
      <Box key={`${kind}-${letter}`} flexDirection="row">
        <Box key={`${kind}-letter-${letter}`} width={3} flexShrink={0}>
          <Text>{letter}.</Text>
        </Box>
        <Box key={`${kind}-text-${letter}`} flexGrow={1} flexShrink={1}>
          {title}
        </Box>
      </Box>
    );
    const mergeBlocks: JSX.Element[][] = [
      ...(trySteps === null
        ? []
        : [
            [
              <Text wrap="wrap">
                {w.tryBelow(numberedSteps === 0 ? null : numberedSteps)}
              </Text>,
            ],
          ]),
      ...(reviewNotes === null || reviewNotes.notes.length === 0
        ? []
        : [
            [
              <Text bold wrap="wrap">
                {w.reviewNotesHeading(reviewNotes.notes.length)}
              </Text>,
              ...reviewNotes.notes.map((note) =>
                lettered('note', note.letter, <Markdown text={note.title} />),
              ),
            ],
          ]),
      ...(reviewNotes === null || reviewNotes.findings.length === 0
        ? []
        : [
            [
              <Text bold wrap="wrap">
                {w.findingsHeading(reviewNotes.findings.length)}
              </Text>,
              ...reviewNotes.findings.map((finding) =>
                lettered(
                  'finding',
                  finding.letter,
                  finding.issue === null ? (
                    <Markdown text={finding.title} />
                  ) : (
                    // The link to the issue on a row of its own under the title: beside it,
                    // it squeezed the title into a narrow column.
                    <Box flexDirection="column">
                      <Markdown text={finding.title} />
                      <Text dimColor wrap="wrap">
                        {hub.repo === null ? (
                          w.takenToIssue(finding.issue)
                        ) : (
                          <Link
                            href={githubUrl(
                              hub.repo,
                              'issues',
                              String(finding.issue),
                            )}
                            label={w.takenToIssue(finding.issue)}
                          />
                        )}
                      </Text>
                    </Box>
                  ),
                ),
              ),
              // One button for every finding left to take: the whole sentence when one is
              // left, the sentence up to its letter when several are, for the person to type.
              ...(toTake.length === 0
                ? []
                : [
                    <Box flexDirection="row" marginTop={1}>
                      {keyedButton(ui, {
                        key: 'take-to-issue',
                        label: w.takeToIssue,
                        hotkey: 'i',
                        onPress: fill(
                          w.takeToIssueFill(onlyToTake?.letter ?? null),
                          w.takeToIssueInPrompt(onlyToTake === null),
                        ),
                      })}
                    </Box>,
                  ]),
            ],
          ]),
    ];
    // Under the box at the merge gate: the steps, each one's number in a column of its own so a
    // step that wraps goes on under its text, drawn as the Plan tab draws a plan's text.
    const stepColumns =
      Math.max(
        0,
        ...(trySteps?.steps ?? []).map((step) => step.number?.length ?? 0),
      ) + 2;
    const tryLines =
      trySteps === null
        ? []
        : [
            <Text> </Text>,
            <Text bold>{w.tryHeading}</Text>,
            ...trySteps.steps.map((step, at) =>
              step.number === null ? (
                <Markdown key={`try-line-${at}`} text={step.text} />
              ) : (
                <Box key={`try-step-${at}`} flexDirection="row">
                  <Box
                    key={`try-number-${at}`}
                    width={stepColumns}
                    flexShrink={0}
                  >
                    <Text dimColor>
                      {`${step.number}.`.padStart(stepColumns - 1)}
                    </Text>
                  </Box>
                  <Box flexGrow={1} flexShrink={1}>
                    <Markdown text={step.text} />
                  </Box>
                </Box>
              ),
            ),
            ...(trySteps.checks === null
              ? []
              : [
                  <Markdown key="try-checks" dimColor text={trySteps.checks} />,
                ]),
            // Bounded: what was left out is in the PR's description.
            ...(trySteps.isCut === true
              ? [
                  <Text key="try-rest" dimColor wrap="wrap">
                    {w.tryRest}
                  </Text>,
                ]
              : []),
          ];

    // Past the last stage nothing is owed: one line says the task is done.
    const isDone = !flow.stages.some((stage) => stage.state === 'now');
    // Who the task waits for: the one block that asks for attention, first in the pane.
    const waits =
      isDone && holder.kind === 'you' ? (
        <Text color="success" wrap="wrap">
          ✓ {holder.line}
        </Text>
      ) : holder.kind === 'you' ? (
        <Box
          flexDirection="column"
          borderStyle="round"
          borderColor={YOU_COLOR}
          paddingX={1}
        >
          <Box flexDirection="row" gap={2}>
            {figure}
            <Box flexDirection="column" flexGrow={1}>
              <Text bold color={YOU_COLOR} wrap="wrap">
                {asksPermission !== null
                  ? w.waitsForPermission(asksPermission.tool)
                  : dialog !== null
                    ? w.waitsInDialog(dialog.length)
                    : questions.length > 0
                      ? w.waitsInChat(questions.length)
                      : asked === null
                        ? w.waitsForYou
                        : w.waitsForDiscovery(
                            (asked.tag === null
                              ? undefined
                              : w.discoveryKind[asked.tag]) ??
                              w.discoveryNamed(asked.id),
                          )}
              </Text>
              {/* At the gate before code, the way to what the plan builds and decided (#863):
                  before the question or the gate's sentence, a row of air after it. */}
              {gateLead !== null && (
                <Box
                  flexDirection="row"
                  columnGap={1}
                  flexWrap="wrap"
                  alignItems="center"
                  marginBottom={1}
                >
                  <Box flexShrink={1}>
                    <Text wrap="wrap">{gateLead}</Text>
                  </Box>
                  {keyedButton(ui, {
                    key: 'read-plan',
                    label: w.planRead,
                    // A letter: the digits stay with the question's options.
                    hotkey: 'p',
                    onPress: () => void update($, tab, () => 'plan' as const),
                  })}
                </Box>
              )}
              {/* Options the turn gave with no question in words, as the merge gate once did:
                  the line of the step says what they answer. At the merge gate it stays when
                  the question is the gate's own, the line that the PR is ready (#873); beside
                  another question there (checks red, a stale approval) it would say the
                  opposite. */}
              {asksPermission === null &&
                dialog === null &&
                asked === null &&
                (questions.length === 0 ||
                  (isMergeWait && isMergeGateAsk(chat))) && (
                  <Text wrap="wrap">{prLinked(holder.line, holder.pr)}</Text>
                )}
              {/* At the merge gate, a row of air before each block: the steps' line, the notes,
                  the findings apart, then the chat's question and its options. */}
              {isMergeWait &&
                [
                  ...mergeBlocks,
                  ...(chatLines.length > 0 ? [chatLines] : []),
                ].flatMap((block) => [<Text> </Text>, ...block])}
              {permissionLines}
              {dialogLines}
              {!isMergeWait && chatLines}
              {discoveryLines}
              {view.blockers !== null && (
                <Text bold color="warning" wrap="wrap">
                  {w.blockerRecorded}
                  {view.blockers}
                </Text>
              )}
            </Box>
          </Box>
          {buttons.length > 0 && (
            <Box flexDirection="row" gap={1} flexWrap="wrap" marginTop={1}>
              {buttons}
            </Box>
          )}
          {handTo}
          {conversations}
        </Box>
      ) : holder.kind === 'machine' ? (
        // A wait for CI has no character: how far the checks have got stands in its place.
        <Box
          flexDirection="column"
          borderStyle="round"
          borderColor={MACHINE_COLOR}
          paddingX={1}
        >
          <Box flexDirection="row" gap={2}>
            <Box key="wait-bar" flexShrink={0} width={FIGURE_COLUMNS}>
              <Progress
                label={w.checks}
                value={holder.bar.done}
                max={holder.bar.total}
                valueText={w.of(holder.bar.done, holder.bar.total)}
                color={MACHINE_COLOR}
              />
            </Box>
            <Box flexDirection="column" flexGrow={1}>
              <Text bold color={MACHINE_COLOR}>
                {w.waitsForCi}
              </Text>
              <Text wrap="wrap">{prLinked(holder.line, holder.pr)}</Text>
            </Box>
          </Box>
        </Box>
      ) : holder.kind === 'broken' ? (
        <Box
          flexDirection="column"
          borderStyle="round"
          borderColor="error"
          paddingX={1}
        >
          <Text bold color="error">
            {w.somethingFailed}
          </Text>
          <Text wrap="wrap">{prLinked(holder.line, holder.pr)}</Text>
          {/* Each failed check on a row of its own, so a narrow pane reads it: its page on
              GitHub, or its bare name when it has none. */}
          {holder.failed.map((check) => (
            <Text wrap="wrap">
              {'✗ '}
              {/* A blank label is refused, and the pane with it: a check with no name
                  shows its URL, or a dash when it has none either. */}
              {check.link === null ? (
                check.name.trim() === '' ? (
                  '—'
                ) : (
                  check.name
                )
              ) : check.name.trim() === '' ? (
                <Link href={check.link} />
              ) : (
                <Link href={check.link} label={check.name} />
              )}
            </Text>
          ))}
          {shownRerun?.state === 'asked' && (
            <Text color="success" wrap="wrap">
              {w.rerunAsked}
            </Text>
          )}
          {shownRerun?.state === 'refused' && shownRerun.error !== null && (
            <Text bold color="error" wrap="wrap">
              {w.rerunRefused(
                shownRerun.error.kind === 'other'
                  ? shownRerun.error.text
                  : w.githubError[shownRerun.error.kind],
              )}
            </Text>
          )}
          {/* No hotkey: a re-run is a write to GitHub, never one stray key away. Only for a
              run that has ended: GitHub does not re-run a run with a job still pending. */}
          {hub.repo !== null &&
            shownRerun?.state !== 'asked' &&
            shownRerun?.state !== 'sending' &&
            rerunIds(holder.failed, hub.repo, holder.pending).length > 0 && (
              <Box flexDirection="row" marginTop={1}>
                <Button
                  key="rerun"
                  label={w.rerun}
                  onPress={() => {
                    if (hub.repo !== null)
                      // A reload can drop the session under a send still in flight: nothing is left to tell.
                      void rerunChecks(
                        $,
                        hub.repo,
                        holder.pr,
                        holder.failed,
                        holder.pending,
                      ).catch(() => undefined);
                  }}
                />
              </Box>
            )}
        </Box>
      ) : (
        <Box flexDirection="row" gap={2}>
          {figure}
          <Box flexDirection="column" flexGrow={1}>
            <Text dimColor>{w.nothingWaits}</Text>
            <Text bold color={AGENT_COLOR}>
              {holder.isHeld
                ? w.roleHeld(holder.name)
                : w.roleWorks(holder.name)}
            </Text>
          </Box>
        </Box>
      );

    // Under the box, always: what `noticeOf` says of the task's own reading.
    const githubNotice =
      hub.repo === null ? null : noticeOf(hub, w.githubNotRead);

    // Where the task is, above the box: the stages as a path, the one in hand by name with
    // how far it has got, and what is done now and after it. Right under the header, so a pane
    // cut short still shows it.
    const color = HOLDER_COLOR[holder.kind];
    const at = flow.stages.findIndex((stage) => stage.state === 'now');
    const onStage = flow.stages[at];
    // The stages behind: all of them for a task that is done, the first alone for a grill
    // that closed and opened no task.
    const walked = flow.stages.filter((stage) => stage.state === 'done').length;
    // An advance seen a moment ago, said above the path while its time lasts.
    const landed = await read($, arrival);
    const announced =
      landed !== null &&
      landed.id === view.id &&
      clockNow - landed.at < ARRIVAL_MS
        ? landed
        : null;
    const spark =
      SPARKS[(await read($, arrivalFrame)) % SPARKS.length] ?? SPARKS[0];
    // The stages just left behind are marked on the path while their advance is announced.
    const passedAt =
      announced === null || announced.passed === null
        ? -1
        : flow.stages.findIndex((stage) => stage.name === announced.passed);
    const starred = passedAt === -1 ? 0 : Math.max(0, walked - passedAt);
    const where = (
      <Box key="where" flexDirection="column">
        {/* A filled block with a row of air under it, not one more green line: it has to stand
            out from the path. Its mark moves while it lasts. */}
        {announced !== null && (
          <Box flexDirection="row" marginBottom={1}>
            <Text key="arrival" bold inverse color="success" wrap="wrap">
              {` ${spark} `}
              {announced.isTaskDone
                ? w.taskCleared
                : announced.passed !== null && announced.passed !== 'Done'
                  ? w.stagePassed(w.stage[announced.passed])
                  : w.itemsDone(
                      announced.item,
                      announced.count,
                      announced.left,
                    )}{' '}
            </Text>
          </Box>
        )}
        {/* The path is the flow at a glance, and says so: the list further down names the same
            stages one by one, under a heading that counts them as the path does. */}
        <Box flexDirection="row" columnGap={2} flexWrap="wrap">
          <Text bold>{w.flow}</Text>
          <Text>
            <Text color="success">
              {Array.from({ length: walked - starred }, () => '✓').join('━')}
              {walked - starred > 0 && (starred > 0 || onStage !== undefined)
                ? '━'
                : ''}
            </Text>
            {Array.from({ length: starred }, (_, index) => [
              // The announcement's own mark, moving with it: the eye goes from one to the other.
              <Text key={`starred-${index}`} bold color="success">
                {spark}
              </Text>,
              index === starred - 1 && onStage === undefined ? null : (
                <Text color="success">━</Text>
              ),
            ])}
            {onStage !== undefined && <Text color={color}>●</Text>}
            <Text color="inactive">
              {'━○'.repeat(
                Math.max(
                  0,
                  flow.stages.length - walked - (onStage === undefined ? 0 : 1),
                ),
              )}
            </Text>
          </Text>
          {onStage !== undefined && (
            <Text dimColor>{w.stageOf(at + 1, flow.stages.length)}</Text>
          )}
        </Box>
        {onStage !== undefined && (
          <Text wrap="wrap">
            <Text bold>{w.stage[onStage.name]}</Text>
            {onStage.note === undefined || onStage.note === '' ? '' : ' · '}
            {prLinked(onStage.note ?? '', onStage.pr)}
          </Text>
        )}
        {onStage?.bar !== undefined && (
          <Progress
            label={w.of(onStage.bar.done, onStage.bar.total)}
            value={onStage.bar.done}
            max={onStage.bar.total}
            color="#34c759"
          />
        )}
        {/* A row of air sets what is done apart from where the task is. */}
        {flow.steps !== null && (
          <Box flexDirection="row" marginTop={1}>
            <Box width={2} flexShrink={0}>
              <Text color={color}>▶</Text>
            </Box>
            <Box flexShrink={1}>
              <Text wrap="wrap">
                <Text bold>{w.nowLabel}</Text> {flow.steps.now}
              </Text>
            </Box>
          </Box>
        )}
        {flow.steps !== null && (
          <Box flexDirection="row" paddingLeft={2}>
            <Box flexShrink={1}>
              <Text dimColor wrap="truncate-end">
                {w.thenLabel} {flow.steps.after}
              </Text>
            </Box>
          </Box>
        )}
      </Box>
    );

    const stageRow = (stage: FlowStage) => {
      const isNow = stage.state === 'now';
      const isLater = stage.state === 'later';
      const mark = stage.state === 'done' ? '✓' : isLater ? '○' : '●';
      const markColor =
        stage.state === 'done' ? 'success' : isLater ? 'inactive' : color;

      return (
        <Box flexDirection="column">
          <Box flexDirection="row">
            <Box width={2}>
              <Text color={markColor}>{mark}</Text>
            </Box>
            <Box width={stageColumn(w)}>
              <Text bold dimColor={isLater}>
                {w.stage[stage.name]}
              </Text>
            </Box>
            <Box width={actorColumn(w)}>
              <Text dimColor={isLater} color={isNow ? color : undefined}>
                {stage.actor}
              </Text>
            </Box>
            {/* Words alone, the PR's name too: a terminal with no hyperlinks writes a link's
                address after it, which would push the rest of this note out of a row that is
                cut at its end. The line of the stage in hand, above, is where the name is a
                link. */}
            <Text dimColor wrap="truncate-end">
              {stage.note ?? ''}
            </Text>
          </Box>
        </Box>
      );
    };

    return pane(
      <Text bold size="title">
        {flow.title}
      </Text>,
      <Text dimColor>
        {view.id === '' ? (
          w.grillOfDefine
        ) : hub.repo === null ? (
          `#${view.id}`
        ) : (
          <Link
            href={githubUrl(hub.repo, 'issues', view.id)}
            label={`#${view.id}`}
          />
        )}
        {view.id === '' ? '' : ' · '}
        {view.id === ''
          ? ''
          : view.branchKind === 'closeout'
            ? w.theCloseout
            : view.branchKind === 'task'
              ? w.theTaskBranch
              : w.onBranch(view.branch === '' ? w.noBranch : view.branch)}
        {hub.repo === null || shownPr === null ? null : ' · '}
        {hub.repo === null || shownPr === null ? null : (
          <Link
            href={githubUrl(hub.repo, 'pull', String(shownPr))}
            label={prName(shownPr)}
          />
        )}
      </Text>,
      // A grill has no issue yet: nothing on GitHub is its own.
      ...(view.id === ''
        ? []
        : [
            <Text dimColor>
              {[
                ...flow.facts,
                ...[assignedWords(hub, w)].filter((word) => word !== null),
              ].join(' · ')}
            </Text>,
          ]),
      <Text> </Text>,
      where,
      <Text> </Text>,
      waits,
      ...tryLines,
      ...flow.warnings.map((warning) => (
        <Text bold color="warning" wrap="wrap">
          {warning}
        </Text>
      )),
      ...(githubNotice === null || view.id === '' ? [] : [githubNotice]),
      <Text> </Text>,
      <Text bold>{w.stagesHeading(flow.stages.length)}</Text>,
      ...flow.stages.map(stageRow),
      <Text> </Text>,
      working,
    );
  });
}

export const register: Register = (on) => {
  registerPanelHooks(on);
  on('session.start', async ($, e, next) => {
    await startPanel($);
    return next(e);
  });
};
