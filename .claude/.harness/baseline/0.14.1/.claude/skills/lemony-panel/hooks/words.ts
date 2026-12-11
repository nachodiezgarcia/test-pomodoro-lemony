// Every fixed word the real pane, its band and its toasts say, in each language Settings offers.
// One type holds them, so a language that lacks an entry does not type-check. What the project's
// own files say (a task's title, a command's description, a discovery's question) is drawn as
// written; only the pane's own words change.
import type {
  AgentRow,
  GitHubError,
  Language,
  PanelTab,
  ProjectFilter,
} from '../types';
import type { StageName } from './flow';

/** A lemony role the pane names: who acts at a stage, or holds the move. */
export type Role =
  | 'orchestrator'
  | 'planner'
  | 'designer'
  | 'implementer'
  | 'reviewer'
  | 'architect'
  | 'spike';

export type Words = {
  tabs: Record<PanelTab, string>;
  stage: Record<StageName, string>;
  role: Record<Role, string>;
  you: string;
  ci: string;

  // What the slash command answers.
  paneOpened: (surfaces: string) => string;
  paneWaitsForSurface: string;
  paneNotDrawn: (reason: string, surfaces: string) => string;

  // The band above the prompt.
  bandDone: string;
  bandChecks: string;
  bandOpen: string;
  bandHidden: string;

  // Settings.
  bandSetting: string;
  bandAlways: string;
  bandNeedsYou: string;
  bandNever: string;
  // The notice of a correction's cost (#810), above the prompt and on the Task tab.
  noticeLead: string;
  noticeTalk: string;
  noticeDismiss: string;
  noticeInPrompt: string;
  noticeQueued: string;
  /** What the talk button puts in the prompt box, in the words the tool's description uses. */
  noticeTalkPrompt: string;
  languageSetting: string;
  /** Settings: the title of the group of the pane's own choices, its language and its band. */
  groupPanel: string;
  /** Settings: the title of the group of a question's options page (#806), and what that page is. */
  groupOptions: string;
  optionsAbout: string;
  /** Settings: whether a question's options open in the browser by themselves (#806). */
  optionsSetting: string;
  optionsByThemselves: string;
  optionsWithButton: string;
  /** The title of the browser tab the options open in. */
  optionsTitle: string;
  /** Under a dialog whose options have a page: what the panel did with it. */
  optionsOpened: string;
  optionsFailed: string;
  optionsOff: string;
  optionsOpen: string;
  optionsOpenAgain: string;
  optionsSource: string;
  modelsHeading: string;
  /** At the top of Settings: every setting is kept for the person, in Claude Code's own folder, not in the repository. */
  settingsKept: string;
  modelSession: string;
  /** The Orchestrator's row: the session's model, once Claude Code has said which it is. */
  orchestratorModel: (model: string | null) => string;
  /** Under the narrow list, where a press moves a role to the next choice. */
  modelPressNext: string;
  modelSessionMeans: string;

  // Project.
  openTasks: string;
  /** The Project tab's filters, each the name on its button. */
  filter: Record<ProjectFilter, string>;
  /** A row's stage when the task has none yet. */
  notStarted: string;
  /** Who has a row's task: the person, or nobody. */
  rowYou: string;
  rowNobody: string;
  /** What a row's task waits for, by its marks on GitHub. */
  rowWaitsYou: string;
  /** `who` is its first assignee; null when it has none, and nobody can be named. */
  rowWaitsOwner: (who: string | null) => string;
  rowWaitsDesigner: string;
  /** A part that waits for other parts of its feature to merge, each named as it is drawn (`#11`). */
  rowWaitsParts: (which: readonly string[]) => string;
  /** A part started on top of other parts not merged yet. */
  rowStackedOn: (which: readonly string[]) => string;
  /** A cut feature with no title. */
  featureNumber: (id: string) => string;
  /** How many parts a cut feature has, and how many of them are merged. */
  featureParts: (parts: number, merged: number) => string;
  featureDropped: (count: number) => string;
  featureNoIssue: (count: number) => string;
  featureClosed: (count: number) => string;
  rowPaused: string;
  noneInFilter: string;
  /** The Project tab's search field: its label, what it searches, its clear button, and no match. */
  search: string;
  searchPlaceholder: string;
  /** Beside the field while it has the keyboard: what Enter does, in a word. */
  searchSubmit: string;
  clearSearch: string;
  /** No match under the chosen filter while other filters hold some: how many, and the button that shows them. */
  noneFoundHere: (query: string, elsewhere: number) => string;
  seeAll: string;
  noneFoundAnywhere: (query: string) => string;
  /** The Project tab's reading line before GitHub answers: what the list holds meanwhile. */
  projectNotRead: string;
  /** Under the list when GitHub has more open tasks than it shows, before a link to them. */
  moreTasks: (shown: number) => string;
  moreTasksLink: string;
  pausedGrills: string;
  nothingOpen: string;
  inHand: string;
  resumeGrill: string;
  grillPromptInPrompt: string;
  noResumePrompt: string;

  // Help.
  fitsNow: string;
  noTaskOnBranch: string;
  grillIsOpen: string;
  taskInHand: (id: string) => string;
  noCommandFile: string;
  alsoAvailable: string;
  commandInPrompt: (name: string) => string;

  // The Task tab with no task, or with no state.
  noLemonyTask: string;
  openInCheckout: string;
  taskNumber: (id: string) => string;
  resumeInPrompt: (command: string) => string;
  noStateFiles: (id: string) => string;

  // The box that says who the task waits for.
  promptBusy: string;
  answerInChat: string;
  answerInDialog: string;
  raisedBy: (role: string) => string;
  alsoWaiting: (ids: readonly string[]) => string;
  optionInPrompt: (option: string) => string;
  handTo: string;
  /** The same words before the list of people, which sets a colon after them itself. */
  handToOneOf: string;
  /** The list's first line, while nobody is picked. */
  pickSomeone: string;
  handInPrompt: (answer: string) => string;
  /** The review threads GitHub holds unresolved on the PR, in the word people use for them. */
  openComments: (count: number, isMore: boolean, pr: number) => string;
  changesRequested: (pr: number) => string;
  /**
   * The button under the unresolved comments, or under the changes a review asked for: it puts
   * the request to the session's agent in the prompt.
   */
  askAgentToReview: string;
  addressComments: (pr: number) => string;
  addressChanges: (pr: number) => string;
  addressInPrompt: string;
  resumeButton: (command: string) => string;
  resumeSendIt: (command: string) => string;
  onDiscovery: (id: string) => string;
  answerInPrompt: (id: string) => string;
  explainOptions: string;
  explainOptionsOf: (id: string) => string;
  explainInPrompt: string;
  writeOwnAnswer: string;
  writeInPrompt: string;
  waitsForYou: string;
  waitsInDialog: (count: number) => string;
  waitsInChat: (count: number) => string;
  waitsForDiscovery: (what: string) => string;
  discoveryNamed: (id: string) => string;
  discoveryKind: Record<string, string>;
  blockerRecorded: string;
  waitsForCi: string;
  checks: string;
  somethingFailed: string;
  nothingWaits: string;
  roleWorks: (role: string) => string;
  roleHeld: (role: string) => string;

  // GitHub.
  githubNotRead: string;
  githubReadAgo: (minutes: number) => string;
  /** Under the box while GitHub answers: when it was last read, and that nobody has to ask. */
  githubReadAt: (time: string) => string;
  /** The same line while a reading the person asked for is on its way. */
  githubBeingRead: string;
  refresh: string;
  githubError: Record<Exclude<GitHubError['kind'], 'other'>, string>;
  ghFailedSilently: string;
  rerun: string;
  rerunAsked: string;
  rerunRefused: (reason: string) => string;

  // The header and the flow.
  grillOfDefine: string;
  theCloseout: string;
  theTaskBranch: string;
  onBranch: (branch: string) => string;
  noBranch: string;
  /** Before the path of the stages, under the Task tab's header. */
  flow: string;
  /** Above the list of the same stages, one per row: named by how many, as the path counts them. */
  stagesHeading: (count: number) => string;
  of: (done: number, total: number) => string;

  // What the flow says, worked out in `flow.ts`.
  modeStepByStep: string;
  modeAllAtOnce: string;
  noPrd: string;
  modeNotChosen: string;
  autoCommit: (isOn: boolean) => string;
  items: (count: number) => string;
  groups: (count: number) => string;
  groupOf: (group: number, groups: number) => string;
  /** Beside the path of the stages: which one the task is on. */
  stageOf: (at: number, total: number) => string;
  nowLabel: string;
  thenLabel: string;
  /** What each stage does, said after `nowLabel`. */
  doing: Record<StageName, string>;
  /** The stage that follows, said after `thenLabel`: its name, a fact of it when there is one, and who acts in it. */
  thenStage: (stage: string, actor: string, fact: string | null) => string;
  /** What follows the last stage. */
  thenDone: string;
  /** Above the path for a short while after an advance: a stage left behind, the task done, items of the plan done. */
  stagePassed: (stage: string) => string;
  taskCleared: string;
  itemsDone: (item: string | null, count: number, left: number) => string;
  /** Said after `nowLabel` while a built group waits for the person's go-ahead. */
  checkpointNow: (group: number) => string;
  stopped: (ids: readonly string[]) => string;
  /** Above the list of the failed checks, each on its own row. */
  checkFailed: (pr: number, count: number) => string;
  ciLine: (pr: number, done: number, total: number) => string;
  taskDone: (id: string) => string;
  designWaits: string;
  planNotWritten: string;
  gateWaits: string;
  closeoutPrReady: (pr: number) => string;
  mergedCloseoutNext: (pr: number) => string;
  closeoutStopped: string;
  mergeIsYours: string;
  prReadyMergeIsYours: (pr: number) => string;
  everyItemBuilt: string;
  checkpoint: (group: number, groups: number) => string;
  buildStoppedBeforeNext: string;
  buildStoppedAt: (code: string) => string;
  closeoutPrMerged: (pr: number) => string;
  closeoutPrClosed: (pr: number) => string;
  closeoutPr: (pr: number) => string;
  noChecks: string;
  checksOf: (done: number, total: number) => string;
  prNotRead: string;
  noPrYet: string;
  prMerged: (pr: number) => string;
  prClosed: (pr: number) => string;
  pr: (pr: number, isDraft: boolean) => string;
  githubDisagrees: (status: string, stage: string) => string;
  notAssigned: string;
  assignedTo: (names: readonly string[]) => string;
  assigneeYou: string;
  bandRoleWorks: (role: string) => string;
  bandRoleHeld: (role: string) => string;
  bandWaitsForCi: string;
  bandCheckFailed: string;
  bandWaitsForYou: string;
  bandWaitsForQuestion: string;
  bandWaitsForPermission: string;
  waitsForPermission: (tool: string) => string;
  permissionOf: (role: string) => string;
  answerPermission: string;
  bandWaitsForDiscovery: (id: string) => string;
  grillClosed: string;
  grillWaits: string;
  newTask: string;
  grillOpen: string;

  // The Agents block.
  agents: string;
  noSubAgent: string;
  agentStatus: Record<AgentRow['status'], string>;
  tokens: (count: string) => string;
  tokensSplit: (fresh: string, cached: string) => string;

  // The Plan tab (#863): what the plan builds and the calls the agent made in it.
  planDelivers: string;
  /** The heading of the calls: how many are listed, and how many internal ones are only counted. */
  planDecided: (count: number, internal: number) => string;
  planDecidedNone: string;
  planNothingDecided: string;
  planNoPlanYet: string;
  /** A plan with none of the sections the tab shows: written outside lemony, or before them. */
  planNoSections: string;
  planShow: string;
  planHide: string;
  /** An opened call: the labels in front of what it discarded and of what picking the other changes. */
  planDiscarded: string;
  planPickingTheOther: string;
  /** The line under the calls: the plan's groups, then its items, as the Task tab counts them. */
  planSize: (groups: number, items: number) => string;
  /** The last line, while the gate is the person's move: how one call is changed, an example by number (1 when there is only one). */
  planChangeOne: (count: number) => string;
  /** The Task tab's box at the gate: the line that leads to the Plan tab, and its button. */
  planBeforeCode: (count: number) => string;
  planRead: string;

  // The box at the merge gate (#873): the review's notes, its findings apart, the steps.
  /** The heading of the review's notes that do not block, with how many. */
  reviewNotesHeading: (count: number) => string;
  /** The heading of the findings outside the change, with how many. */
  findingsHeading: (count: number) => string;
  /** On a finding's line: the issue it was taken to, the link's label. */
  takenToIssue: (issue: number) => string;
  /** The button under the findings. */
  takeToIssue: string;
  /** What the button puts in the prompt: whole with the one finding left, up to its letter with several. */
  takeToIssueFill: (letter: string | null) => string;
  /** The toast after the button: with several findings left, the letter is the person's to add. */
  takeToIssueInPrompt: (isLetterLeft: boolean) => string;
  /** The steps' last line when some were left out, or cut: the rest is in the PR's description. */
  tryRest: string;
  /** The box's line that the steps are under it, with how many when they are numbered. */
  tryBelow: (steps: number | null) => string;
  /** The heading of the steps under the box. */
  tryHeading: string;
};

/**
 * A PR as every sentence names it, in both languages. The pane looks for this name in a line
 * that names a PR and draws it as a link to the PR: a sentence that names one another way
 * keeps its words and loses the link.
 */
export const prName = (pr: number): string => `PR #${pr}`;

const plural = (count: number, one: string, many: string): string =>
  `${count} ${count === 1 ? one : many}`;

const en: Words = {
  tabs: {
    task: 'Task',
    plan: 'Plan',
    project: 'Project',
    settings: 'Settings',
    help: 'Help',
  },
  stage: {
    Define: 'Define',
    Design: 'Design',
    Plan: 'Plan',
    Gate: 'Gate',
    Build: 'Build',
    Review: 'Review',
    Merge: 'Merge',
    Close: 'Close',
  },
  role: {
    orchestrator: 'Orchestrator',
    planner: 'Planner',
    designer: 'UI Designer',
    implementer: 'Implementer',
    reviewer: 'Reviewer',
    architect: 'Architect',
    spike: 'Spike Runner',
  },
  you: 'You',
  ci: 'CI',

  paneOpened: (surfaces) =>
    `Lemony panel opened (drawn on: ${surfaces}). In a terminal, ctrl+x tab moves the keys into it.`,
  paneWaitsForSurface:
    'Lemony panel is open: it is drawn as soon as the app or terminal attaches.',
  paneNotDrawn: (reason, surfaces) =>
    `Lemony panel is open but not drawn: ${reason} (surfaces attached: ${surfaces}).`,

  bandDone: 'done',
  bandChecks: 'checks',
  bandOpen: 'Open',
  bandHidden:
    'The band is hidden for this session: Settings in the lemony pane brings it back.',

  bandSetting: 'Band above the prompt',
  bandAlways: 'always',
  bandNeedsYou: 'only when it needs you',
  bandNever: 'never',
  noticeLead: 'Your change has a cost:',
  noticeTalk: 'Talk it over with the agent',
  noticeDismiss: 'Got it',
  noticeInPrompt: 'It is in the prompt: send it with Enter.',
  noticeQueued: 'Sent: the agent reads it when it can.',
  noticeTalkPrompt:
    'About the cost you see in my correction: explain it and tell me which alternatives you see.',
  languageSetting: 'Language',
  groupPanel: 'Panel',
  groupOptions: 'Visual options',
  optionsAbout:
    'When a question comes with options that are better seen drawn, the panel puts them on a page in your browser.',
  optionsSetting: 'Open the page',
  optionsByThemselves: 'automatically',
  optionsWithButton: 'only with the button',
  optionsTitle: 'The options of the question',
  optionsOpened: 'You can see the options in your browser now.',
  optionsFailed: 'The options could not be opened in the browser. Try again.',
  optionsOff: 'The options can be seen in the browser.',
  optionsOpen: 'Open in the browser',
  optionsOpenAgain: 'Open them again',
  optionsSource: 'See the source',
  modelsHeading: "Each agent's model",
  settingsKept:
    'Your own settings: they hold in all your projects, and none is kept in the repository.',
  modelSession: 'Session',
  orchestratorModel: (model) =>
    model === null
      ? 'your session (change it with /model)'
      : `${model}, your session (change it with /model)`,
  modelPressNext: 'Press a model to move to the next one.',
  modelSessionMeans:
    "Session: the agent runs on your session's model (/model).",

  openTasks: 'Tasks open in this project',
  filter: {
    active: 'Under way',
    pending: 'Not started',
    mine: 'Mine',
    waiting: 'Waiting for you',
    all: 'All',
  },
  notStarted: 'not started',
  rowYou: 'you',
  rowNobody: 'unassigned',
  rowWaitsYou: '⏳ waits for you',
  rowWaitsOwner: (who) =>
    who === null ? '⏳ waits for an answer' : `⏳ waits for ${who}`,
  rowWaitsDesigner: '⏳ waits for a designer',
  rowWaitsParts: (which) => `⏳ waits for ${which.join(', ')}`,
  rowStackedOn: (which) => `stacked on ${which.join(', ')}`,
  featureNumber: (id) => `Feature #${id}`,
  featureParts: (parts, merged) =>
    `${parts} ${parts === 1 ? 'part' : 'parts'} · ${merged} merged`,
  featureDropped: (count) => `${count} dropped`,
  featureNoIssue: (count) => `${count} with no issue yet`,
  featureClosed: (count) =>
    `${count} closed on GitHub, not dropped in the plan`,
  rowPaused: '⏸ paused',
  noneInFilter: 'No task under this filter.',
  search: 'Search',
  searchPlaceholder: 'number, name or person',
  searchSubmit: 'filter',
  clearSearch: 'Clear',
  noneFoundHere: (query, elsewhere) =>
    `No task with “${query}” under this filter: ${elsewhere} under the others.`,
  seeAll: 'Show all',
  noneFoundAnywhere: (query) => `No task with “${query}”.`,
  projectNotRead:
    'GitHub has not been read yet: only the task folders of this checkout are listed.',
  moreTasks: (shown) =>
    `The ${shown} most recently active are listed; the rest are on GitHub:`,
  moreTasksLink: 'open the issues',
  pausedGrills: 'Paused grills',
  nothingOpen:
    'Nothing is open in this project: no task folder and no paused grill.',
  inHand: 'in hand',
  resumeGrill: 'Resume the grill',
  grillPromptInPrompt:
    "The grill's Resume prompt is in the prompt: press Enter to send it.",
  noResumePrompt: 'its Resume prompt is empty',

  fitsNow: 'Fits now',
  noTaskOnBranch: 'No task on this branch.',
  grillIsOpen: 'A grill is open: its task does not exist yet.',
  taskInHand: (id) => `Task #${id} is in hand.`,
  noCommandFile: 'No command file found in this project.',
  alsoAvailable: 'Also available',
  commandInPrompt: (name) => `/${name} is in the prompt. Esc takes you there.`,

  noLemonyTask: 'No lemony task on this branch.',
  openInCheckout: 'Open in this checkout',
  taskNumber: (id) => `Task #${id}`,
  resumeInPrompt: (command) =>
    `${command} is in the prompt: press Enter to send it.`,
  noStateFiles: (id) =>
    `No state files for #${id} in this checkout: neither .claude/state/tasks/${id}/ nor its archive, and history.md has no line for it.`,

  promptBusy: 'The prompt is busy: answer what it asks first.',
  answerInChat: 'Answer in the chat.',
  answerInDialog: 'Answer it in the dialog under the chat.',
  raisedBy: (role) => `raised by the ${role}`,
  alsoWaiting: (ids) => `${ids.join(', ')} waits too.`,
  optionInPrompt: (option) =>
    `${option} is in the prompt: add to it if you like, and send it.`,
  handTo: 'Hand the task to:',
  handToOneOf: 'Hand the task to',
  pickSomeone: 'pick someone',
  handInPrompt: (answer) => `${answer} is in the prompt: send it.`,
  openComments: (count, isMore, pr) =>
    isMore
      ? `${count}+ unresolved comments on PR #${pr}`
      : `${count} unresolved comment${count === 1 ? '' : 's'} on PR #${pr}`,
  changesRequested: (pr) => `Changes requested on PR #${pr}`,
  askAgentToReview: 'Ask the agent to review them',
  addressComments: (pr) =>
    `PR #${pr} has unresolved review comments: read them and address them.`,
  addressChanges: (pr) =>
    `Changes were requested on PR #${pr}: read the review and address it.`,
  addressInPrompt: 'The message is in the prompt: send it.',
  resumeButton: (command) => `Resume (${command})`,
  resumeSendIt: (command) =>
    `${command} is in the prompt: press Enter to send it. Esc takes you there.`,
  onDiscovery: (id) => `On ${id}: `,
  answerInPrompt: (id) =>
    `Your answer to ${id} is in the prompt: add to it if you like, and send it.`,
  explainOptions: 'Explain the options',
  explainOptionsOf: (id) => `Explain the options of ${id}`,
  explainInPrompt:
    'Your request is in the prompt: send it to have them explained.',
  writeOwnAnswer: 'Write my own answer…',
  writeInPrompt:
    'Write your answer in the prompt and send it. Esc takes you there.',
  waitsForYou: 'Waits for you',
  waitsInDialog: (count) =>
    `Waits for you: ${count === 1 ? 'a question' : `${count} questions`} in the dialog`,
  waitsInChat: (count) =>
    `Waits for you: ${count === 1 ? 'a question' : `${count} questions`} in the chat`,
  waitsForDiscovery: (what) => `Waits for you: ${what}`,
  discoveryNamed: (id) => `discovery ${id}`,
  discoveryKind: {
    T1: 'the code contradicts the plan',
    T2: 'the plan leaves a decision open',
    T3: 'the plan reaches out of scope',
    T4: 'what the plan builds already exists',
    T5: 'the plan cannot be built as written',
    T6: 'the plan breaks a project convention',
  },
  blockerRecorded: 'Blocker recorded: ',
  waitsForCi: 'Waits for CI',
  checks: 'checks',
  somethingFailed: 'Something failed: waits for you',
  nothingWaits: 'Nothing waits for you.',
  roleWorks: (role) => `● The ${role} works`,
  roleHeld: (role) => `● The ${role} waits for background work of its own`,

  githubNotRead:
    'GitHub has not been read yet: who the task is assigned to and its PR are unknown.',
  githubReadAgo: (minutes) =>
    `GitHub read ${minutes} min ago: it may have changed.`,
  githubReadAt: (time) => `GitHub read at ${time} · updates by itself`,
  githubBeingRead: 'Reading GitHub…',
  refresh: '↻ Refresh',
  githubError: {
    'missing-gh': 'gh is not installed, or it could not start.',
    auth: 'gh is not logged in: run gh auth login.',
    'not-found': 'The repository in task_storage is not found on GitHub.',
    offline: 'No connection to GitHub.',
  },
  ghFailedSilently: 'gh failed with no message.',
  rerun: '↻ Re-run',
  rerunAsked: 'Re-run requested: waiting for GitHub.',
  rerunRefused: (reason) => `The failed checks were not re-run: ${reason}`,

  grillOfDefine: 'the grill of /define',
  theCloseout: 'the closeout',
  theTaskBranch: 'the task branch',
  onBranch: (branch) => `on ${branch}`,
  noBranch: 'no branch',
  flow: 'Flow',
  stagesHeading: (count) => `The ${count} stages`,
  of: (done, total) => `${done} of ${total}`,

  modeStepByStep: 'step by step',
  modeAllAtOnce: 'all at once',
  noPrd: 'no PRD',
  modeNotChosen: 'mode not chosen',
  autoCommit: (isOn) => `auto-commit ${isOn ? 'on' : 'off'}`,
  items: (count) => plural(count, 'item', 'items'),
  groups: (count) => plural(count, 'group', 'groups'),
  groupOf: (group, groups) => `group ${group} of ${groups}`,
  stageOf: (at, total) => `stage ${at} of ${total}`,
  nowLabel: 'Now:',
  thenLabel: 'Then:',
  doing: {
    Define: 'define the task',
    Design: 'design the UI',
    Plan: 'write the plan',
    Gate: 'approve the plan',
    Build: "build the plan's items",
    Review: 'review the code',
    Merge: 'merge the PR',
    Close: 'close the task out',
  },
  thenStage: (stage, actor, fact) =>
    fact === null ? `${stage} (${actor})` : `${stage}, ${fact} (${actor})`,
  thenDone: 'the task is done',
  stagePassed: (stage) => `Stage cleared: ${stage}!`,
  taskCleared: 'Task done!',
  itemsDone: (item, count, left) =>
    `${item === null ? plural(count, 'item', 'items') : item} done · ${left === 0 ? 'the plan is built' : `${left} to go`}`,
  checkpointNow: (group) => `the checkpoint of group ${group}`,
  stopped: (ids) =>
    `stopped: discover${ids.length === 1 ? 'y' : 'ies'} ${ids.join(', ')}`,
  checkFailed: (pr, count) =>
    count === 1
      ? `A check failed on PR #${pr}:`
      : `${count} checks failed on PR #${pr}:`,
  ciLine: (pr, done, total) =>
    `Waits for CI: checks on PR #${pr}, ${done} of ${total} done.`,
  taskDone: (id) =>
    `Task #${id} is done: its closeout is recorded in history.md.`,
  designWaits: 'The design waits for its definition.',
  planNotWritten: 'The plan is not written yet.',
  gateWaits: 'The gate before code: the plan waits for your answer.',
  closeoutPrReady: (pr) =>
    `The closeout's PR #${pr} is ready: it is merged once its checks pass.`,
  mergedCloseoutNext: (pr) => `PR #${pr} is merged: the closeout is next.`,
  closeoutStopped: 'The closeout stopped before it ended.',
  mergeIsYours: 'The merge is yours.',
  prReadyMergeIsYours: (pr) => `PR #${pr} is ready: the merge is yours.`,
  everyItemBuilt: 'Every item is built: the PR is not open yet.',
  checkpoint: (group, groups) =>
    `Group ${group} of ${groups} is built: the checkpoint.`,
  buildStoppedBeforeNext: 'The build stopped before its next item.',
  buildStoppedAt: (code) => `The build stopped at ${code}.`,
  closeoutPrMerged: (pr) => `closeout PR #${pr} merged`,
  closeoutPrClosed: (pr) => `closeout PR #${pr} closed unmerged`,
  closeoutPr: (pr) => `closeout PR #${pr}`,
  noChecks: 'no checks',
  checksOf: (done, total) => `checks ${done} of ${total}`,
  prNotRead: 'PR: not read yet',
  noPrYet: 'no PR yet',
  prMerged: (pr) => `PR #${pr} merged`,
  prClosed: (pr) => `PR #${pr} closed unmerged`,
  pr: (pr, isDraft) => `PR #${pr}${isDraft ? ' (draft)' : ''}`,
  githubDisagrees: (status, stage) =>
    `GitHub says the issue is ${status}; the files say ${stage}.`,
  notAssigned: 'not assigned',
  assignedTo: (names) => `assigned to ${names.join(', ')}`,
  assigneeYou: 'you',
  bandRoleWorks: (role) => `${role} works`,
  bandRoleHeld: (role) => `${role} waits`,
  bandWaitsForCi: 'waits for CI',
  bandCheckFailed: 'a check failed',
  bandWaitsForYou: 'waits for you',
  bandWaitsForQuestion: 'waits for you: a question',
  bandWaitsForPermission: 'waits for you: a permission',
  waitsForPermission: (tool) => `Waits for you: permission to use ${tool}`,
  permissionOf: (role) => `asked by the ${role}`,
  answerPermission: 'Allow it or refuse it in the dialog under the chat.',
  bandWaitsForDiscovery: (id) => `waits for you: ${id}`,
  grillClosed: 'The grill is closed and no task was opened from it.',
  grillWaits: 'The grill waits for your answer.',
  newTask: 'A new task',
  grillOpen: 'grill open',

  agents: 'Agents',
  noSubAgent: 'No sub-agent has run in this session.',
  agentStatus: {
    pending: 'starting',
    running: 'working',
    waiting: 'waiting',
    idle: 'idle',
    completed: 'done',
    failed: 'failed',
    killed: 'stopped',
  },
  tokens: (count) => `${count} tokens`,
  tokensSplit: (fresh, cached) =>
    `${fresh} new tokens · ${cached} re-read from cache`,

  planDelivers: 'What will be built',
  planDecided: (count, internal) =>
    internal === 0
      ? `What the agent decided (${count})`
      : `What the agent decided (${count}, and ${internal} internal)`,
  planDecidedNone: 'What the agent decided',
  planNothingDecided: 'Nothing: the plan follows the request as written.',
  planNoPlanYet:
    'This task has no plan yet: the Planner writes it before the gate.',
  planNoSections:
    "This task's plan does not say what it builds or what the agent decided.",
  planShow: 'Show',
  planHide: 'Hide',
  planDiscarded: 'Discarded:',
  planPickingTheOther: 'Picking the other:',
  planSize: (groups, items) =>
    `The plan is built in ${plural(groups, 'group', 'groups')} (${plural(items, 'item', 'items')})`,
  planChangeOne: (count) =>
    `To change one, write in the chat, for example: change ${count === 1 ? 1 : 2}`,
  planBeforeCode: (count) =>
    count === 0
      ? 'Before code: what will be built.'
      : `Before code: what will be built and ${plural(count, 'call', 'calls')} of the agent.`,
  planRead: 'Read the plan',
  reviewNotesHeading: (count) =>
    count === 1
      ? '1 note of the review that does not block'
      : `${count} notes of the review that do not block`,
  findingsHeading: (count) =>
    `${plural(count, 'finding', 'findings')} apart, outside this change`,
  takenToIssue: (issue) => `taken to issue #${issue}`,
  takeToIssue: 'Take to an issue of its own',
  takeToIssueFill: (letter) =>
    letter === null
      ? 'Take finding '
      : `Take finding ${letter} to an issue of its own.`,
  takeToIssueInPrompt: (isLetterLeft) =>
    isLetterLeft
      ? 'The sentence is in the prompt: add the letter and send it.'
      : 'The sentence is in the prompt: send it.',
  tryRest: 'The rest is in the PR.',
  tryBelow: (steps) =>
    steps === null
      ? 'How to try it: below this box.'
      : `How to try it: ${plural(steps, 'step', 'steps')}, below this box.`,
  tryHeading: 'How to try it',
};

const es: Words = {
  tabs: {
    task: 'Tarea',
    plan: 'Plan',
    project: 'Proyecto',
    settings: 'Ajustes',
    help: 'Ayuda',
  },
  stage: {
    Define: 'Definir',
    Design: 'Diseñar',
    Plan: 'Planificar',
    Gate: 'Aprobar',
    Build: 'Construir',
    Review: 'Revisar',
    Merge: 'Merge',
    Close: 'Cerrar',
  },
  role: {
    orchestrator: 'Orquestador',
    planner: 'Planificador',
    designer: 'Diseñador de UI',
    implementer: 'Implementador',
    reviewer: 'Revisor',
    architect: 'Arquitecto',
    spike: 'Spike Runner',
  },
  you: 'Tú',
  ci: 'CI',

  paneOpened: (surfaces) =>
    `Panel de lemony abierto (se dibuja en: ${surfaces}). En un terminal, ctrl+x tab le pasa el teclado.`,
  paneWaitsForSurface:
    'El panel de lemony está abierto: se dibuja en cuanto se conecte la app o el terminal.',
  paneNotDrawn: (reason, surfaces) =>
    `El panel de lemony está abierto pero no se dibuja: ${reason} (superficies conectadas: ${surfaces}).`,

  bandDone: 'hecha',
  bandChecks: 'checks',
  bandOpen: 'Abrir',
  bandHidden:
    'La banda está oculta en esta sesión: Ajustes, en el panel de lemony, la vuelve a mostrar.',

  bandSetting: 'Banda sobre el prompt',
  bandAlways: 'siempre',
  bandNeedsYou: 'solo cuando te necesita',
  bandNever: 'nunca',
  noticeLead: 'Tu cambio tiene un coste:',
  noticeTalk: 'Hablarlo con el agente',
  noticeDismiss: 'Entendido',
  noticeInPrompt: 'Está en el prompt: envíalo con Enter.',
  noticeQueued: 'Enviado: el agente lo leerá en cuanto pueda.',
  noticeTalkPrompt:
    'Sobre el coste que ves en mi corrección: explícamelo y dime qué alternativas ves.',
  languageSetting: 'Idioma',
  groupPanel: 'Panel',
  groupOptions: 'Opciones visuales',
  optionsAbout:
    'Cuando una pregunta trae opciones que se ven mejor dibujadas, el panel las pone en una página de tu navegador.',
  optionsSetting: 'Abrir la página',
  optionsByThemselves: 'automáticamente',
  optionsWithButton: 'solo con el botón',
  optionsTitle: 'Las opciones de la pregunta',
  optionsOpened: 'Ya puedes ver las opciones en tu navegador.',
  optionsFailed:
    'No se han podido abrir las opciones en el navegador. Inténtalo de nuevo.',
  optionsOff: 'Las opciones se pueden ver en el navegador.',
  optionsOpen: 'Abrir en el navegador',
  optionsOpenAgain: 'Volver a abrirlas',
  optionsSource: 'Ver el código fuente',
  modelsHeading: 'Modelo de cada agente',
  settingsKept:
    'Ajustes tuyos: valen en todos tus proyectos y ninguno se guarda en el repositorio.',
  modelSession: 'Sesión',
  orchestratorModel: (model) =>
    model === null
      ? 'tu sesión (se cambia con /model)'
      : `${model}, tu sesión (se cambia con /model)`,
  modelPressNext: 'Pulsa un modelo para pasar al siguiente.',
  modelSessionMeans: 'Sesión: el agente usa el modelo de tu sesión (/model).',

  openTasks: 'Tareas abiertas en este proyecto',
  filter: {
    active: 'En marcha',
    pending: 'Sin empezar',
    mine: 'Mías',
    waiting: 'Te esperan',
    all: 'Todas',
  },
  notStarted: 'sin empezar',
  rowYou: 'tú',
  rowNobody: 'sin asignar',
  rowWaitsYou: '⏳ te espera a ti',
  rowWaitsOwner: (who) =>
    who === null ? '⏳ espera respuesta' : `⏳ espera a ${who}`,
  rowWaitsDesigner: '⏳ espera a un diseñador',
  rowWaitsParts: (which) => `⏳ espera a ${which.join(', ')}`,
  rowStackedOn: (which) => `apilada sobre ${which.join(', ')}`,
  featureNumber: (id) => `Feature #${id}`,
  featureParts: (parts, merged) =>
    `${parts} ${parts === 1 ? 'parte' : 'partes'} · ${merged} con merge`,
  featureDropped: (count) =>
    `${count} ${count === 1 ? 'descartada' : 'descartadas'}`,
  featureNoIssue: (count) => `${count} sin issue todavía`,
  featureClosed: (count) =>
    `${count} ${count === 1 ? 'cerrada' : 'cerradas'} en GitHub, sin descartar en el plan`,
  rowPaused: '⏸ en pausa',
  noneInFilter: 'Ninguna tarea en este filtro.',
  search: 'Buscar',
  searchPlaceholder: 'número, nombre o persona',
  searchSubmit: 'filtrar',
  clearSearch: 'Limpiar',
  noneFoundHere: (query, elsewhere) =>
    `Ninguna tarea con «${query}» en este filtro: hay ${elsewhere} en los demás.`,
  seeAll: 'Ver todas',
  noneFoundAnywhere: (query) => `Ninguna tarea con «${query}».`,
  projectNotRead:
    'GitHub aún no se ha leído: solo se listan las carpetas de tarea de este checkout.',
  moreTasks: (shown) =>
    `Se listan las ${shown} de actividad más reciente; el resto está en GitHub:`,
  moreTasksLink: 'abrir los issues',
  pausedGrills: 'Grills en pausa',
  nothingOpen:
    'No hay nada abierto en este proyecto: ninguna carpeta de tarea ni ningún grill en pausa.',
  inHand: 'en curso',
  resumeGrill: 'Retomar el grill',
  grillPromptInPrompt:
    'El Resume prompt del grill está en el prompt: pulsa Enter para enviarlo.',
  noResumePrompt: 'su Resume prompt está vacío',

  fitsNow: 'Encaja ahora',
  noTaskOnBranch: 'No hay tarea en esta rama.',
  grillIsOpen: 'Hay un grill abierto: su tarea aún no existe.',
  taskInHand: (id) => `La tarea #${id} está en curso.`,
  noCommandFile: 'No hay ningún fichero de comando en este proyecto.',
  alsoAvailable: 'También disponibles',
  commandInPrompt: (name) => `/${name} está en el prompt. Esc te lleva allí.`,

  noLemonyTask: 'No hay tarea de lemony en esta rama.',
  openInCheckout: 'Abiertas en este checkout',
  taskNumber: (id) => `Tarea #${id}`,
  resumeInPrompt: (command) =>
    `${command} está en el prompt: pulsa Enter para enviarlo.`,
  noStateFiles: (id) =>
    `No hay ficheros de estado de #${id} en este checkout: ni .claude/state/tasks/${id}/ ni su archivo, y history.md no tiene línea para ella.`,

  promptBusy: 'El prompt está ocupado: responde primero a lo que pregunta.',
  answerInChat: 'Responde en el chat.',
  answerInDialog: 'Respóndela en el diálogo bajo el chat.',
  raisedBy: (role) => `planteado por el ${role}`,
  alsoWaiting: (ids) =>
    ids.length === 1
      ? `${ids[0]} también espera.`
      : `${ids.join(', ')} también esperan.`,
  optionInPrompt: (option) =>
    `${option} está en el prompt: añade lo que quieras y envíalo.`,
  handTo: 'Pasar la tarea a:',
  handToOneOf: 'Pasar la tarea a',
  pickSomeone: 'elige a alguien',
  handInPrompt: (answer) => `${answer} está en el prompt: envíalo.`,
  openComments: (count, isMore, pr) =>
    isMore
      ? `${count}+ comentarios sin resolver en la PR #${pr}`
      : count === 1
        ? `1 comentario sin resolver en la PR #${pr}`
        : `${count} comentarios sin resolver en la PR #${pr}`,
  changesRequested: (pr) => `Se han pedido cambios en la PR #${pr}`,
  askAgentToReview: 'Pedir al agente que los revise',
  addressComments: (pr) =>
    `La PR #${pr} tiene comentarios de revisión sin resolver: léelos y atiéndelos.`,
  addressChanges: (pr) =>
    `Se han pedido cambios en la PR #${pr}: lee la revisión y atiéndela.`,
  addressInPrompt: 'El mensaje está en el prompt: envíalo.',
  resumeButton: (command) => `Retomar (${command})`,
  resumeSendIt: (command) =>
    `${command} está en el prompt: pulsa Enter para enviarlo. Esc te lleva allí.`,
  onDiscovery: (id) => `Sobre ${id}: `,
  answerInPrompt: (id) =>
    `Tu respuesta a ${id} está en el prompt: añade lo que quieras y envíala.`,
  explainOptions: 'Explícame las opciones',
  explainOptionsOf: (id) => `Explícame las opciones de ${id}`,
  explainInPrompt:
    'Tu petición está en el prompt: envíala para que te las explique.',
  writeOwnAnswer: 'Escribir mi propia respuesta…',
  writeInPrompt:
    'Escribe tu respuesta en el prompt y envíala. Esc te lleva allí.',
  waitsForYou: 'Te espera a ti',
  waitsInDialog: (count) =>
    `Te espera a ti: ${count === 1 ? 'una pregunta' : `${count} preguntas`} en el diálogo`,
  waitsInChat: (count) =>
    `Te espera a ti: ${count === 1 ? 'una pregunta' : `${count} preguntas`} en el chat`,
  waitsForDiscovery: (what) => `Te espera a ti: ${what}`,
  discoveryNamed: (id) => `descubrimiento ${id}`,
  discoveryKind: {
    T1: 'el código contradice el plan',
    T2: 'el plan deja una decisión abierta',
    T3: 'el plan se sale del alcance',
    T4: 'lo que el plan construye ya existe',
    T5: 'el plan no se puede construir tal como está escrito',
    T6: 'el plan rompe una convención del proyecto',
  },
  blockerRecorded: 'Bloqueo anotado: ',
  waitsForCi: 'Espera a CI',
  checks: 'checks',
  somethingFailed: 'Algo falló: te espera a ti',
  nothingWaits: 'Nada te espera.',
  roleWorks: (role) => `● Trabaja el ${role}`,
  roleHeld: (role) => `● El ${role} espera a un trabajo suyo en segundo plano`,

  githubNotRead:
    'GitHub aún no se ha leído: no se sabe a quién está asignada la tarea ni su PR.',
  githubReadAgo: (minutes) =>
    `GitHub se leyó hace ${minutes} min: puede haber cambiado.`,
  githubReadAt: (time) => `GitHub leído a las ${time} · se actualiza solo`,
  githubBeingRead: 'Leyendo GitHub…',
  refresh: '↻ Actualizar',
  githubError: {
    'missing-gh': 'gh no está instalado, o no pudo arrancar.',
    auth: 'gh no tiene sesión iniciada: ejecuta gh auth login.',
    'not-found': 'El repositorio de task_storage no existe en GitHub.',
    offline: 'No hay conexión con GitHub.',
  },
  ghFailedSilently: 'gh falló sin dar mensaje.',
  rerun: '↻ Relanzar',
  rerunAsked: 'Relanzamiento pedido: esperando a GitHub.',
  rerunRefused: (reason) => `No se relanzaron los checks: ${reason}`,

  grillOfDefine: 'el grill de /define',
  theCloseout: 'el cierre',
  theTaskBranch: 'la rama de la tarea',
  onBranch: (branch) => `en ${branch}`,
  noBranch: 'sin rama',
  flow: 'Flujo',
  stagesHeading: (count) => `Las ${count} etapas`,
  of: (done, total) => `${done} de ${total}`,

  modeStepByStep: 'paso a paso',
  modeAllAtOnce: 'todo de una vez',
  noPrd: 'sin PRD',
  modeNotChosen: 'modo sin elegir',
  autoCommit: (isOn) => `auto-commit ${isOn ? 'activado' : 'desactivado'}`,
  items: (count) => plural(count, 'elemento', 'elementos'),
  groups: (count) => plural(count, 'grupo', 'grupos'),
  groupOf: (group, groups) => `grupo ${group} de ${groups}`,
  stageOf: (at, total) => `etapa ${at} de ${total}`,
  nowLabel: 'Ahora:',
  thenLabel: 'Luego:',
  doing: {
    Define: 'definir la tarea',
    Design: 'diseñar la interfaz',
    Plan: 'escribir el plan',
    Gate: 'aprobar el plan',
    Build: 'construir los elementos del plan',
    Review: 'revisar el código',
    Merge: 'hacer el merge de la PR',
    Close: 'cerrar la tarea',
  },
  thenStage: (stage, actor, fact) =>
    fact === null ? `${stage} (${actor})` : `${stage}, ${fact} (${actor})`,
  thenDone: 'la tarea queda terminada',
  stagePassed: (stage) => `¡Etapa superada: ${stage}!`,
  taskCleared: '¡Tarea terminada!',
  itemsDone: (item, count, left) =>
    `${item === null ? (count === 1 ? '1 elemento hecho' : `${count} elementos hechos`) : `${item} hecho`} · ${left === 0 ? 'plan construido' : left === 1 ? 'queda 1' : `quedan ${left}`}`,
  checkpointNow: (group) => `punto de control del grupo ${group}`,
  stopped: (ids) =>
    `parado: descubrimiento${ids.length === 1 ? '' : 's'} ${ids.join(', ')}`,
  checkFailed: (pr, count) =>
    count === 1
      ? `Falló un check en la PR #${pr}:`
      : `Fallaron ${count} checks en la PR #${pr}:`,
  ciLine: (pr, done, total) =>
    `Espera a CI: checks de la PR #${pr}, ${done} de ${total} terminados.`,
  taskDone: (id) =>
    `La tarea #${id} está hecha: su cierre está anotado en history.md.`,
  designWaits: 'El diseño espera su definición.',
  planNotWritten: 'El plan aún no está escrito.',
  gateWaits: 'La aprobación antes del código: el plan espera tu respuesta.',
  closeoutPrReady: (pr) =>
    `La PR #${pr} del cierre está lista: se hace el merge cuando pasen sus checks.`,
  mergedCloseoutNext: (pr) =>
    `La PR #${pr} tiene el merge hecho: el cierre es lo siguiente.`,
  closeoutStopped: 'El cierre se paró antes de terminar.',
  mergeIsYours: 'El merge te toca a ti.',
  prReadyMergeIsYours: (pr) =>
    `La PR #${pr} está lista: el merge te toca a ti.`,
  everyItemBuilt:
    'Todos los elementos están construidos: la PR aún no está abierta.',
  checkpoint: (group, groups) =>
    `El grupo ${group} de ${groups} está construido: el punto de control.`,
  buildStoppedBeforeNext:
    'La construcción se paró antes de su siguiente elemento.',
  buildStoppedAt: (code) => `La construcción se paró en ${code}.`,
  closeoutPrMerged: (pr) => `PR #${pr} del cierre con merge`,
  closeoutPrClosed: (pr) => `PR #${pr} del cierre cerrada sin merge`,
  closeoutPr: (pr) => `PR #${pr} del cierre`,
  noChecks: 'sin checks',
  checksOf: (done, total) => `checks ${done} de ${total}`,
  prNotRead: 'PR: aún sin leer',
  noPrYet: 'aún sin PR',
  prMerged: (pr) => `PR #${pr} con merge`,
  prClosed: (pr) => `PR #${pr} cerrada sin merge`,
  pr: (pr, isDraft) => `PR #${pr}${isDraft ? ' (borrador)' : ''}`,
  githubDisagrees: (status, stage) =>
    `GitHub dice que el issue está ${status}; los ficheros dicen ${stage}.`,
  notAssigned: 'sin asignar',
  assignedTo: (names) => `asignada a ${names.join(', ')}`,
  assigneeYou: 'ti',
  bandRoleWorks: (role) => `trabaja el ${role}`,
  bandRoleHeld: (role) => `espera el ${role}`,
  bandWaitsForCi: 'espera a CI',
  bandCheckFailed: 'falló un check',
  bandWaitsForYou: 'te espera a ti',
  bandWaitsForQuestion: 'te espera a ti: una pregunta',
  bandWaitsForPermission: 'te espera a ti: un permiso',
  waitsForPermission: (tool) => `Te espera a ti: permiso para usar ${tool}`,
  permissionOf: (role) => `lo pide el ${role}`,
  answerPermission: 'Permítelo o recházalo en el diálogo bajo el chat.',
  bandWaitsForDiscovery: (id) => `te espera a ti: ${id}`,
  grillClosed: 'El grill está cerrado y no abrió ninguna tarea.',
  grillWaits: 'El grill espera tu respuesta.',
  newTask: 'Una tarea nueva',
  grillOpen: 'grill abierto',

  agents: 'Agentes',
  noSubAgent: 'Ningún sub-agente ha trabajado en esta sesión.',
  agentStatus: {
    pending: 'arrancando',
    running: 'trabajando',
    waiting: 'esperando',
    idle: 'en reposo',
    completed: 'hecho',
    failed: 'falló',
    killed: 'parado',
  },
  tokens: (count) => `${count} tokens`,
  tokensSplit: (fresh, cached) =>
    `${fresh} tokens nuevos · ${cached} releídos de caché`,

  planDelivers: 'Qué se va a construir',
  planDecided: (count, internal) =>
    internal === 0
      ? `Lo que decidió el agente (${count})`
      : `Lo que decidió el agente (${count}, y ${plural(internal, 'interna', 'internas')})`,
  planDecidedNone: 'Lo que decidió el agente',
  planNothingDecided: 'Nada: el plan sigue la petición tal cual.',
  planNoPlanYet:
    'Esta tarea aún no tiene plan: lo escribe el Planificador antes de la aprobación.',
  planNoSections:
    'El plan de esta tarea no dice qué construye ni qué decidió el agente.',
  planShow: 'Ver',
  planHide: 'Ocultar',
  planDiscarded: 'Descartado:',
  planPickingTheOther: 'Si eliges la otra:',
  planSize: (groups, items) =>
    `El plan se construye en ${plural(groups, 'grupo', 'grupos')} (${plural(items, 'elemento', 'elementos')})`,
  planChangeOne: (count) =>
    `Para cambiar una, escribe en el chat, por ejemplo: change ${count === 1 ? 1 : 2}`,
  planBeforeCode: (count) =>
    count === 0
      ? 'Antes del código: qué se va a construir.'
      : `Antes del código: qué se va a construir y ${plural(count, 'decisión', 'decisiones')} del agente.`,
  planRead: 'Leer el plan',
  reviewNotesHeading: (count) =>
    count === 1
      ? '1 aviso de la revisión que no bloquea'
      : `${count} avisos de la revisión que no bloquean`,
  findingsHeading: (count) =>
    `${plural(count, 'hallazgo', 'hallazgos')} aparte, fuera de este cambio`,
  takenToIssue: (issue) => `llevado al issue #${issue}`,
  takeToIssue: 'Sacar a un issue aparte',
  takeToIssueFill: (letter) =>
    letter === null
      ? 'Saca a un issue aparte el hallazgo '
      : `Saca a un issue aparte el hallazgo ${letter}.`,
  takeToIssueInPrompt: (isLetterLeft) =>
    isLetterLeft
      ? 'La frase está en el prompt: añade la letra y envíala.'
      : 'La frase está en el prompt: envíala.',
  tryRest: 'El resto está en el PR.',
  tryBelow: (steps) =>
    steps === null
      ? 'Cómo probarlo: debajo de este cuadro.'
      : `Cómo probarlo: ${plural(steps, 'paso', 'pasos')}, debajo de este cuadro.`,
  tryHeading: 'Cómo probarlo',
};

export const WORDS: Readonly<Record<Language, Words>> = { en, es };

/** The languages Settings offers, each named in its own words. */
export const LANGUAGES: readonly { value: Language; label: string }[] = [
  { value: 'en', label: 'English' },
  { value: 'es', label: 'Español' },
];

/** The width a column of stage names needs in a language: its longest name and a space. */
export const stageColumn = (words: Words): number =>
  Math.max(9, ...Object.values(words.stage).map((name) => name.length + 1));

/** The width a column of actors needs in a language: its longest role or `You`, and a space. */
export const actorColumn = (words: Words): number =>
  Math.max(
    14,
    ...[...Object.values(words.role), words.you, words.ci].map(
      (name) => name.length + 1,
    ),
  );
