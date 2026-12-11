// The session's sub-agents, live: who runs, who ended, and what each one's
// ended turns cost in tokens and time. No file is read: the engine's own
// list and turn events are the source.
import { atom, read, update } from 'claude-code';
import type { ElementTable, EngineInterface, TurnUsage } from 'claude-code';

import type { AgentRow } from '../types';
import type { Words } from './words';

const agents = atom({ plugin: 'lemony-panel', key: 'agents' } as const, [], {
  shape: 'agents-2',
});

const KEPT = 12;

type Listed = Pick<AgentRow, 'id' | 'type' | 'description' | 'status'>;

/** The rows after a look at the engine's list: new agents join, known ones take its status. */
export const mergeAgents = (
  rows: readonly AgentRow[],
  list: readonly Listed[],
): AgentRow[] => {
  const known = new Map(rows.map((row) => [row.id, row]));
  for (const { id, type, description, status } of list) {
    const row = known.get(id);
    known.set(id, {
      id,
      type,
      description,
      status,
      model: row?.model ?? null,
      tokens: row?.tokens ?? 0,
      cachedTokens: row?.cachedTokens ?? 0,
      durationMs: row?.durationMs ?? 0,
    });
  }
  return [...known.values()].slice(-KEPT);
};

/** The rows after one of an agent's turns ended: its tokens and time are added. */
export const addTurn = (
  rows: readonly AgentRow[],
  id: string,
  durationMs: number,
  usage: TurnUsage | undefined,
): AgentRow[] => {
  const spent =
    usage === undefined
      ? 0
      : usage.input_tokens +
        usage.output_tokens +
        usage.cache_read_input_tokens +
        usage.cache_creation_input_tokens;
  const row = rows.find((one) => one.id === id) ?? {
    id,
    type: 'agent',
    description: '',
    status: 'running' as const,
    model: null,
    tokens: 0,
    cachedTokens: 0,
    durationMs: 0,
  };
  const counted = {
    ...row,
    model: usage?.model ?? row.model,
    tokens: row.tokens + spent,
    cachedTokens: row.cachedTokens + (usage?.cache_read_input_tokens ?? 0),
    durationMs: row.durationMs + durationMs,
  };
  return rows.some((one) => one.id === id)
    ? rows.map((one) => (one.id === id ? counted : one))
    : [...rows, counted].slice(-KEPT);
};

/** A token count as people read it: `950`, `870k`, `3.0M`. */
export const formatTokens = (tokens: number): string =>
  tokens < 1000
    ? `${tokens}`
    : tokens < 999_500
      ? `${Math.round(tokens / 1000)}k`
      : `${(tokens / 1_000_000).toFixed(1)}M`;

/**
 * An agent's tokens, the new ones first: most of a long agent's count is its own context sent
 * again and read from the prompt cache, at about a tenth of the price, so a total misleads.
 */
export const tokenWords = (
  tokens: number,
  cachedTokens: number,
  w: Words,
): string =>
  cachedTokens === 0
    ? w.tokens(formatTokens(tokens))
    : w.tokensSplit(
        formatTokens(tokens - cachedTokens),
        formatTokens(cachedTokens),
      );

export const formatDuration = (ms: number): string => {
  const seconds = Math.round(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

/** The rows, read while a pane draws: the read subscribes the drawing to them. */
export async function readAgents(
  $: Parameters<typeof read>[0],
): Promise<AgentRow[]> {
  return read($, agents);
}

/** Reads the engine's list into the rows; a list equal to the rows writes nothing. */
export async function refreshAgents($: EngineInterface): Promise<void> {
  const list = await $.agent.list();
  await update($, agents, (rows) => {
    const merged = mergeAgents(rows, list);
    return JSON.stringify(merged) === JSON.stringify(rows) ? rows : merged;
  });
}

/** Counts one ended turn of a sub-agent, then takes its new status from the list. */
export async function countTurn(
  $: EngineInterface,
  id: string,
  durationMs: number,
  usage: TurnUsage | undefined,
): Promise<void> {
  await update($, agents, (rows) => addTurn(rows, id, durationMs, usage));
  await refreshAgents($);
}

const isAtWork = (row: AgentRow): boolean =>
  row.status === 'running' || row.status === 'pending';

const MARKS: Record<AgentRow['status'], { mark: string; color: string }> = {
  pending: { mark: '▸', color: 'claude' },
  running: { mark: '▸', color: 'claude' },
  waiting: { mark: '‖', color: 'warning' },
  idle: { mark: '‖', color: 'warning' },
  completed: { mark: '✓', color: 'success' },
  failed: { mark: '✗', color: 'error' },
  killed: { mark: '✗', color: 'error' },
};

/** The "Agents" block of the Progress tab: a bar for each agent at work, a line for the rest. */
export function agentRows(
  ui: ElementTable,
  rows: readonly AgentRow[],
  w: Words,
): JSX.Element {
  const { Box, Text, Progress } = ui;

  return (
    <Box flexDirection="column">
      <Text bold>{w.agents}</Text>
      {rows.length === 0 && <Text dimColor>{w.noSubAgent}</Text>}
      {rows.map((row) => {
        const { mark, color } = MARKS[row.status];
        const word = w.agentStatus[row.status];
        const spent = [
          row.model,
          row.tokens > 0 ? tokenWords(row.tokens, row.cachedTokens, w) : null,
          row.durationMs > 0 ? formatDuration(row.durationMs) : null,
        ].filter((part) => part !== null);

        return (
          <Box flexDirection="column">
            {isAtWork(row) ? (
              <Progress label={`${row.type} ${word}`} color={color} />
            ) : (
              <Text>
                <Text color={color}>{mark}</Text> <Text bold>{row.type}</Text>{' '}
                <Text dimColor>{word}</Text>
              </Text>
            )}
            {row.description !== '' && (
              <Text dimColor wrap="truncate-end">
                {'  '}
                {row.description}
              </Text>
            )}
            {spent.length > 0 && (
              <Text dimColor>
                {'  '}
                {spent.join(' · ')}
              </Text>
            )}
          </Box>
        );
      })}
    </Box>
  );
}
