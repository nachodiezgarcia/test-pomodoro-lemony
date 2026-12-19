import { describe, expect, it } from 'vitest';
import { Pomodoro } from './pomodoro';
import { PRESETS } from './presets';

const MIN = 60_000;

function fakeClock(start = 1_000_000) {
  let t = start;
  return {
    now: () => t,
    advance: (ms: number) => {
      t += ms;
    },
  };
}

describe('Pomodoro — first segment', () => {
  it('loads stopped on a 25:00 Trabajo', () => {
    const clock = fakeClock();
    const p = new Pomodoro(clock.now);
    const s = p.snapshot();
    expect(s.segment).toBe('work');
    expect(s.status).toBe('stopped');
    expect(s.remainingMs).toBe(25 * MIN);
    expect(s.durationMs).toBe(25 * MIN);
  });

  it('does not count down while stopped', () => {
    const clock = fakeClock();
    const p = new Pomodoro(clock.now);
    clock.advance(10 * MIN);
    expect(p.snapshot().remainingMs).toBe(25 * MIN);
  });

  it('counts down from the end mark by real time once started', () => {
    const clock = fakeClock();
    const p = new Pomodoro(clock.now);
    p.start();
    expect(p.snapshot().status).toBe('running');
    clock.advance(47_250);
    expect(p.snapshot().remainingMs).toBe(25 * MIN - 47_250);
    expect(p.snapshot().endsAt).toBe(1_000_000 + 25 * MIN);
  });
});

describe('Pomodoro — pause, resume and reset', () => {
  it('pausing keeps the remaining time frozen', () => {
    const clock = fakeClock();
    const p = new Pomodoro(clock.now);
    p.start();
    clock.advance(3 * MIN);
    p.pause();
    clock.advance(10 * MIN);
    const s = p.snapshot();
    expect(s.status).toBe('paused');
    expect(s.remainingMs).toBe(22 * MIN);
    expect(s.endsAt).toBeNull();
  });

  it('Empezar from pause resumes with a new end mark', () => {
    const clock = fakeClock();
    const p = new Pomodoro(clock.now);
    p.start();
    clock.advance(3 * MIN);
    p.pause();
    clock.advance(10 * MIN);
    p.start();
    expect(p.snapshot().status).toBe('running');
    expect(p.snapshot().endsAt).toBe(clock.now() + 22 * MIN);
    clock.advance(MIN);
    expect(p.snapshot().remainingMs).toBe(21 * MIN);
  });

  it('pausing while stopped does nothing', () => {
    const clock = fakeClock();
    const p = new Pomodoro(clock.now);
    p.pause();
    expect(p.snapshot().status).toBe('stopped');
  });

  it.each(['running', 'paused'] as const)(
    'Reiniciar from %s leaves the current segment full and stopped (not paused)',
    (from) => {
      const clock = fakeClock();
      const p = new Pomodoro(clock.now);
      p.start();
      clock.advance(7 * MIN);
      if (from === 'paused') p.pause();
      p.reset();
      clock.advance(MIN);
      const s = p.snapshot();
      expect(s.status).toBe('stopped');
      expect(s.segment).toBe('work');
      expect(s.remainingMs).toBe(25 * MIN);
      expect(s.endsAt).toBeNull();
    },
  );
});

describe('Pomodoro — automatic transitions', () => {
  it('starts a 5:00 Descanso at the exact end of Trabajo and counts the pomodoro', () => {
    const clock = fakeClock();
    const p = new Pomodoro(clock.now);
    p.start();
    const workEnd = clock.now() + 25 * MIN;
    clock.advance(25 * MIN - 1);
    expect(p.tick()).toEqual([]);
    clock.advance(1 + 400); // tick arrives 400 ms late
    expect(p.tick()).toEqual(['break']);
    const s = p.snapshot();
    expect(s.segment).toBe('break');
    expect(s.status).toBe('running');
    expect(s.endsAt).toBe(workEnd + 5 * MIN);
    expect(s.remainingMs).toBe(5 * MIN - 400);
    expect(s.completedPomodoros).toBe(1);
    expect(s.cyclePosition).toBe(1);
  });

  it('does nothing on tick while stopped or paused', () => {
    const clock = fakeClock();
    const p = new Pomodoro(clock.now);
    clock.advance(30 * MIN);
    expect(p.tick()).toEqual([]);
    p.start();
    clock.advance(MIN);
    p.pause();
    clock.advance(60 * MIN);
    expect(p.tick()).toEqual([]);
    expect(p.snapshot().segment).toBe('work');
  });
});

describe('Pomodoro — long break cycle', () => {
  function runTo(p: Pomodoro, clock: ReturnType<typeof fakeClock>, segment: string, n = 1) {
    let seen = 0;
    for (let i = 0; i < 100; i++) {
      clock.advance(p.snapshot().remainingMs);
      if (p.tick().includes(segment as never) && ++seen === n) return;
    }
    throw new Error('never reached ' + segment);
  }

  it('after the 4th pomodoro starts a 15:00 Descanso largo with the marks full', () => {
    const clock = fakeClock();
    const p = new Pomodoro(clock.now);
    p.start();
    runTo(p, clock, 'longBreak');
    const s = p.snapshot();
    expect(s.segment).toBe('longBreak');
    expect(s.remainingMs).toBe(15 * MIN);
    expect(s.completedPomodoros).toBe(4);
    expect(s.cyclePosition).toBe(4);
  });

  it('empties the marks when the next Trabajo starts, while the total keeps adding', () => {
    const clock = fakeClock();
    const p = new Pomodoro(clock.now);
    p.start();
    runTo(p, clock, 'longBreak');
    clock.advance(15 * MIN);
    expect(p.tick()).toEqual(['work']);
    expect(p.snapshot().cyclePosition).toBe(0);
    expect(p.snapshot().completedPomodoros).toBe(4);
    clock.advance(25 * MIN);
    expect(p.tick()).toEqual(['break']);
    expect(p.snapshot().cyclePosition).toBe(1);
    expect(p.snapshot().completedPomodoros).toBe(5);
  });
});

describe('Pomodoro — several segments without a tick', () => {
  it('advances through every ended segment and lands where real time says', () => {
    const clock = fakeClock();
    const p = new Pomodoro(clock.now);
    p.start();
    // work 25 + break 5 + work 25 + break 5 = 60 min, then 2 min into the 3rd work
    clock.advance(62 * MIN);
    expect(p.tick()).toEqual(['break', 'work', 'break', 'work']);
    const s = p.snapshot();
    expect(s.segment).toBe('work');
    expect(s.remainingMs).toBe(23 * MIN);
    expect(s.completedPomodoros).toBe(2);
    expect(s.cyclePosition).toBe(2);
  });
});

describe('Pomodoro — presets', () => {
  it('offers 25/5/15 (default), 50/10/30, 15/3/10 and 20/4/12 with their titles', () => {
    expect(PRESETS.map((x) => [x.id, x.title, x.work, x.break, x.longBreak])).toEqual([
      ['classic', 'Clásico', 25, 5, 15],
      ['long', 'Concentración larga', 50, 10, 30],
      ['short', 'Tramos cortos', 15, 3, 10],
      ['medium', 'Tramos medios', 20, 4, 12],
    ]);
    const p = new Pomodoro(fakeClock().now);
    expect(p.snapshot().presetId).toBe('classic');
  });

  it('while stopped, applies directly and shows the new full duration', () => {
    const clock = fakeClock();
    const p = new Pomodoro(clock.now);
    expect(p.selectPreset('long')).toBe('applied');
    const s = p.snapshot();
    expect(s.presetId).toBe('long');
    expect(s.status).toBe('stopped');
    expect(s.remainingMs).toBe(50 * MIN);
  });

  it('choosing the preset already active does nothing', () => {
    const clock = fakeClock();
    const p = new Pomodoro(clock.now);
    p.start();
    clock.advance(MIN);
    expect(p.selectPreset('classic')).toBe('unchanged');
    expect(p.snapshot().status).toBe('running');
  });

  it.each(['running', 'paused'] as const)(
    'with a segment %s halfway, asks for confirmation and changes nothing yet (cancel)',
    (from) => {
      const clock = fakeClock();
      const p = new Pomodoro(clock.now);
      p.start();
      clock.advance(MIN);
      if (from === 'paused') p.pause();
      expect(p.selectPreset('short')).toBe('needs-confirmation');
      const s = p.snapshot();
      expect(s.presetId).toBe('classic');
      expect(s.status).toBe(from);
      expect(s.remainingMs).toBe(24 * MIN);
    },
  );

  it('choosing Tramos medios with a segment halfway asks for confirmation like the others', () => {
    const clock = fakeClock();
    const p = new Pomodoro(clock.now);
    p.start();
    clock.advance(MIN);
    expect(p.selectPreset('medium')).toBe('needs-confirmation');
    expect(p.snapshot().presetId).toBe('classic');
    p.confirmPreset('medium');
    const s = p.snapshot();
    expect(s.presetId).toBe('medium');
    expect(s.status).toBe('stopped');
    expect(s.remainingMs).toBe(20 * MIN);
  });

  it('confirming restarts the segment in course with the new duration, stopped, keeping the count', () => {
    const clock = fakeClock();
    const p = new Pomodoro(clock.now);
    p.start();
    clock.advance(25 * MIN + 30_000);
    p.tick(); // now in a Descanso, 1 pomodoro
    p.confirmPreset('long');
    const s = p.snapshot();
    expect(s.presetId).toBe('long');
    expect(s.segment).toBe('break');
    expect(s.status).toBe('stopped');
    expect(s.remainingMs).toBe(10 * MIN);
    expect(s.completedPomodoros).toBe(1);
    expect(s.cyclePosition).toBe(1);
  });
});

describe('Pomodoro — an action after an end mark not yet ticked', () => {
  it('Reiniciar acts on the break that has begun, and the pomodoro counts', () => {
    const clock = fakeClock();
    const p = new Pomodoro(clock.now);
    p.start();
    clock.advance(25 * MIN + 100); // past the end, no tick in between
    p.reset();
    const s = p.snapshot();
    expect(s.completedPomodoros).toBe(1);
    expect(s.segment).toBe('break');
    expect(s.status).toBe('stopped');
    expect(s.remainingMs).toBe(5 * MIN);
  });

  it('Pausar keeps the time left in the break that has begun, never a negative one', () => {
    const clock = fakeClock();
    const p = new Pomodoro(clock.now);
    p.start();
    clock.advance(25 * MIN + 100);
    p.pause();
    const s = p.snapshot();
    expect(s.segment).toBe('break');
    expect(s.status).toBe('paused');
    expect(s.remainingMs).toBe(5 * MIN - 100);
    expect(s.completedPomodoros).toBe(1);
  });
});
