// The model each lemony sub-agent runs on, as the person chose it in Settings. The choices are
// the person's: kept in the panel's store, which is a file of theirs, the same in every project.
// The panel writes the chosen model into each dispatch of that agent; with no choice (the
// "Session" column) a dispatch is left as it is, and Claude Code picks the agent's model as it
// always has.
import type { Role } from './words';

/** What the Settings table offers each agent, in the order of its columns. */
export const MODEL_CHOICES = [
  'session',
  'fable',
  'opus',
  'sonnet',
  'haiku',
] as const;

export type ModelChoice = (typeof MODEL_CHOICES)[number];

/** A model a dispatch can name: a family, which Claude Code resolves to a version. */
export type AgentModel = Exclude<ModelChoice, 'session'>;

/** The roles whose model is chosen: the Orchestrator is the session itself, set by `/model`. */
export type ModelRole = Exclude<Role, 'orchestrator'>;

export type ModelChoices = Partial<Record<ModelRole, AgentModel>>;

/** The rows of the Settings table, in the order the task flow meets them. */
export const MODEL_ROLES: readonly ModelRole[] = [
  'planner',
  'designer',
  'implementer',
  'reviewer',
  'architect',
  'spike',
];

/** A model's name as its column's heading says it. */
export const MODEL_LABEL: Readonly<Record<AgentModel, string>> = {
  fable: 'Fable',
  opus: 'Opus',
  sonnet: 'Sonnet',
  haiku: 'Haiku',
};

// The sub-agent type lemony installs for each role: the `name:` of `.claude/agents/<role>.md`.
const ROLE_BY_AGENT_TYPE: Readonly<Record<string, ModelRole>> = {
  planner: 'planner',
  'ui-designer': 'designer',
  implementer: 'implementer',
  reviewer: 'reviewer',
  architect: 'architect',
  'spike-runner': 'spike',
};

const isAgentModel = (value: unknown): value is AgentModel =>
  value === 'fable' ||
  value === 'opus' ||
  value === 'sonnet' ||
  value === 'haiku';

/**
 * The choices in what the store holds: a role or a model the table does not offer is left out,
 * so a value an earlier or later version stored never reaches a dispatch.
 */
export const readChoices = (stored: unknown): ModelChoices => {
  if (typeof stored !== 'object' || stored === null || Array.isArray(stored))
    return {};
  const entries = stored as Readonly<Record<string, unknown>>;
  const choices: ModelChoices = {};
  for (const role of MODEL_ROLES) {
    const value = Object.hasOwn(entries, role) ? entries[role] : undefined;
    if (isAgentModel(value)) choices[role] = value;
  }
  return choices;
};

/** The choices after the person picks one for a role: "Session" removes the role's choice. */
export const choose = (
  choices: ModelChoices,
  role: ModelRole,
  choice: ModelChoice,
): ModelChoices => {
  const rest = Object.fromEntries(
    Object.entries(choices).filter(([one]) => one !== role),
  ) as ModelChoices;
  return choice === 'session' ? rest : { ...rest, [role]: choice };
};

/** The column a role's ball sits in. */
export const choiceOf = (choices: ModelChoices, role: ModelRole): ModelChoice =>
  choices[role] ?? 'session';

/** The choice after `choice` in the order of the columns, back to Session after the last. */
export const nextChoice = (choice: ModelChoice): ModelChoice =>
  MODEL_CHOICES[(MODEL_CHOICES.indexOf(choice) + 1) % MODEL_CHOICES.length] ??
  'session';

/**
 * A model id as a person reads it: `claude-opus-5-5` is `Opus 5.5`. An id of another shape is
 * shown as it is.
 */
export const modelName = (id: string): string => {
  const parts = /^claude-([a-z]+)-(\d+)-(\d+)$/.exec(id);
  if (parts === null) return id;
  const [, family = '', major = '', minor = ''] = parts;
  return `${family.charAt(0).toUpperCase()}${family.slice(1)} ${major}.${minor}`;
};

/**
 * The model a dispatch of `agentType` is given, or undefined to leave the dispatch as it is:
 * an agent type lemony does not install, or a lemony agent with no choice.
 */
export const modelFor = (
  choices: ModelChoices,
  agentType: string | undefined,
): AgentModel | undefined => {
  if (agentType === undefined || !Object.hasOwn(ROLE_BY_AGENT_TYPE, agentType))
    return undefined;
  const role = ROLE_BY_AGENT_TYPE[agentType];
  return role === undefined ? undefined : choices[role];
};
