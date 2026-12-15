import { describe, expect, it } from 'vitest';
import type { Snapshot } from '../core/pomodoro';
import { actionMessage, minuteWarning, segmentStartMessage } from './announce';

const MIN = 60_000;

function snap(over: Partial<Snapshot> = {}): Snapshot {
  return {
    segment: 'work',
    status: 'running',
    durationMs: 25 * MIN,
    remainingMs: 25 * MIN,
    endsAt: null,
    completedPomodoros: 0,
    cyclePosition: 0,
    presetId: 'classic',
    ...over,
  };
}

describe('announcements — segment changes and actions', () => {
  it.each([
    ['work', 'Empieza Trabajo'],
    ['break', 'Empieza Descanso'],
    ['longBreak', 'Empieza Descanso largo'],
  ] as const)('announces the start of %s', (segment, text) => {
    expect(segmentStartMessage(segment)).toBe(text);
  });

  it('announces Empezar and Pausar', () => {
    expect(actionMessage('start', snap())).toBe('En marcha');
    expect(actionMessage('pause', snap({ status: 'paused' }))).toBe('En pausa');
  });

  it('announces Reiniciar with the real segment and duration', () => {
    expect(actionMessage('reset', snap({ status: 'stopped' }))).toBe('Reiniciado, Trabajo 25:00');
    expect(
      actionMessage(
        'reset',
        snap({ status: 'stopped', segment: 'break', durationMs: 10 * MIN, remainingMs: 10 * MIN }),
      ),
    ).toBe('Reiniciado, Descanso 10:00');
  });
});

describe('announcements — minutes left', () => {
  const at = (remainingMs: number, over: Partial<Snapshot> = {}) => snap({ remainingMs, ...over });

  it('says «Quedan 15 minutos» when the time reaches 15:00', () => {
    expect(minuteWarning(15 * MIN + 250, at(15 * MIN))).toBe('Quedan 15 minutos');
  });

  it('says «Queda 1 minuto» at 01:00', () => {
    expect(minuteWarning(MIN + 100, at(MIN - 150))).toBe('Queda 1 minuto');
  });

  it('stays quiet within a minute and above 15 minutes', () => {
    expect(minuteWarning(14 * MIN - 100, at(14 * MIN - 350))).toBeNull();
    expect(minuteWarning(16 * MIN + 100, at(16 * MIN - 100))).toBeNull();
  });

  it('stays quiet at 00:00 (the segment change speaks instead)', () => {
    expect(minuteWarning(250, at(0))).toBeNull();
  });

  it('never speaks in the first minute of a segment', () => {
    const tenMinuteBreak = { segment: 'break' as const, durationMs: 10 * MIN };
    const longBreak = { segment: 'longBreak' as const, durationMs: 15 * MIN };
    // a 15:00 long break crosses into «15 minutes» right at its start
    expect(minuteWarning(16 * MIN, at(15 * MIN - 250, longBreak))).toBeNull();
    expect(minuteWarning(9 * MIN + 200, at(9 * MIN, tenMinuteBreak))).toBe('Quedan 9 minutos');
  });

  it('only speaks while running', () => {
    expect(minuteWarning(5 * MIN + 100, at(5 * MIN, { status: 'paused' }))).toBeNull();
  });

  it('a jump over several minutes speaks once, with the current minutes', () => {
    expect(minuteWarning(12 * MIN, at(7 * MIN - 500))).toBe('Quedan 7 minutos');
  });
});
