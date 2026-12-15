import { describe, expect, it } from 'vitest';
import { pointerHold } from './pointer-hold';
import { MeteorField } from '../core/meteors';

function setup() {
  let t = 1_000;
  const field = new MeteorField({ now: () => t, random: () => 0.5 });
  field.resize(1000, 800);
  field.launch([{ sprite: 0, width: 60, height: 100 }], { settled: true });
  const m = field.meteors()[0]!;
  const hold = pointerHold(field, m.id);
  const run = (ms: number) => {
    for (let done = 0; done < ms; done += 16) {
      t += 16;
      field.advance();
    }
  };
  const at = () => field.meteors()[0]!;
  return { field, m, hold, run, at };
}

const touch = (pointerId: number, clientX: number, clientY: number) => ({
  pointerId,
  button: 0,
  clientX,
  clientY,
});

describe('pointerHold — which pointer owns a held crystal', () => {
  it('a second finger lifting off the crystal the first one holds does not let it go', () => {
    const { field, m, hold, run, at } = setup();
    expect(hold.down(touch(1, m.x, m.y))).toBe(true);
    expect(hold.down(touch(2, m.x + 8, m.y + 8))).toBe(false);
    expect(hold.up(touch(2, m.x + 8, m.y + 8))).toBe(false);
    expect(field.idle).toBe(false);
    hold.move(touch(1, 500, 300));
    run(1_000);
    expect(Math.hypot(at().x - 500, at().y - 300)).toBeLessThan(15);
  });

  it("ignores the second finger's moves and lets go only when the holding finger lifts", () => {
    const { field, m, hold, run, at } = setup();
    hold.down(touch(1, m.x, m.y));
    hold.down(touch(2, m.x, m.y));
    hold.move(touch(2, 900, 100));
    run(300);
    expect(Math.hypot(at().x - m.x, at().y - m.y)).toBeLessThan(5);
    expect(hold.up(touch(1, m.x, m.y))).toBe(true);
    run(10_000);
    expect(field.idle).toBe(true);
  });

  it('takes a crystal only with the main button', () => {
    const { hold, m } = setup();
    expect(hold.down({ ...touch(1, m.x, m.y), button: 2 })).toBe(false);
    expect(hold.up(touch(1, m.x, m.y))).toBe(false);
  });
});
