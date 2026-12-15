import { describe, expect, it } from 'vitest';
import { Beeper, type AudioContextLike } from './beep';

/** Records what the beeper asks of the Web Audio API. */
class FakeOscillator {
  type = '';
  frequency = { value: 0 };
  startedAt: number | null = null;
  stoppedAt: number | null = null;
  connect() {}
  disconnect() {}
  start(when: number) {
    this.startedAt = when;
  }
  stop(when = 0) {
    this.stoppedAt = when;
  }
}

class FakeGain {
  gain = {
    setValueAtTime() {},
    linearRampToValueAtTime() {},
  };
  connect() {}
  disconnect() {}
}

class FakeContext implements AudioContextLike {
  currentTime = 100;
  state: AudioContextState = 'running';
  resumes = 0;
  oscillators: FakeOscillator[] = [];
  destination = {} as AudioNode;
  resume() {
    this.resumes += 1;
    this.state = 'running';
    return Promise.resolve();
  }
  createOscillator() {
    const o = new FakeOscillator();
    this.oscillators.push(o);
    return o as unknown as OscillatorNode;
  }
  createGain() {
    return new FakeGain() as unknown as GainNode;
  }
}

function setup() {
  let t = 5_000_000;
  const contexts: FakeContext[] = [];
  const beeper = new Beeper(
    () => {
      const c = new FakeContext();
      contexts.push(c);
      return c;
    },
    () => t,
  );
  return { beeper, contexts, advance: (ms: number) => (t += ms), now: () => t };
}

describe('Beeper — audio context on the Empezar gesture', () => {
  it('creates the context on the first arm and reuses it afterwards', () => {
    const { beeper, contexts } = setup();
    expect(contexts).toHaveLength(0);
    beeper.arm();
    beeper.arm();
    expect(contexts).toHaveLength(1);
  });

  it('resumes a suspended context', () => {
    const { beeper, contexts } = setup();
    beeper.arm();
    contexts[0]!.state = 'suspended';
    beeper.arm();
    expect(contexts[0]!.resumes).toBe(1);
  });
});

describe('Beeper — scheduling', () => {
  it('resumes a context that is born suspended', () => {
    let created: FakeContext | null = null;
    const beeper = new Beeper(
      () => {
        created = new FakeContext();
        created.state = 'suspended';
        return created;
      },
      () => 0,
    );
    beeper.arm();
    expect(created!.resumes).toBe(1);
  });

  it('schedules three ~0.2 s 880 Hz sines from the end mark, on the audio clock, under 1 s', () => {
    const { beeper, contexts, now } = setup();
    beeper.arm();
    beeper.schedule(now() + 25 * 60_000);
    const oscs = contexts[0]!.oscillators;
    expect(oscs).toHaveLength(3);
    const end = 100 + 25 * 60;
    for (const [i, osc] of oscs.entries()) {
      expect(osc.type).toBe('sine');
      expect(osc.frequency.value).toBe(880);
      expect(osc.startedAt).toBeCloseTo(end + i * 0.3);
      expect(osc.stoppedAt).toBeCloseTo(end + i * 0.3 + 0.2);
    }
    // the first sounds right at the end; the whole run lasts under 1 s
    expect(oscs[0]!.startedAt).toBe(end);
    expect(oscs[2]!.stoppedAt! - oscs[0]!.startedAt!).toBeLessThan(1);
  });

  it('does nothing before the context exists', () => {
    const { beeper, contexts, now } = setup();
    beeper.schedule(now() + 1000);
    expect(contexts).toHaveLength(0);
  });
});

describe('Beeper — cancelling', () => {
  it('cancel (pause, reset, confirmed preset) silences the three pending beeps', () => {
    const { beeper, contexts, now } = setup();
    beeper.arm();
    beeper.schedule(now() + 60_000);
    beeper.cancel();
    // all three stopped at the current audio time, before their start: none sounds
    expect(contexts[0]!.oscillators.map((o) => o.stoppedAt)).toEqual([100, 100, 100]);
  });

  it('scheduling again replaces the pending beeps, so only one set is ever pending', () => {
    const { beeper, contexts, now } = setup();
    beeper.arm();
    beeper.schedule(now() + 60_000);
    beeper.schedule(now() + 120_000);
    const oscs = contexts[0]!.oscillators;
    expect(oscs.slice(0, 3).map((o) => o.stoppedAt)).toEqual([100, 100, 100]);
    expect(oscs[3]!.startedAt).toBe(220);
  });

  it('does not cut a beep that is already sounding when the next segment is scheduled', () => {
    const { beeper, contexts, now, advance } = setup();
    beeper.arm();
    beeper.schedule(now() + 1000);
    const ctx = contexts[0]!;
    advance(1100);
    ctx.currentTime = 101.1; // the first beep started at 101; the others are still ahead
    beeper.schedule(now() + 5 * 60_000);
    // the three belong to the segment that just ended: all of them finish
    const stops = ctx.oscillators.slice(0, 3).map((o) => o.stoppedAt);
    expect(stops[0]).toBeCloseTo(101.2);
    expect(stops[1]).toBeCloseTo(101.5);
    expect(stops[2]).toBeCloseTo(101.8);
  });

  it('lets all three finish once the first has started, even past the late grace', () => {
    const { beeper, contexts, now, advance } = setup();
    beeper.arm();
    beeper.schedule(now() + 1000); // beeps at 101, 101.3, 101.6
    const ctx = contexts[0]!;
    advance(2500); // a throttled tick sees the end 1.5 s late…
    ctx.currentTime = 101.25; // …while the audio clock sits between the first two beeps
    beeper.schedule(now() + 5 * 60_000);
    const stops = ctx.oscillators.slice(0, 3).map((o) => o.stoppedAt);
    expect(stops[0]).toBeCloseTo(101.2);
    expect(stops[1]).toBeCloseTo(101.5);
    expect(stops[2]).toBeCloseTo(101.8);
  });

  it('keeps the ended segment’s beep when the audio clock lags the wall clock', () => {
    const { beeper, contexts, now, advance } = setup();
    beeper.arm();
    const ctx = contexts[0]!;
    ctx.currentTime = 0; // a fresh context that has not started rendering yet
    const endsAt = now() + 25 * 60_000;
    beeper.schedule(endsAt); // placed at audio time 1500
    advance(25 * 60_000 + 120); // the tick sees the end 120 ms late…
    ctx.currentTime = 1499.92; // …while the audio clock is 200 ms behind
    beeper.schedule(endsAt + 5 * 60_000);
    const [first, second, third] = ctx.oscillators;
    expect(first!.startedAt).toBe(1500);
    expect(first!.stoppedAt).toBeCloseTo(1500.2);
    expect(second!.stoppedAt).toBeCloseTo(1500.5);
    expect(third!.stoppedAt).toBeCloseTo(1500.8);
  });

  it('stops a long-ended segment’s beep that has not sounded yet (sleep, suspended audio)', () => {
    const { beeper, contexts, now, advance } = setup();
    beeper.arm();
    const ctx = contexts[0]!;
    beeper.schedule(now() + 25 * 60_000); // placed at audio time 1600
    advance(10 * 60_000);
    ctx.currentTime = 700; // 10 min in, then the machine sleeps…
    advance(2 * 60 * 60_000); // …2 h on the wall clock, audio clock frozen
    beeper.schedule(now() + 3 * 60_000); // the catch-up tick schedules the current segment
    // all stopped at the current audio time, before their stale start: no late beeps
    expect(ctx.oscillators.slice(0, 3).map((o) => o.stoppedAt)).toEqual([700, 700, 700]);
  });

  it('cancel with nothing pending is harmless', () => {
    const { beeper } = setup();
    expect(() => beeper.cancel()).not.toThrow();
  });
});
