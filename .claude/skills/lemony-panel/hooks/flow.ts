// The task view's flow, worked out from what lemony writes and what the session is doing.
// Where a task is comes from which state files exist and the lines the catalog fixes in them;
// who holds the move comes from Claude Code: a turn or a sub-agent at work is the agent's,
// a session idle at its prompt leaves the move to the person. GitHub, read apart through
// `gh`, adds the PR and its checks: past the build the files say nothing of them.
import type {
  AgentRow,
  ChatAsk,
  DialogQuestion,
  FailedCheck,
  GitHubPr,
  GitHubState,
  GrillState,
  OpenDiscovery,
  PendingPermission,
  TaskView,
} from '../types';
import { chatAsk } from './chat';
import { drawable } from './project';
import type { Who } from './figures';
import type { Role, Words } from './words';

export type StageName =
  | 'Define'
  | 'Design'
  | 'Plan'
  | 'Gate'
  | 'Build'
  | 'Review'
  | 'Merge'
  | 'Close';
/** Where a task can stand: a stage, or past the last one. */
export type Position = StageName | 'Done';

/** The stages in the order a task walks them, with what follows the last. */
export const STAGE_ORDER: readonly Position[] = [
  'Define',
  'Design',
  'Plan',
  'Gate',
  'Build',
  'Review',
  'Merge',
  'Close',
  'Done',
];

export type FlowStage = {
  name: StageName;
  /** Who acts at the stage, as the row names it. */
  actor: string;
  state: 'done' | 'now' | 'later';
  note?: string;
  /**
   * The PR the note names, when it names one: on the line of the stage in hand the pane draws
   * that name as a link to it.
   */
  pr?: number;
  bar?: { done: number; total: number };
};

/** What is in hand now and what comes after it, as the block above the box says them. */
export type Steps = { now: string; after: string };

/** What a call would do, in one line: a shell command, else the file or path it names; empty otherwise. */
export const callSummary = (input: unknown): string => {
  if (typeof input !== 'object' || input === null) return '';
  const fields = input as Record<string, unknown>;
  const said = [fields.command, fields.file_path, fields.path, fields.url].find(
    (value) => typeof value === 'string',
  );
  return typeof said === 'string' ? said.replace(/\s+/g, ' ').trim() : '';
};

/**
 * The call a `tool.check` verdict may leave waiting in Claude Code's permission dialog: an ask a
 * person answers (`approver: 'person'`), on a real call. Null for any other verdict, a host's or
 * nobody's ask, a query, and the question dialog, which its own hook follows. The check does
 * not say that the dialog opens: in auto mode the classifier takes such a call. The dialog is
 * Claude Code's permission request (`requestedCall`).
 */
export const pendingPermission = (
  check: {
    tool: string;
    input: unknown;
    tool_use_id?: string;
    agentId?: string;
    approver?: string;
  },
  decision: string,
): PendingPermission | null =>
  decision !== 'ask' ||
  check.approver !== 'person' ||
  check.tool_use_id === undefined ||
  check.tool === 'AskUserQuestion'
    ? null
    : {
        id: check.tool_use_id,
        tool: check.tool,
        summary: callSummary(check.input),
        agentId: check.agentId ?? null,
      };

/**
 * The checked call a permission request is for. The request names the tool, its input and the
 * agent, not the call: among the calls of that tool and agent whose check asked the person, the
 * one with the request's input, and the oldest when none says the same. Null when the check of
 * none asked the person.
 */
export const requestedCall = (
  asked: readonly PendingPermission[],
  request: { tool_name: string; tool_input: unknown; agent_id?: string },
): PendingPermission | null => {
  const calls = asked.filter(
    (call) =>
      call.tool === request.tool_name &&
      call.agentId === (request.agent_id ?? null),
  );
  const summary = callSummary(request.tool_input);
  return calls.find((call) => call.summary === summary) ?? calls[0] ?? null;
};

/** Who owes the next move, as the box above the flow says it. */
export type Holder =
  | {
      kind: 'agent';
      name: string;
      who: Who | null;
      /**
       * It is out of a turn and held on background work of its own: the box says that it
       * waits for that work, which is true whether or not it has anything left to do after it.
       */
      isHeld: boolean;
    }
  /** The PR's checks are running: nobody's move until they end. `pr` is the PR the line names. */
  | {
      kind: 'machine';
      line: string;
      pr: number;
      bar: { done: number; total: number };
    }
  /**
   * A check of the PR failed: someone has to look. The box lists the failed checks, and offers
   * the re-run of their runs that have ended: `pending` holds the links of the checks still
   * going, and GitHub does not re-run a run in progress.
   */
  | {
      kind: 'broken';
      line: string;
      pr: number;
      failed: readonly FailedCheck[];
      pending: readonly string[];
    }
  | {
      kind: 'you';
      line: string;
      /** The PR the line names, null when it names none: the pane draws that name as a link. */
      pr: number | null;
      /** The questions of a question dialog open now: the person answers them there. */
      dialog: readonly DialogQuestion[] | null;
      /** A tool call waiting in the permission dialog: the person allows or refuses it there. */
      permission: PendingPermission | null;
      /** What the session asked in the chat at the end of its last turn. */
      chat: ChatAsk | null;
      /**
       * Whether `/resume` is the move: only in a session that has had no prompt yet, which
       * picks up a task an earlier session left. In a live session the person answers in the chat.
       */
      canResume: boolean;
      /** The first open discovery: what the person is asked to decide. */
      discovery: OpenDiscovery | null;
      /** The ids of the other open discoveries, which wait after it. */
      alsoWaiting: readonly string[];
    };

export type Flow = {
  title: string;
  /** The mode and the auto-commit answer: facts of the task, nothing the person presses. */
  facts: readonly string[];
  stages: readonly FlowStage[];
  /** Null once no stage holds the move: the task is done, or its grill closed. */
  steps: Steps | null;
  holder: Holder;
  /** What the person types to pick the task up again: `/resume #<id>`. */
  resume: string;
  /** Where GitHub and the files disagree, said as a warning; empty when they agree. */
  warnings: readonly string[];
};

/** What Claude Code says the session is doing, read at the moment the pane is drawn. */
export type Live = {
  isTurnRunning: boolean;
  agents: readonly AgentRow[];
  /** A question dialog open now: its turn is still running, and it waits for the person. */
  asking: readonly DialogQuestion[] | null;
  /** A tool call in the permission dialog now: its turn waits for the person too. */
  permission: PendingPermission | null;
  /** What GitHub said last of this task, none when the reading kept is another task's; null when the project keeps its tasks elsewhere. */
  github: GitHubState | null;
  /** The session has had no prompt yet. */
  isFreshSession: boolean;
  /** The final text of the main session's last turn, ended without an abort; null otherwise. */
  lastAnswer: string | null;
  /**
   * A turn ended less than `SETTLE_MS` ago. Until that has stood, the box does not say the move
   * is the person's: the turn a sub-agent's report starts often follows within milliseconds.
   */
  isSettling: boolean;
  /**
   * The sub-agents whose work may still go on out of a turn: the ones whose last turn ended
   * less than `HELD_MS` ago with no report handed back in it. Nobody else is taken to be held:
   * one the session knows nothing of (after a `/clear`) leaves the move to the person.
   */
  held: readonly string[];
};

/**
 * The tool a background sub-agent hands its report back with, as its calls name it. Measured
 * on Claude Code 2.1.333; the mod API's types name it only in passing. Under another name no
 * hand-back is seen, and a sub-agent that left something running keeps the box for `HELD_MS`.
 */
export const HANDBACK_TOOL = 'SubagentHandback';

/**
 * How long a sub-agent out of a turn is taken to be at work on what it left running, in
 * milliseconds. Whether it goes on afterwards cannot be read: one that waits for its tests is
 * started again when they end, one that left a server running never is. Past this, the move
 * is the person's again.
 */
export const HELD_MS = 180_000;

/**
 * `heldUntil` after a sub-agent's turn ended at `now`: its deadline, or none where it handed
 * its report back in that run.
 */
export const heldAfterTurn = (
  until: Readonly<Record<string, number>>,
  id: string,
  now: number,
  hasDelivered: boolean,
): Record<string, number> => {
  const { [id]: _, ...rest } = until;
  return hasDelivered ? rest : { ...rest, [id]: now + HELD_MS };
};

/** `heldUntil` without the deadlines that have passed; the same object when none has. */
export const heldLeft = (
  until: Readonly<Record<string, number>>,
  now: number,
): Readonly<Record<string, number>> => {
  const kept = Object.entries(until).filter(([, at]) => now < at);
  return kept.length === Object.keys(until).length
    ? until
    : Object.fromEntries(kept);
};

/** How long after a turn's end the box waits before it says the move is the person's, in milliseconds. */
export const SETTLE_MS = 300;

/** A deadline the box holds something back until, as it is kept: 0 once it has passed. */
export const holdLeft = (until: number, now: number): number =>
  now >= until ? 0 : until;

// lemony's sub-agents, by the type they are spawned as.
// Each role's figure carries the role's own name.
const ROLES: Readonly<Record<string, Role>> = {
  planner: 'planner',
  'ui-designer': 'designer',
  implementer: 'implementer',
  reviewer: 'reviewer',
  architect: 'architect',
  'spike-runner': 'spike',
};

/** A sub-agent's type named as its role, in the pane's language; any other type is the Orchestrator's helper. */
export const roleWords = (type: string, w: Words): string =>
  w.role[ROLES[type] ?? 'orchestrator'];

/** The agent that holds the move, named in the pane's language; any other type is the Orchestrator's helper. */
const agentHolder = (type: string | null, w: Words, isHeld = false): Holder => {
  const role = (type === null ? undefined : ROLES[type]) ?? 'orchestrator';
  return { kind: 'agent', name: w.role[role], who: role, isHeld };
};

const modeWords = (mode: string, w: Words): string =>
  /^step-by-step/i.test(mode)
    ? w.modeStepByStep
    : /^all-at-once/i.test(mode)
      ? w.modeAllAtOnce
      : mode;

const prdWords = (prd: string | null, w: Words): string =>
  prd === null || /^none\b/i.test(prd)
    ? w.noPrd
    : (prd.split('/').at(-1) ?? prd).replace(/\.md$/, '');

/** Out of a turn, and still taken to be at work on what it left running. */
const isHeld = (live: Live, agent: AgentRow): boolean =>
  agent.status === 'waiting' && live.held.includes(agent.id);

/**
 * A sub-agent of this type is at work, in a turn or held on work of its own: its stage is not
 * over. A held one counts as one in a turn does, for the stage as for the box.
 */
const isAtWork = (live: Live, type: string): boolean =>
  live.agents.some(
    (agent) =>
      agent.type === type &&
      (agent.status === 'running' || isHeld(live, agent)),
  );

/** The newest sub-agent in a turn. */
const runningAgent = (live: Live): AgentRow | undefined =>
  live.agents.filter((agent) => agent.status === 'running').at(-1);

/**
 * The newest sub-agent held on work of its own (a background command, a sub-agent it called).
 * It holds the move as one in a turn does, and is said to wait for that work, not to work.
 */
const heldAgent = (live: Live): AgentRow | undefined =>
  live.agents.filter((agent) => isHeld(live, agent)).at(-1);

/** An open PR one of whose checks failed. */
const hasFailedCheck = (pr: GitHubPr | null): boolean =>
  pr !== null && pr.state === 'open' && pr.checks.failed.length > 0;

/**
 * That a held sub-agent's work goes on is a guess. Where something waits for the person that
 * is no guess (a question the last turn asked in the chat, an open discovery, a failed check
 * of the open PR), the guess is dropped whole: the stage and the box are read with nobody held.
 */
const heldUnlessAsked = (live: Live, isAsked: boolean): Live =>
  live.held.length > 0 &&
  (isAsked || (live.lastAnswer !== null && chatAsk(live.lastAnswer) !== null))
    ? { ...live, held: [] }
    : live;

/** The task's issue carries `harness:needs-design`, as GitHub said last. */
const needsDesign = (live: Live): boolean =>
  live.github?.reading?.issue?.needsDesign === true;

/** The stage that holds the move, from which files exist, what they say, and the PR. */
const currentStage = (
  view: TaskView,
  pr: GitHubPr | null,
  live: Live,
): Position => {
  // The closeout writes the task's line into history.md: on its own branch it is still
  // landing that, anywhere else the task is done.
  if (view.isDone && view.branchKind !== 'closeout') return 'Done';
  if (
    view.branchKind === 'closeout' ||
    view.isArchived ||
    pr?.state === 'merged'
  )
    return 'Close';
  // With the PR open the review runs on it, and once the Reviewer is done the merge is next.
  if (pr?.state === 'open')
    return isAtWork(live, 'reviewer') ? 'Review' : 'Merge';
  if (!view.hasPlan) {
    // A Planner at work is writing the plan, whatever the design's file still says.
    if (isAtWork(live, 'planner')) return 'Plan';
    const isParked = view.isAwaitingDesign && !view.hasDesign;
    // A discovery open before the plan is the planning's own stop, and the Plan row says so:
    // the issue's label and the handoff's status may outlast the design, so neither is read
    // then, and only a design nobody has started keeps the move.
    if (view.discoveries.length > 0) return isParked ? 'Design' : 'Plan';
    // Before the plan the UI Designer runs only to critique the handoff, closed or not:
    // the design is not settled until its findings are.
    if (isAtWork(live, 'ui-designer')) return 'Design';
    // The design holds the move while it is being defined. The task's issue says so from the
    // moment the task is classed as touching UI until its design is complete; with GitHub
    // unread, the design's file does from the interview's first closed branch, and before
    // the file exists only a parked design is known.
    return needsDesign(live) || view.isDesignOpen || isParked
      ? 'Design'
      : 'Plan';
  }
  if (view.mode === null) return 'Gate';
  // The last item ticked, the Implementer still runs its final checks: the build is not over.
  if (
    view.total === 0 ||
    view.done < view.total ||
    isAtWork(live, 'implementer')
  )
    return 'Build';
  return 'Review';
};

const holderOf = (
  view: TaskView,
  now: Position,
  live: Live,
  pr: GitHubPr | null,
  w: Words,
): Holder => {
  const [first, ...rest] = view.discoveries;
  const chat = live.lastAnswer === null ? null : chatAsk(live.lastAnswer);
  const yours = (
    dialog: readonly DialogQuestion[] | null,
    permission: PendingPermission | null = null,
  ): Holder => ({
    kind: 'you',
    ...youLine(view, now, pr, w),
    dialog,
    permission,
    chat,
    canResume: live.isFreshSession,
    discovery: first ?? null,
    alsoWaiting: rest.map((one) => one.id),
  });
  // A question dialog or a permission dialog holds its turn open, and still the move is the person's.
  if (live.asking !== null) return yours(live.asking);
  if (live.permission !== null) return yours(null, live.permission);
  // The newest sub-agent in a turn: a lemony role names its figure, any other is the main
  // session's own helper.
  const running = runningAgent(live);
  if (running !== undefined) return agentHolder(running.type, w);
  if (live.isTurnRunning) return agentHolder(null, w);
  // A held sub-agent holds the move as one in a turn does, under its own words.
  const held = heldAgent(live);
  if (held !== undefined) return agentHolder(held.type, w, true);
  // A turn that just ended is often followed by the one a sub-agent's report starts.
  if (live.isSettling) return agentHolder(null, w);
  if (
    (now === 'Merge' || now === 'Close') &&
    pr !== null &&
    pr.state === 'open'
  ) {
    const { checks } = pr;
    if (checks.failed.length > 0) {
      return {
        kind: 'broken',
        line: w.checkFailed(pr.number, checks.failed.length),
        pr: pr.number,
        failed: checks.failed,
        pending: checks.pending,
      };
    }
    if (checks.done < checks.total) {
      return {
        kind: 'machine',
        line: w.ciLine(pr.number, checks.done, checks.total),
        pr: pr.number,
        bar: { done: checks.done, total: checks.total },
      };
    }
  }
  return yours(null);
};

/**
 * Step by step, a group is built and the next has no item done: the build stands at the
 * checkpoint between the two for as long as the move is the person's.
 */
const isAtCheckpoint = (view: TaskView): boolean =>
  view.mode !== null &&
  /^step-by-step/i.test(view.mode) &&
  !view.isGroupStarted &&
  view.group > 1;

/** What the stage that holds the move says while discoveries stop it. */
const stoppedBy = (view: TaskView, w: Words): string | null =>
  view.discoveries.length === 0
    ? null
    : w.stopped(view.discoveries.map((one) => one.id));

/** What the box says while the move is the person's, and the PR those words name, if any. */
const youLine = (
  view: TaskView,
  now: Position,
  pr: GitHubPr | null,
  w: Words,
): { line: string; pr: number | null } => {
  const plain = (line: string) => ({ line, pr: null });
  const naming = (named: GitHubPr, line: string) => ({
    line,
    pr: named.number,
  });
  if (now === 'Done') return plain(w.taskDone(view.id));
  if (now === 'Design') return plain(w.designWaits);
  if (now === 'Plan') return plain(w.planNotWritten);
  if (now === 'Gate') return plain(w.gateWaits);
  if (now === 'Close') {
    if (pr?.state === 'open') return naming(pr, w.closeoutPrReady(pr.number));
    return pr?.state === 'merged' &&
      view.branchKind !== 'closeout' &&
      !view.isArchived
      ? naming(pr, w.mergedCloseoutNext(pr.number))
      : plain(w.closeoutStopped);
  }
  if (now === 'Merge')
    return pr === null
      ? plain(w.mergeIsYours)
      : naming(pr, w.prReadyMergeIsYours(pr.number));
  if (now === 'Review') return plain(w.everyItemBuilt);
  if (isAtCheckpoint(view))
    return plain(w.checkpoint(view.group - 1, view.groups));
  return plain(
    view.current === null || view.current.code === ''
      ? w.buildStoppedBeforeNext
      : w.buildStoppedAt(view.current.code),
  );
};

/**
 * Where a task's files say it stands, with nothing of the session or GitHub: what the Project
 * tab says of a task other than the one in hand.
 */
export const stageOfFiles = (view: TaskView): Position =>
  currentStage(view, null, {
    isTurnRunning: false,
    agents: [],
    asking: null,
    permission: null,
    github: null,
    isFreshSession: false,
    lastAnswer: null,
    isSettling: false,
    held: [],
  });

/**
 * The stage in hand in a few words and what follows it. While the plan is built, the item in
 * hand and the one after it, or at a checkpoint that waits for the person, the checkpoint and
 * the item that follows it; anywhere else, what the stage does and the stage that follows,
 * with who acts in it. The last stage is followed by the task being done.
 */
const stepsOf = (
  stages: readonly FlowStage[],
  view: TaskView | null,
  holder: Holder,
  w: Words,
): Steps | null => {
  const at = stages.findIndex((stage) => stage.state === 'now');
  const now = stages[at];
  if (now === undefined) return null;
  const following = stages[at + 1];
  const nextStage =
    following === undefined
      ? w.thenDone
      : w.thenStage(
          w.stage[following.name],
          following.actor,
          following.name === 'Build' && view !== null && view.total > 0
            ? w.items(view.total)
            : null,
        );
  const item = (one: { code: string; text: string }): string =>
    one.code === '' ? one.text : `${one.code} — ${one.text}`;
  if (now.name !== 'Build' || view === null || view.current === null)
    return { now: w.doing[now.name], after: nextStage };
  // A dialog open in a turn is the person's move too, and the build is then past the checkpoint.
  if (
    isAtCheckpoint(view) &&
    holder.kind === 'you' &&
    holder.dialog === null &&
    holder.permission === null
  )
    return { now: w.checkpointNow(view.group - 1), after: item(view.current) };
  return {
    now: item(view.current),
    after: view.upcoming === null ? nextStage : item(view.upcoming),
  };
};

/** The flow block of a task whose `progress.md` exists. */
export const buildFlow = (view: TaskView, seen: Live, w: Words): Flow => {
  const reading = seen.github?.reading ?? null;
  const pr = reading?.pr ?? null;
  const live = heldUnlessAsked(
    seen,
    view.discoveries.length > 0 || hasFailedCheck(pr),
  );
  const now = currentStage(view, pr, live);
  // At the closeout the PR that matters is the closeout's own; before it is opened, the
  // task's PR once merged says the closeout is next (an open one is not the closeout's).
  const holder = holderOf(
    view,
    now,
    live,
    now === 'Close'
      ? (reading?.closeoutPr ?? (pr?.state === 'merged' ? pr : null))
      : pr,
    w,
  );
  const at = STAGE_ORDER.indexOf(now);
  const stateOf = (name: StageName): FlowStage['state'] => {
    const index = STAGE_ORDER.indexOf(name);
    return index < at ? 'done' : index === at ? 'now' : 'later';
  };
  // The stage that holds the move names whoever holds it; the others their usual actor.
  const actorOf = (name: StageName, usual: string): string =>
    stateOf(name) !== 'now'
      ? usual
      : holder.kind === 'you'
        ? w.you
        : holder.kind === 'agent'
          ? holder.name
          : holder.kind === 'machine'
            ? w.ci
            : usual;
  const items =
    view.groups > 0
      ? `${w.items(view.total)}, ${w.groups(view.groups)}`
      : w.items(view.total);
  const isBuilding = stateOf('Build') === 'now';
  const stopped = stoppedBy(view, w);
  const closeoutPr = reading?.closeoutPr ?? null;

  const stages: FlowStage[] = [
    {
      name: 'Define',
      actor: w.role.orchestrator,
      state: stateOf('Define'),
      note: prdWords(view.prd, w),
    },
    ...(view.hasDesign || view.isAwaitingDesign || needsDesign(live)
      ? [
          {
            name: 'Design' as const,
            actor: actorOf('Design', w.role.designer),
            state: stateOf('Design'),
          },
        ]
      : []),
    {
      name: 'Plan',
      actor: actorOf('Plan', w.role.planner),
      state: stateOf('Plan'),
      ...(view.hasPlan && { note: items }),
      ...(stateOf('Plan') === 'now' && stopped !== null && { note: stopped }),
    },
    {
      name: 'Gate',
      actor: w.you,
      state: stateOf('Gate'),
      ...(view.mode !== null && { note: modeWords(view.mode, w) }),
    },
    {
      name: 'Build',
      actor: actorOf('Build', w.role.implementer),
      state: stateOf('Build'),
      ...(isBuilding &&
        view.groups > 0 && { note: w.groupOf(view.group, view.groups) }),
      ...(isBuilding && stopped !== null && { note: stopped }),
      ...(!isBuilding &&
        stateOf('Build') === 'done' && { note: w.of(view.done, view.total) }),
      ...(isBuilding &&
        view.total > 0 && { bar: { done: view.done, total: view.total } }),
    },
    {
      name: 'Review',
      actor: actorOf('Review', w.role.reviewer),
      state: stateOf('Review'),
    },
    {
      name: 'Merge',
      actor: actorOf('Merge', w.you),
      state: stateOf('Merge'),
      note: prWords(live.github, pr, w),
      ...(pr !== null && { pr: pr.number }),
    },
    {
      name: 'Close',
      // The closeout is the Orchestrator's; the Architect only when one ran in it.
      actor: actorOf(
        'Close',
        live.agents.some((agent) => agent.type === 'architect')
          ? w.role.architect
          : w.role.orchestrator,
      ),
      state: stateOf('Close'),
      note: closeoutWords(closeoutPr, w),
      ...(closeoutPr !== null && { pr: closeoutPr.number }),
    },
  ];

  return {
    title: view.title ?? w.taskNumber(view.id),
    facts:
      view.mode === null
        ? view.isArchived || view.isDone
          ? []
          : [w.modeNotChosen]
        : [
            modeWords(view.mode, w),
            ...(view.autoCommit === null
              ? []
              : [w.autoCommit(view.autoCommit)]),
          ],
    stages,
    steps: stepsOf(stages, view, holder, w),
    holder,
    resume: `/resume #${view.id}`,
    warnings: disagreements(reading?.issue ?? null, now, w),
  };
};

/** What the Close row says of the closeout's PR, once it exists. */
const closeoutWords = (pr: GitHubPr | null, w: Words): string => {
  if (pr === null) return '';
  if (pr.state === 'merged') return w.closeoutPrMerged(pr.number);
  if (pr.state === 'closed') return w.closeoutPrClosed(pr.number);
  return `${w.closeoutPr(pr.number)} · ${checksWords(pr, w)}`;
};

const checksWords = (pr: GitHubPr, w: Words): string =>
  pr.checks.total === 0
    ? w.noChecks
    : w.checksOf(pr.checks.done, pr.checks.total);

/** What the Merge row says of the PR, from the last reading of GitHub. */
const prWords = (
  github: GitHubState | null,
  pr: GitHubPr | null,
  w: Words,
): string => {
  if (github === null || github.repo === null) return '';
  if (github.reading === null) return w.prNotRead;
  if (pr === null) return w.noPrYet;
  if (pr.state === 'merged') return w.prMerged(pr.number);
  if (pr.state === 'closed') return w.prClosed(pr.number);
  return `${w.pr(pr.number, pr.isDraft)} · ${checksWords(pr, w)}`;
};

/** A closed or done issue while the files say the task is not at its closeout. */
const disagreements = (
  issue: NonNullable<GitHubState['reading']>['issue'],
  now: Position,
  w: Words,
): string[] => {
  if (issue === null || now === 'Close' || now === 'Done') return [];
  if (issue.status === 'done' || issue.state === 'closed') {
    return [w.githubDisagrees(issue.status ?? 'closed', w.stage[now])];
  }
  return [];
};

/** Who the task is assigned to, as a fact of the task; null when GitHub is not read. */
export const assignedWords = (
  github: GitHubState | null,
  w: Words,
): string | null => {
  const issue = github?.reading?.issue;
  if (issue === null || issue === undefined) return null;
  const me = github?.reading?.me ?? null;
  if (issue.assignees.length === 0) return w.notAssigned;
  return w.assignedTo(
    issue.assignees.map((login) =>
      login === me ? w.assigneeYou : `@${login}`,
    ),
  );
};

/** Who holds the move, in the few words the band says it with. */
export const holderWords = (holder: Holder, w: Words): string =>
  holder.kind === 'agent'
    ? holder.isHeld
      ? w.bandRoleHeld(holder.name)
      : w.bandRoleWorks(holder.name)
    : holder.kind === 'machine'
      ? w.bandWaitsForCi
      : holder.kind === 'broken'
        ? w.bandCheckFailed
        : holder.permission !== null
          ? w.bandWaitsForPermission
          : holder.dialog !== null
            ? w.bandWaitsForQuestion
            : holder.discovery !== null
              ? w.bandWaitsForDiscovery(holder.discovery.id)
              : holder.chat !== null
                ? w.bandWaitsForQuestion
                : w.bandWaitsForYou;

/** The most of a grill's title that is drawn, in characters, its ellipsis counted. */
export const GRILL_TITLE_MAX = 120;

/**
 * A grill's title, from what was typed behind `/define`: its first line that holds anything,
 * with each run of spaces as one. Past `GRILL_TITLE_MAX` characters it is cut after the last
 * word that ends in its second half, else where the room ends, and closed with an ellipsis.
 * Null when nothing was typed. A request of many paragraphs is sent behind the command too,
 * and the pane is for where the flow stands, not for the request the person has just written.
 */
export const grillTitle = (topic: string): string | null => {
  const line = topic
    .split(/[\n\r\u0085\u2028\u2029]/)
    // Made drawable before the spaces are counted: the pane draws a space for each
    // control character, and one left for later would stand beside the cut.
    .map((one) => drawable(one).replace(/\s+/g, ' ').trim())
    .find((one) => one !== '');
  if (line === undefined) return null;
  // Counted and cut by code point, not by half of one: a surrogate pair is never left open.
  const letters = [...line];
  if (letters.length <= GRILL_TITLE_MAX) return line;
  const room = GRILL_TITLE_MAX - 1;
  const head = letters.slice(0, room);
  const space = letters[room] === ' ' ? room : head.lastIndexOf(' ');
  return `${head.slice(0, space >= room / 2 ? space : room).join('')}…`;
};

/**
 * The flow of a grill the session opened with `/define`: Define holds the move, and the rest
 * waits for the task the grill opens when it closes. Who holds the move is read as for a task:
 * a question dialog, a sub-agent at work (a Spike Runner), the session's own turn, else the person.
 */
export const buildGrillFlow = (
  grill: GrillState,
  live: Live,
  w: Words,
): Flow => {
  // A grill writes its Resume prompt while it runs too: in this session it is open until closed.
  const line = grill.prdState === 'completed' ? w.grillClosed : w.grillWaits;
  const chat = live.lastAnswer === null ? null : chatAsk(live.lastAnswer);
  const yours = (
    dialog: readonly DialogQuestion[] | null,
    permission: PendingPermission | null = null,
  ): Holder => ({
    kind: 'you',
    line,
    pr: null,
    dialog,
    permission,
    chat,
    canResume: false,
    discovery: null,
    alsoWaiting: [],
  });
  const running = runningAgent(live);
  // Read as for a task: a held sub-agent where the chat asks nothing, and a turn's end that
  // stands a moment before it is the person's.
  const held = heldAgent(heldUnlessAsked(live, false));
  const holder: Holder =
    live.asking !== null
      ? yours(live.asking)
      : live.permission !== null
        ? yours(null, live.permission)
        : running !== undefined
          ? agentHolder(running.type, w)
          : live.isTurnRunning
            ? agentHolder(null, w)
            : held !== undefined
              ? agentHolder(held.type, w, true)
              : live.isSettling
                ? agentHolder(null, w)
                : yours(null);
  // A closed grill that opened no task has nothing left to wait for.
  const isOver = grill.prdState === 'completed' && holder.kind === 'you';
  const prd = grill.prd === null ? null : prdWords(grill.prd, w);
  const later = (name: StageName, actor: string): FlowStage => ({
    name,
    actor,
    state: 'later',
  });

  const stages: FlowStage[] = [
    {
      name: 'Define',
      actor:
        holder.kind === 'you'
          ? w.you
          : holder.kind === 'agent'
            ? holder.name
            : w.role.orchestrator,
      state: isOver ? 'done' : 'now',
      // A paused grill has its PRD written: only an open one can have none yet.
      note: prd ?? w.grillOpen,
    },
    later('Plan', w.role.planner),
    later('Gate', w.you),
    later('Build', w.role.implementer),
    later('Review', w.role.reviewer),
    later('Merge', w.you),
    later('Close', w.role.orchestrator),
  ];

  return {
    title: grillTitle(grill.topic) ?? w.newTask,
    facts: [],
    stages,
    steps: stepsOf(stages, null, holder, w),
    holder,
    resume: '',
    warnings: [],
  };
};
