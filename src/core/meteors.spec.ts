import { describe, expect, it } from 'vitest';
import { GRAVITY, MeteorField, meteorCount, meteorCue } from './meteors';

function fakeClock(start = 1_000) {
  let t = start;
  return {
    now: () => t,
    advance: (ms: number) => {
      t += ms;
    },
  };
}

/** Advance the clock in animation-frame-sized steps, letting the field catch up each frame. */
function run(field: MeteorField, clock: ReturnType<typeof fakeClock>, ms: number, frame = 16) {
  for (let done = 0; done < ms; done += frame) {
    clock.advance(frame);
    field.advance();
  }
}

const VIEW = { width: 1000, height: 800 };
const CRYSTAL = { sprite: 0, width: 60, height: 100 };

/** Deterministic randomness: a fixed sequence, repeated. */
function seq(...values: number[]) {
  let i = 0;
  return () => values[i++ % values.length]!;
}

describe('meteorCue — which segment changes bring or clear meteors', () => {
  it('brings them when a break starts after a Trabajo (short or long)', () => {
    expect(meteorCue('work', 'break')).toBe('fall');
    expect(meteorCue('work', 'longBreak')).toBe('fall');
  });

  it('clears them when Trabajo starts after a break (short or long)', () => {
    expect(meteorCue('break', 'work')).toBe('puff');
    expect(meteorCue('longBreak', 'work')).toBe('puff');
  });

  it('brings nothing on load, on the same segment or after a long jump back to Trabajo', () => {
    expect(meteorCue(null, 'break')).toBe(null);
    expect(meteorCue('work', 'work')).toBe(null);
    expect(meteorCue('break', 'break')).toBe(null);
  });
});

describe('MeteorField — a crystal falls and rests on the floor', () => {
  it('enters from above the top edge, moving diagonally', () => {
    const clock = fakeClock();
    const field = new MeteorField({ now: clock.now, random: seq(0.5) });
    field.resize(VIEW.width, VIEW.height);
    field.launch([CRYSTAL]);

    const [start] = field.meteors();
    expect(start!.y).toBeLessThan(0);
    run(field, clock, 200);
    const [later] = field.meteors();
    expect(later!.y).toBeGreaterThan(start!.y);
    expect(later!.x).not.toBeCloseTo(start!.x, 0);
  });

  it('falls under real-time gravity: speed grows by g per second, frame rate aside', () => {
    const clock = fakeClock();
    const field = new MeteorField({ now: clock.now, random: seq(0.5) });
    field.resize(VIEW.width, 100_000); // a tall view: no floor in the way
    field.launch([CRYSTAL]);
    const v0 = field.meteors()[0]!.vy;
    run(field, clock, 495, 33); // 15 uneven frames of 33 ms
    // Fixed steps: within one step of g × 0.495 s.
    expect(Math.abs(field.meteors()[0]!.vy - v0 - GRAVITY * 0.495)).toBeLessThanOrEqual(GRAVITY / 120);
  });

  it('comes to rest on the floor and the field goes idle', () => {
    const clock = fakeClock();
    const field = new MeteorField({ now: clock.now, random: seq(0.5) });
    field.resize(VIEW.width, VIEW.height);
    field.launch([CRYSTAL]);
    expect(field.idle).toBe(false);

    run(field, clock, 8_000);
    const [m] = field.meteors();
    expect(field.idle).toBe(true);
    expect(m!.y + m!.extentY).toBeCloseTo(VIEW.height, 0);
    expect(m!.x).toBeGreaterThan(0);
    expect(m!.x).toBeLessThan(VIEW.width);
  });

  it('is idle with nothing in it', () => {
    const clock = fakeClock();
    const field = new MeteorField({ now: clock.now, random: seq(0.5) });
    expect(field.idle).toBe(true);
    expect(field.meteors()).toEqual([]);
  });
});

describe('MeteorField — several crystals', () => {
  const sizes = [
    { sprite: 0, width: 60, height: 110 },
    { sprite: 1, width: 70, height: 120 },
    { sprite: 2, width: 40, height: 80 },
    { sprite: 3, width: 90, height: 60 },
    { sprite: 4, width: 30, height: 50 },
    { sprite: 5, width: 30, height: 55 },
    { sprite: 6, width: 35, height: 90 },
  ];

  it('launches 5 to 7 of them', () => {
    expect(meteorCount(() => 0)).toBe(5);
    expect(meteorCount(() => 0.5)).toBe(6);
    expect(meteorCount(() => 0.999)).toBe(7);
  });

  it('enters from alternate sides: one left-to-right, the next right-to-left', () => {
    const clock = fakeClock();
    const field = new MeteorField({ now: clock.now, random: seq(0.3, 0.7, 0.1, 0.9) });
    field.resize(VIEW.width, VIEW.height);
    field.launch(sizes.slice(0, 4));
    const [a, b, c, d] = field.meteors();
    expect(a!.x).toBeLessThan(VIEW.width / 2);
    expect(a!.vx).toBeGreaterThan(0);
    expect(b!.x).toBeGreaterThan(VIEW.width / 2);
    expect(b!.vx).toBeLessThan(0);
    expect(c!.vx).toBeGreaterThan(0);
    expect(d!.vx).toBeLessThan(0);
  });

  it('arrive one after another: each starts higher than the one before', () => {
    const clock = fakeClock();
    const field = new MeteorField({ now: clock.now, random: seq(0.5) });
    field.resize(VIEW.width, VIEW.height);
    field.launch([CRYSTAL, CRYSTAL, CRYSTAL]);
    const [a, b, c] = field.meteors();
    expect(b!.y).toBeLessThan(a!.y);
    expect(c!.y).toBeLessThan(b!.y);
  });

  it('spins as they fall', () => {
    const clock = fakeClock();
    const field = new MeteorField({ now: clock.now, random: seq(0.9) });
    field.resize(VIEW.width, VIEW.height);
    field.launch([CRYSTAL]);
    const before = field.meteors()[0]!.angle;
    run(field, clock, 200);
    expect(field.meteors()[0]!.angle).not.toBeCloseTo(before, 1);
  });

  it('bounces off the side edges and never leaves the screen', () => {
    const clock = fakeClock();
    const field = new MeteorField({ now: clock.now, random: seq(0.5) });
    field.resize(240, VIEW.height); // narrow: the diagonal entry reaches a side
    field.launch([CRYSTAL, CRYSTAL]);
    let bounced = false;
    for (let t = 0; t < 4_000; t += 16) {
      run(field, clock, 16);
      for (const m of field.meteors()) {
        expect(m.x - m.extentX).toBeGreaterThanOrEqual(-0.5);
        expect(m.x + m.extentX).toBeLessThanOrEqual(240.5);
      }
      if (field.meteors()[0]!.vx < 0) bounced = true;
    }
    expect(bounced).toBe(true);
  });

  it('collide with each other: they come to rest apart, all on screen, and the field goes idle', () => {
    const clock = fakeClock();
    const field = new MeteorField({ now: clock.now, random: seq(0.2, 0.8, 0.5, 0.35, 0.65) });
    field.resize(400, 600); // small: they must pile and push each other
    field.launch(sizes);
    run(field, clock, 12_000);
    expect(field.idle).toBe(true);
    const ms = field.meteors();
    for (const m of ms) {
      expect(m.y + m.extentY).toBeLessThanOrEqual(600.5);
      expect(m.x).toBeGreaterThan(0);
      expect(m.x).toBeLessThan(400);
    }
    for (let i = 0; i < ms.length; i++) {
      for (let j = i + 1; j < ms.length; j++) {
        const gap = Math.hypot(ms[i]!.x - ms[j]!.x, ms[i]!.y - ms[j]!.y);
        expect(gap).toBeGreaterThan((ms[i]!.radius + ms[j]!.radius) * 0.9);
      }
    }
  });

  it('a falling crystal knocks a resting one aside', () => {
    const clock = fakeClock();
    const field = new MeteorField({ now: clock.now, random: seq(0.5) });
    field.resize(VIEW.width, VIEW.height);
    field.launch([CRYSTAL]);
    run(field, clock, 6_000);
    const rested = field.meteors()[0]!;
    expect(field.idle).toBe(true);
    field.launch([CRYSTAL]); // the same entry path: it lands on the first
    run(field, clock, 6_000);
    const [first] = field.meteors();
    expect(Math.hypot(first!.x - rested.x, first!.y - rested.y)).toBeGreaterThan(1);
  });
});

describe('MeteorField — grab, drag, turn and throw', () => {
  /** A field with one crystal resting on the floor. */
  function resting() {
    const clock = fakeClock();
    const field = new MeteorField({ now: clock.now, random: seq(0.5) });
    field.resize(VIEW.width, VIEW.height);
    field.launch([CRYSTAL]);
    run(field, clock, 6_000);
    expect(field.idle).toBe(true);
    return { clock, field, m: field.meteors()[0]! };
  }

  it('wakes a resting crystal and keeps the field busy while it is held', () => {
    const { clock, field, m } = resting();
    field.grab(m.id, m.x, m.y);
    expect(field.idle).toBe(false);
    run(field, clock, 3_000);
    expect(field.idle).toBe(false);
  });

  it('follows the pointer that holds it', () => {
    const { clock, field, m } = resting();
    field.grab(m.id, m.x, m.y);
    field.drag(m.id, 300, 200);
    run(field, clock, 1_000);
    const now = field.meteors()[0]!;
    expect(Math.hypot(now.x - 300, now.y - 200)).toBeLessThan(15);
  });

  it('turns when held off-centre and dragged, not when held at the centre', () => {
    const atCentre = resting();
    atCentre.field.grab(atCentre.m.id, atCentre.m.x, atCentre.m.y);
    // Towards the middle of the view, clear of every edge.
    atCentre.field.drag(atCentre.m.id, atCentre.m.x - 200, atCentre.m.y - 300);
    run(atCentre.field, atCentre.clock, 300);
    const turnCentre = Math.abs(atCentre.field.meteors()[0]!.angle - atCentre.m.angle);

    const offCentre = resting();
    const { m } = offCentre;
    offCentre.field.grab(m.id, m.x + 20, m.y - 30);
    offCentre.field.drag(m.id, m.x - 180, m.y - 330);
    run(offCentre.field, offCentre.clock, 300);
    const turnOff = Math.abs(offCentre.field.meteors()[0]!.angle - m.angle);

    expect(turnCentre).toBeLessThan(0.05);
    expect(turnOff).toBeGreaterThan(0.2);
  });

  it('keeps its speed and spin when let go: a throw', () => {
    const { clock, field, m } = resting();
    field.grab(m.id, m.x + 10, m.y - 20);
    // A quick sweep to the left (towards the middle) and up.
    for (let i = 1; i <= 10; i++) {
      field.drag(m.id, m.x - i * 25, m.y - i * 25);
      run(field, clock, 16);
    }
    const before = field.meteors()[0]!;
    field.release(m.id);
    run(field, clock, 16);
    const after = field.meteors()[0]!;
    expect(before.vx).toBeLessThan(-300);
    expect(after.vx).toBeCloseTo(before.vx, -2);
    expect(after.x).toBeLessThan(before.x);
    expect(after.spin).toBeCloseTo(before.spin, 0);
  });

  it('bounces off the top edge when thrown upward, never leaving the screen', () => {
    const { clock, field, m } = resting();
    field.grab(m.id, m.x, m.y);
    field.drag(m.id, 500, 400);
    run(field, clock, 1_000);
    // A hard flick straight up, let go well below the top.
    for (let i = 1; i <= 6; i++) {
      field.drag(m.id, 500, 400 - i * 40);
      run(field, clock, 16);
    }
    field.release(m.id);
    expect(field.meteors()[0]!.vy).toBeLessThan(-1_500);
    let top = Infinity;
    for (let t = 0; t < 1_000; t += 16) {
      run(field, clock, 16);
      const now = field.meteors()[0]!;
      top = Math.min(top, now.y - now.extentY);
    }
    expect(top).toBeGreaterThanOrEqual(-0.5);
    expect(top).toBeLessThan(5); // it did reach the top edge
  });

  it('comes to rest again after a throw', () => {
    const { clock, field, m } = resting();
    field.grab(m.id, m.x, m.y);
    field.drag(m.id, m.x - 200, 100);
    run(field, clock, 200);
    field.release(m.id);
    run(field, clock, 10_000);
    expect(field.idle).toBe(true);
    const now = field.meteors()[0]!;
    expect(now.y + now.extentY).toBeCloseTo(VIEW.height, 0);
  });

  it('stays on the floor when the screen gets shorter (a phone turned on its side)', () => {
    const { clock, field } = resting();
    field.resize(VIEW.width, 400);
    run(field, clock, 6_000);
    const now = field.meteors()[0]!;
    expect(now.y + now.extentY).toBeLessThanOrEqual(400 + 0.5);
    expect(now.y + now.extentY).toBeCloseTo(400, 0);
    expect(field.idle).toBe(true);
  });

  it('falls to the new floor when the screen gets taller, and to a narrower screen', () => {
    const { clock, field } = resting();
    field.resize(400, 1_200);
    expect(field.idle).toBe(false);
    run(field, clock, 6_000);
    const now = field.meteors()[0]!;
    expect(now.y + now.extentY).toBeCloseTo(1_200, 0);
    expect(now.x + now.extentX).toBeLessThanOrEqual(400 + 0.5);
    expect(field.idle).toBe(true);
  });

  it('holds one crystal at a time: a second finger can neither take another nor let go of it', () => {
    const clock = fakeClock();
    const field = new MeteorField({ now: clock.now, random: seq(0.5) });
    field.resize(VIEW.width, VIEW.height);
    field.launch([CRYSTAL, CRYSTAL]);
    run(field, clock, 6_000);
    const [a, b] = field.meteors();
    expect(field.grab(a!.id, a!.x, a!.y)).toBe(true);
    expect(field.grab(b!.id, b!.x, b!.y)).toBe(false);
    // The second finger's moves and lift touch nothing; the first still drags its crystal.
    field.drag(b!.id, 900, 100);
    field.release(b!.id);
    // A frame runs before the first finger moves again, so a stray drag would show.
    run(field, clock, 300);
    const still = field.meteors().find((m) => m.id === a!.id)!;
    expect(Math.hypot(still.x - a!.x, still.y - a!.y)).toBeLessThan(5);
    field.drag(a!.id, 500, 300);
    run(field, clock, 1_000);
    const held = field.meteors().find((m) => m.id === a!.id)!;
    expect(Math.hypot(held.x - 500, held.y - 300)).toBeLessThan(15);
    expect(field.idle).toBe(false);
    field.release(a!.id);
    run(field, clock, 10_000);
    expect(field.idle).toBe(true);
  });

  it('finds the crystal under a point, if any', () => {
    const { field, m } = resting();
    expect(field.hit(m.x, m.y)).toBe(m.id);
    expect(field.hit(m.x + 500, m.y - 500)).toBe(null);
  });
});

describe('MeteorField — lifecycle', () => {
  it('clears every meteor at once, handing them over for the dust, and goes idle', () => {
    const clock = fakeClock();
    const field = new MeteorField({ now: clock.now, random: seq(0.5) });
    field.resize(VIEW.width, VIEW.height);
    field.launch([CRYSTAL, CRYSTAL, CRYSTAL]);
    run(field, clock, 300);
    const before = field.meteors();
    const gone = field.clear();
    expect(gone.map((m) => m.id)).toEqual(before.map((m) => m.id));
    expect(field.meteors()).toEqual([]);
    expect(field.idle).toBe(true);
  });

  it('lets go of a held meteor when cleared', () => {
    const clock = fakeClock();
    const field = new MeteorField({ now: clock.now, random: seq(0.5) });
    field.resize(VIEW.width, VIEW.height);
    field.launch([CRYSTAL]);
    const [m] = field.meteors();
    field.grab(m!.id, m!.x, m!.y);
    field.clear();
    expect(field.idle).toBe(true);
  });

  it('waits while the tab is hidden and goes on from where it was', () => {
    const clock = fakeClock();
    const field = new MeteorField({ now: clock.now, random: seq(0.5) });
    field.resize(VIEW.width, VIEW.height);
    field.launch([CRYSTAL]);
    run(field, clock, 100);
    const before = field.meteors()[0]!;
    clock.advance(60_000); // hidden: no frames for a minute
    field.advance();
    const after = field.meteors()[0]!;
    // At most a frame's worth of motion, not a minute's: still mid-air.
    expect(after.y - before.y).toBeLessThan(100);
    expect(field.idle).toBe(false);
    run(field, clock, 6_000);
    expect(field.idle).toBe(true);
  });
});

describe('MeteorField — reduced motion', () => {
  it('can launch them already resting on the floor, no fall to watch', () => {
    const clock = fakeClock();
    const field = new MeteorField({ now: clock.now, random: seq(0.2, 0.8, 0.5, 0.35, 0.65) });
    field.resize(VIEW.width, VIEW.height);
    field.launch([CRYSTAL, CRYSTAL, CRYSTAL, CRYSTAL, CRYSTAL], { settled: true });
    expect(field.idle).toBe(true);
    const ms = field.meteors();
    expect(ms).toHaveLength(5);
    for (const m of ms) {
      expect(m.y + m.extentY).toBeLessThanOrEqual(VIEW.height + 0.5);
      expect(m.y - m.extentY).toBeGreaterThan(VIEW.height / 2); // low, on the floor or a pile
    }
  });

  it('lets them be moved even so', () => {
    const clock = fakeClock();
    const field = new MeteorField({ now: clock.now, random: seq(0.5) });
    field.resize(VIEW.width, VIEW.height);
    field.launch([CRYSTAL], { settled: true });
    const [m] = field.meteors();
    field.grab(m!.id, m!.x, m!.y);
    field.drag(m!.id, m!.x - 100, 300);
    run(field, clock, 1_000);
    expect(field.meteors()[0]!.y).toBeLessThan(400);
  });
});
