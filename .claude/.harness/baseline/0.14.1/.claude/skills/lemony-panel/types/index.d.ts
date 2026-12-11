export type TaskView = {
  /** The task's issue number, read off the task branch. */
  id: string;
  /**
   * The task's own branch (`harness/<id>-<slug>`), its closeout's (`harness/closeout-<id>`), or
   * another branch the session went to while this task is still its own (`main` after a merge).
   */
  branchKind: 'task' | 'closeout' | 'other';
  /** The closeout moved the task's state to `.claude/state/tasks/_archive/<id>/`. */
  isArchived: boolean;
  /** `.claude/state/history.md` holds the task's line: its closeout recorded it. */
  isDone: boolean;
  /** The live branch's name. */
  branch: string;
  /** Whether `progress.md` exists: lemony writes it when the task opens. */
  hasProgress: boolean;
  /** Whether `plan/tasks.md` exists. */
  hasPlan: boolean;
  /** Whether `plan/ui-handoff.md` exists: the task has a design, closed or still being defined. */
  hasDesign: boolean;
  /** `plan/ui-handoff.md` says its design is still being defined: a `Status` other than `completed`. */
  isDesignOpen: boolean;
  /** The heading of the task's `progress.md` without its `Task #<id> —`, or null. */
  title: string | null;
  /** `progress.md`'s `Mode:` line (`all-at-once`, `step-by-step`), or null before the gate. */
  mode: string | null;
  /** `progress.md`'s `Auto-commit:` line, or null before the gate. */
  autoCommit: boolean | null;
  /**
   * `progress.md`'s `PRD:` line: a path or `none`. Without that line (an archived task keeps no
   * `progress.md`), the plan's `> PRD:` line; null when neither has one.
   */
  prd: string | null;
  /** `progress.md` records `awaiting design definition`: the task is parked for its design. */
  isAwaitingDesign: boolean;
  /** `progress.md`'s blockers; null when absent or "None". */
  blockers: string | null;
  /** The first unchecked item of `plan/tasks.md`: its code (`T4`) and what it says. */
  current: { code: string; text: string } | null;
  /** The unchecked item after `current`, read the same way; null when `current` is the last one open. */
  upcoming: { code: string; text: string } | null;
  /** Checked and total item lines of `plan/tasks.md`; both 0 before a plan exists. */
  done: number;
  total: number;
  /** 1-based index of the first group with an unchecked item, and how many groups the plan has. */
  group: number;
  groups: number;
  /** Whether the group in hand has an item done already: false right after a checkpoint. */
  isGroupStarted: boolean;
  /** The entries of `discoveries.md` with no `**Resolution**` yet, in the order raised. */
  discoveries: OpenDiscovery[];
  /**
   * What `plan/tasks.md` tells the person before code, the decisions of a PRD taken down without
   * a grill before its calls; null without a plan, or with a plan that has none of its sections
   * and no such decision.
   */
  digest: PlanDigest | null;
  /**
   * The merge gate's file of the review's notes and findings (`review-notes.md`, written by
   * `lemony review-notes`); null with no such file, an archived task, or a file of another shape.
   */
  reviewNotes: ReviewNotes | null;
};

/**
 * One call the agent made for the person, in the plan or in a PRD taken down without a grill:
 * its bold lead, the option it took ('' when the text says none), and the text after
 * `Discarded:` and after `Picking the other:` (null without it). All of it is markdown as the
 * file writes it.
 */
export type PlanCall = {
  lead: string;
  taken: string;
  discarded: string | null;
  other: string | null;
};

/** What the merge gate's `review-notes.md` holds: the review's notes that do not block, and its findings outside the change. */
export type ReviewNotes = {
  notes: { letter: string; title: string }[];
  /** `issue`: the issue a finding was taken to, or null. */
  findings: { letter: string; title: string; issue: number | null }[];
};

/**
 * The steps to try the change, read from the `How to try it` section of the merge gate's block
 * in the PR's description: each step with its number, null for one written without a number,
 * and its text in markdown, with the lines and the blocks written under it; the line of the
 * checks that ran, after a blank line, or null; and whether something was left out to bound
 * what is drawn, the rest being in the PR.
 */
export type TrySteps = {
  steps: { number: string | null; text: string }[];
  checks: string | null;
  isCut: boolean;
};

/**
 * What a plan says it builds and the calls it made, as the Plan tab shows them: the text under
 * `## What this delivers` (its markdown as written, null when empty), the `## Before code` and
 * `### User-visible` calls in file order, and how many `### Internal` calls it holds. When the
 * task's PRD was taken down without a grill, its decisions come first in `calls`, numbered with
 * the plan's calls as the gate numbers them.
 */
export type PlanDigest = {
  delivers: string | null;
  calls: PlanCall[];
  internal: number;
};

/** What went wrong reading GitHub, said so the person can act on it. */
export type GitHubError = {
  kind: 'missing-gh' | 'auth' | 'not-found' | 'offline' | 'other';
  text: string;
};

/** A check of a PR that failed or was cancelled. */
export type FailedCheck = {
  name: string;
  /** Its page, as `gh` gives it; null when it gives none, or one that is not an https URL. */
  link: string | null;
};

/** The review conversations of a PR, as GitHub's GraphQL `reviewThreads` and `reviewDecision` give them. */
export type ReviewConversations = {
  /** The conversations not resolved, outdated ones included: GitHub counts them as unresolved too. */
  open: number;
  /** The PR has more than the newest hundred conversations, which alone are read: `open` is then a floor. */
  isMore: boolean;
  /** The review decision is that changes were requested. */
  changesRequested: boolean;
};

/** The task's pull request, found by its branch. */
export type GitHubPr = {
  number: number;
  state: 'open' | 'merged' | 'closed';
  isDraft: boolean;
  /**
   * Its checks: how many, how many have ended, those that failed, and the links of those still
   * pending (a run with a job pending is still going: GitHub does not re-run it).
   */
  checks: {
    total: number;
    done: number;
    failed: FailedCheck[];
    pending: string[];
  };
  /**
   * Its review conversations: read for the task's own PR while it is open; null when not read
   * (the closeout's PR, a merged or closed one) or when GitHub's answer could not be read.
   */
  conversations: ReviewConversations | null;
  /** The steps to try the change its description holds; null when it holds none, or was not read. */
  trySteps: TrySteps | null;
};

/**
 * The person pressed Re-run on a PR's failed checks: being sent, asked of GitHub, or refused by
 * it. GitHub can go on reporting the old failure for a moment after it was asked: `links` are the
 * failed checks' links at the press, and the same links again are that old failure.
 */
export type Rerun = {
  /** The PR it is about: it is never shown on another. */
  pr: number;
  state: 'sending' | 'asked' | 'refused';
  links: (string | null)[];
  /**
   * By the mod's clock, in milliseconds: when it started being sent, while `sending`; when GitHub
   * answered, once asked or refused.
   */
  at: number;
  /** Why GitHub did not re-run it; null unless refused. */
  error: GitHubError | null;
};

/** One good reading of GitHub for the task in hand. */
export type GitHubReading = {
  issue: {
    state: 'open' | 'closed';
    status: string | null;
    assignees: string[];
    /** The issue carries `harness:needs-design`: the task touches UI and its design is not complete. */
    needsDesign: boolean;
  } | null;
  pr: GitHubPr | null;
  /** The closeout's own PR (`harness/closeout-<id>`), once the closeout opened it. */
  closeoutPr: GitHubPr | null;
  /** The login `gh` is signed in as. */
  me: string | null;
};

/** What the pane knows of GitHub: the last good reading, when it was taken, and the last failure. */
export type GitHubState = {
  /** The repository `task_storage` names; null when the project keeps its tasks elsewhere. */
  repo: string | null;
  /** The id of the task `reading` was taken for; null when there is no reading. */
  taskId: string | null;
  reading: GitHubReading | null;
  /** When `reading` was taken, in milliseconds since the epoch. */
  readAt: number | null;
  /** The failure of the latest attempt; null when it worked. */
  error: GitHubError | null;
};

/** The people a repository's issues can be assigned to, as GitHub listed them, and when. */
export type Assignees = {
  /** `owner/name`, as `task_storage` names it. */
  repo: string;
  /** Their logins, each once, in the order GitHub gave them. */
  logins: string[];
  /** When they were read, by the mod's clock, in milliseconds. */
  readAt: number;
};

/** What the main session asked in the chat at the end of its last turn. */
export type ChatAsk = {
  /** Each question, the sentence that ends in a question mark, in order; none when the turn only gave options. */
  questions: string[];
  /**
   * The numbered options the person answers with: a list under a question (`1. …`), or the
   * ones a closing paragraph names (`(1) …, (2) …`). Empty when the turn gave none.
   */
  options: {
    number: string;
    /** The option's whole text, without markdown's bold marks. */
    text: string;
    /**
     * The bold words the option opens with (`**Stop here** — …`), without the full stop or the
     * colon that closes them. Null when it opens with none.
     */
    name: string | null;
    /** What follows the name; the whole text when the option has no name. */
    detail: string;
  }[];
  /**
   * The number of the option that hands the task on to a teammate: the first whose text gives
   * the example of its own number followed by a GitHub user (`` `4 @ana` ``, with or without
   * the backticks). Null when no option does.
   */
  handsOn: string | null;
};

/**
 * A tool call that waits for the person's permission: Claude Code put it to them in its
 * permission dialog. Cleared when the call ends, or when the agent it is of ends its turn or
 * goes on to another call.
 */
export type PendingPermission = {
  /** The call's id, as `tool.check` carried it. */
  id: string;
  /** The tool as the model named it (`Bash`). */
  tool: string;
  /** What it would do, in one line: a command, a file's path; empty when the input says neither. */
  summary: string;
  /** The sub-agent whose call it is; null for the main session's. */
  agentId: string | null;
};

/** One question of a question dialog the session has open: its words and its options' labels. */
export type DialogQuestion = { question: string; options: string[] };

/** A discovery the task stopped on and the person has not answered yet. */
export type OpenDiscovery = {
  /** `D001`. */
  id: string;
  /** The taxonomy's tag (`T2`), or null when the header has none. */
  tag: string | null;
  /** What the tag means to the person; null with no tag. */
  kind: string | null;
  /** The date on the header, or null. */
  raised: string | null;
  /** The role its context names first, or null. */
  raisedBy: string | null;
  /** The question it asks, without the options when they were cut from it. */
  question: string | null;
  /** The options marked (a), (b)…, from the question or else from the proposal. */
  options: { letter: string; text: string }[];
  /** The proposal as written, when it marks no options with letters. */
  prose: string | null;
};

/** One sub-agent of the session, as the pane lists it. */
export type AgentRow = {
  /** The agent's id, as `$.agent.list()` and its turns' `agentId` name it. */
  id: string;
  /** The type it was spawned as: for lemony, the role (`planner`, `implementer`, `reviewer`). */
  type: string;
  /** The few words its spawn described the task with. */
  description: string;
  status:
    | 'pending'
    | 'running'
    | 'waiting'
    | 'idle'
    | 'completed'
    | 'failed'
    | 'killed';
  /** The model that answered its last counted turn; null until one ended. */
  model: string | null;
  /** Tokens of its ended turns, the four counts the API reports summed. */
  tokens: number;
  /** Of those, the ones read from the prompt cache: the context sent again, at a tenth of the price. */
  cachedTokens: number;
  /** How long its ended turns ran. */
  durationMs: number;
};

/** A task folder the closeout has not archived, as the Project tab lists it. */
export type ProjectTask = {
  id: string;
  /** Its name, from the same places as the Task tab's title; null when none names it. */
  title: string | null;
  /**
   * Where its files say it stands, by the flow's stage id, or `Done` once history.md records
   * it. Past the build the files say nothing of the PR: GitHub is read only for the task in hand.
   */
  stage:
    | 'Define'
    | 'Design'
    | 'Plan'
    | 'Gate'
    | 'Build'
    | 'Review'
    | 'Merge'
    | 'Close'
    | 'Done';
  /** Checked and total items of its plan; both 0 before a plan exists. */
  done: number;
  total: number;
};

/** A grill paused with its Resume prompt written, which no grill of this session is writing. */
export type PausedGrill = {
  /** The PRD, from the project root. */
  prd: string;
  /** The PRD's heading, else its file name without the date. */
  title: string;
  /** What its Resume prompt says to send; null when the section holds nothing to send. */
  prompt: string | null;
};

/** What is open in the project: what the Project tab lists. */
export type ProjectView = { tasks: ProjectTask[]; grills: PausedGrill[] };

/** A lemony task as GitHub lists it: an open issue that carries a status label of a task not done. */
export type HubTask = {
  id: string;
  /** The issue's title, on one line; empty when it has none. */
  title: string;
  /** Its `harness:status:<status>` label, without the prefix. */
  status: string;
  /** The logins it is assigned to. */
  assignees: string[];
  /** It carries `harness:paused`: no session has it open. */
  isPaused: boolean;
  /** Who it waits for, by its `harness:waits:*` label; null when it carries none. */
  waits: 'owner' | 'designer' | null;
  /** It carries `harness:needs-design`. */
  needsDesign: boolean;
};

/** A part of a cut feature, as its row of the plan and its own issue give it. */
export type FeaturePart = {
  /** Its number in the plan. */
  number: number;
  /** Its issue; null while its row names none. */
  issue: string | null;
  /**
   * Where it stands: with no issue yet, opened, merged, dropped, or closed with neither said.
   * A row is written when the issue is opened and at the part's closeout, so an opened part is
   * read on its issue: merged once a pull request that merged, or the commit of its merge,
   * closed it; closed when something else did.
   */
  state: 'no-issue' | 'open' | 'merged' | 'dropped' | 'closed';
  /** The issue its row says it was started on top of; null when none. */
  stackedOn: string | null;
  /** The parts its issue says it depends on, by their issues; none until the issue is read. */
  depends: { issue: string; isStacked: boolean }[];
};

/** What GitHub says of one part's issue. */
export type PartIssue = {
  isOpen: boolean;
  /** Closed by a pull request that merged, or by a commit: the part is merged, whatever its row says. */
  isMerged: boolean;
  /** The task it is, while it is open and carries the status of a task not done; null otherwise. */
  task: HubTask | null;
  depends: FeaturePart['depends'];
};

/** A feature cut into parts: its open partition plan, which is no task itself. */
export type HubFeature = {
  id: string;
  /** The feature's name, on one line; empty when the issue has no title. */
  title: string;
  parts: FeaturePart[];
};

/** A part another part depends on that has not merged: what it is waited for, or stacked on. */
export type PartWait = {
  /** Its number in the plan. */
  part: number;
  issue: string;
  /** The part was started on top of it, so it waits for nothing to go on. */
  isStacked: boolean;
};

/** The repository's open lemony tasks, as the Project tab last read them from GitHub. */
export type HubTasks = {
  /** `task_storage`'s repository; null when the project keeps its tasks elsewhere. */
  repo: string | null;
  /** Null until a reading answers. */
  tasks: HubTask[] | null;
  /** GitHub has more open tasks than one reading lists. */
  isMore: boolean;
  /** The cut features with their plan open, as the same reading found them. */
  features: HubFeature[];
  /** The login `gh` is signed in as; null until read. */
  me: string | null;
  readAt: number | null;
  error: GitHubError | null;
};

/** One row of the Project tab's list: a task GitHub lists, a task folder of this checkout, or both. */
export type ProjectRow = {
  id: string;
  title: string | null;
  /** Where it stands; null for a task not started. */
  stage: ProjectTask['stage'] | null;
  done: number;
  total: number;
  /** Null when GitHub does not list it: nothing is known of who has it. */
  assignees: string[] | null;
  isMine: boolean;
  /** Who it waits for: the person, its owner when that is someone else, or a designer. */
  waits: 'you' | 'owner' | 'designer' | null;
  isPaused: boolean;
  isInHand: boolean;
  /** The cut feature it is a part of, and the parts it depends on that have not merged; null for a task of its own. */
  part: {
    feature: string;
    featureTitle: string;
    number: number;
    waits: PartWait[];
  } | null;
};

/** What a cut feature's row says of its parts: how many, and how many are not listed under it. */
export type FeatureHead = {
  id: string;
  title: string;
  parts: number;
  merged: number;
  dropped: number;
  /** Parts whose row names no issue yet. */
  noIssue: number;
  /** Parts whose issue was closed by no merged pull request, while the plan does not give them as dropped. */
  closed: number;
};

/** One entry of the Project tab's list: a task of its own, or a cut feature with its parts the list keeps. */
export type ProjectEntry =
  | { kind: 'task'; row: ProjectRow }
  | { kind: 'feature'; head: FeatureHead; rows: ProjectRow[] };

/** Where the task in hand stood at the panel's last look: an advance past it is announced. */
export type ProgressSeen = {
  id: string;
  stage: ProjectTask['stage'];
  done: number;
  /** The first open item of the plan then, by its code; null when it has none, or no item is open. */
  item: string | null;
  /**
   * GitHub had been read for this task by then. The look that first has it announces nothing:
   * what the reading adds to the files (an open PR, a merged one) happened before it.
   */
  isHubRead: boolean;
};

/**
 * An advance of the task in hand, announced above its path for a short while: a stage left
 * behind, or items of the plan done.
 */
export type Arrival = {
  id: string;
  /** When it was seen, by the session's clock. */
  at: number;
  /** The stage left behind; null when the advance is inside the build. */
  passed: ProjectTask['stage'] | null;
  /** The task is past its last stage. */
  isTaskDone: boolean;
  /**
   * The one item done, by its code; null when several were, or none, and when the one done
   * has no code or was not the item in hand: those are counted.
   */
  item: string | null;
  /** How many items were done, and how many the plan still has open. */
  count: number;
  left: number;
};

/** What the Project tab's list is narrowed to. */
export type ProjectFilter = 'active' | 'pending' | 'mine' | 'waiting' | 'all';

/** When the band above the prompt shows the task: always, only when it needs the person, never. */
export type BandSetting = 'always' | 'needs-you' | 'never';

/** The language of the pane's own words; Settings sets it. */
export type Language = 'en' | 'es';

/**
 * The page of the open question's options (#806): opened in the browser by the panel, not opened
 * (no browser command worked), or left for the person's button (Settings turned the opening off).
 */
export type OptionsPage = { state: 'opened' | 'failed' | 'off' };

/**
 * The cost the main session sees in a correction the person just made (#810), from its call of
 * the panel's own tool: shown above the prompt and on the Task tab until the person closes it.
 */
export type Notice = {
  /** What gets worse, in the session's words: one line, bounded. */
  cost: string;
  /**
   * Whether the person is talking it over with the agent: not asked, the words put in the
   * prompt box for them to send, or sent while a turn ran and waiting behind it.
   */
  talk: 'none' | 'in-prompt' | 'queued';
};

/** The view the one lemony pane shows. */
export type PanelTab = 'task' | 'plan' | 'project' | 'settings' | 'help';

/** One slash command of the project, as its command file describes it. */
export type LemonyCommand = { name: string; description: string };

/**
 * A grill the session opened with `/define`, before its task exists: no issue, branch or task
 * folder until the grill closes.
 */
export type GrillState = {
  /** What followed `/define`; empty when nothing did. */
  topic: string;
  /** When it was sent, in milliseconds: a PRD written since is this grill's. */
  startedAt: number;
  /** The branch it was sent on: a task branch other than this one means its task is open. */
  branch: string;
  /** The PRD it writes, from the project root, once one exists. */
  prd: string | null;
  /**
   * The PRD's state: open, or closed. `paused` (open, its Resume prompt written) is read but not
   * drawn for the session's own grill: a grill writes that prompt while it runs too.
   */
  prdState: 'in_progress' | 'paused' | 'completed' | null;
};

declare module 'claude-code' {
  interface PluginState {
    'lemony-panel': {
      task: Shaped<TaskView | null>;
      tab: Shaped<PanelTab>;
      /** The Plan tab's calls shown open, by their number, for the task and the list of calls they were opened on; reset when either changes. */
      planOpen: Shaped<{ task: string; calls: string; open: number[] } | null>;
      agents: Shaped<AgentRow[]>;
      commands: Shaped<LemonyCommand[]>;
      /** Whether the main session has a turn running: while it has none, the move is the person's. */
      busy: boolean;
      /** The questions of the question dialog open now; null while none is. */
      asking: Shaped<DialogQuestion[] | null>;
      /** The page of the open question's options, while the question that names it is open; null otherwise. */
      optionsPage: Shaped<OptionsPage | null>;
      /** Whether the panel opens a question's options in the browser by itself; Settings sets it, and it is kept for the next session. */
      opensOptions: boolean;
      /** A tool call waiting in Claude Code's permission dialog; null while none is. */
      permission: Shaped<PendingPermission | null>;
      /** Until when, by the session's clock, the box holds "Waits for you" back after a turn's end; 0 while it holds nothing. */
      settlingUntil: number;
      /** Until when, by the session's clock, each sub-agent out of a turn is taken to be at work on what it left running: set when its turn ends without a report handed back, taken down when one ends with it or when its time has passed. */
      heldUntil: Shaped<Record<string, number>>;
      /** The last good reading of GitHub, with the task it was taken for, its time and the last failure. */
      github: Shaped<GitHubState>;
      /** When the person asked for GitHub to be read now, by the session's clock; null once that reading has ended. */
      githubAsked: number | null;
      /** The re-run the person asked for a PR's failed checks; null when none, or once a reading of GitHub moved past it. */
      rerun: Shaped<Rerun | null>;
      /** The people the repository's issues can be assigned to, read when a chat option hands the task on; null until read. */
      assignees: Shaped<Assignees | null>;
      /** The main session's last turn's final text; null while a turn runs or after an abort. */
      lastAnswer: string | null;
      /** The task this session last had in hand, kept when the branch stops naming it. */
      sessionTask: string | null;
      /** When the band above the prompt shows the task; the Settings tab and its close mark set it, and it is kept for the next session. */
      band: BandSetting;
      /** The language of the pane's own words, the band's and the toasts'; Settings sets it, and it is kept for the next session. */
      language: Language;
      /** Whether this session's state holds the stored language, band and agent models; false again once the state starts over (`/clear`, a `/resume`). */
      recalled: boolean;
      /** The model the person chose for each lemony sub-agent; Settings sets it, and each role's is kept for the next session under a key of its own. A role left out is left to Claude Code. */
      models: Shaped<Partial<Record<string, string>>>;
      /** The main loop's model as `/model` shows it, by its id; null until it is first read in this state (a new session, `/clear`, a `/resume`). */
      sessionModel: string | null;
      /** A grill the session opened with `/define` whose task does not exist yet; null when none. */
      grill: Shaped<GrillState | null>;
      /** The task folders left open and the paused grills, read from the checkout. */
      project: Shaped<ProjectView>;
      /** The repository's open lemony tasks, read from GitHub while the pane is open on the Project tab. */
      hubTasks: Shaped<HubTasks>;
      /** The filter the Project tab's list is narrowed to, for this session. */
      projectFilter: ProjectFilter;
      /** What the person typed in the Project tab's search field; empty when nothing. */
      projectQuery: string;
      /** Where the task in hand stood at the last look; null with no task, or before the first look. */
      seen: Shaped<ProgressSeen | null>;
      /** The advance being announced; null when none is, or once its time has passed. */
      arrival: Shaped<Arrival | null>;
      /** Which drawing of the announcement's mark is shown: it moves on while an advance is announced. */
      arrivalFrame: number;
      /** The cost the session sees in the person's last correction; null when none, once they closed it, or once its talk went to the agent. */
      notice: Shaped<Notice | null>;
    };
  }
}
