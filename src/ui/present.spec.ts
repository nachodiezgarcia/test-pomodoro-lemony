import { describe, expect, it } from 'vitest';
import type { Snapshot } from '../core/pomodoro';
import { present } from './present';

const MIN = 60_000;

function snap(over: Partial<Snapshot> = {}): Snapshot {
  return {
    segment: 'work',
    status: 'stopped',
    durationMs: 25 * MIN,
    remainingMs: 25 * MIN,
    endsAt: null,
    completedPomodoros: 0,
    cyclePosition: 0,
    presetId: 'classic',
    ...over,
  };
}

describe('present — label and time', () => {
  it.each([
    ['work', 'Trabajo'],
    ['break', 'Descanso'],
    ['longBreak', 'Descanso largo'],
  ] as const)('names the %s segment «%s»', (segment, label) => {
    expect(present(snap({ segment })).segmentLabel).toBe(label);
  });

  it('shows the «En pausa» suffix only while paused', () => {
    expect(present(snap({ status: 'paused' })).paused).toBe(true);
    expect(present(snap({ status: 'running' })).paused).toBe(false);
    expect(present(snap({ status: 'stopped' })).paused).toBe(false);
  });

  it('formats the remaining time as mm:ss', () => {
    expect(present(snap({ remainingMs: 24 * MIN + 13_000 })).time).toBe('24:13');
  });
});

describe('present — buttons (PD2)', () => {
  it.each([
    ['stopped', { start: true, pause: false, reset: true, startVariant: 'primary' }],
    ['running', { start: false, pause: true, reset: true, startVariant: 'disabled' }],
    ['paused', { start: true, pause: false, reset: true, startVariant: 'resume' }],
  ] as const)('while %s', (status, expected) => {
    const v = present(snap({ status }));
    expect({
      start: v.startEnabled,
      pause: v.pauseEnabled,
      reset: v.resetEnabled,
      startVariant: v.startVariant,
    }).toEqual(expected);
  });
});

describe('present — counter (PD3)', () => {
  it.each([
    [0, '0 pomodoros'],
    [1, '1 pomodoro'],
    [6, '6 pomodoros'],
  ])('shows %i as «%s»', (completedPomodoros, text) => {
    expect(present(snap({ completedPomodoros })).counterText).toBe(text);
  });

  it('gives the counter an unambiguous accessible text', () => {
    const v = present(snap({ completedPomodoros: 6, cyclePosition: 2 }));
    expect(v.counterLabel).toBe('Llevas 2 de 4 para el descanso largo · 6 pomodoros');
    expect(present(snap({ completedPomodoros: 1, cyclePosition: 1 })).counterLabel).toBe(
      'Llevas 1 de 4 para el descanso largo · 1 pomodoro',
    );
  });

  it('fills as many of the 4 marks as the cycle position', () => {
    expect(present(snap({ cyclePosition: 0 })).marks).toEqual([false, false, false, false]);
    expect(present(snap({ cyclePosition: 3 })).marks).toEqual([true, true, true, false]);
    expect(present(snap({ cyclePosition: 4 })).marks).toEqual([true, true, true, true]);
  });
});

describe('present — tab title (PD4) and theme', () => {
  it('shows «mm:ss · <Tramo>» while running', () => {
    expect(
      present(snap({ status: 'running', segment: 'work', remainingMs: 24 * MIN + 13_000 }))
        .documentTitle,
    ).toBe('24:13 · Trabajo');
    expect(
      present(snap({ status: 'running', segment: 'longBreak', remainingMs: 15 * MIN })).documentTitle,
    ).toBe('15:00 · Descanso largo');
  });

  it.each(['stopped', 'paused'] as const)('shows «Pomodoro» while %s', (status) => {
    expect(present(snap({ status })).documentTitle).toBe('Pomodoro');
  });

  it('uses the work surface for Trabajo and the break surface for both breaks', () => {
    expect(present(snap({ segment: 'work' })).surface).toBe('work');
    expect(present(snap({ segment: 'break' })).surface).toBe('break');
    expect(present(snap({ segment: 'longBreak', status: 'paused' })).surface).toBe('break');
  });
});
