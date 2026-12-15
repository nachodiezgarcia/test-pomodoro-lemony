/** The slice of `AudioContext` the beeper uses — injected so tests can use a fake. */
export interface AudioContextLike {
  readonly currentTime: number;
  readonly state: AudioContextState;
  readonly destination: AudioNode;
  resume(): Promise<void>;
  createOscillator(): OscillatorNode;
  createGain(): GainNode;
}

const FREQUENCY_HZ = 880;
const DURATION_S = 0.2;
/** Three beeps a segment end (PD9), ~0.1 s apart: ~0.8 s in all. */
const BEEP_COUNT = 3;
const GAP_S = 0.1;
/** Short fade in/out so the tone doesn't click. */
const RAMP_S = 0.01;
const PEAK_GAIN = 0.3;
/**
 * How long after its real-time end mark a not-yet-sounded beep is still kept (ms):
 * covers the tick's lateness plus audio start-up lag / drift. Past it the beep is
 * stale (the audio clock stood still during sleep or suspension) and is stopped.
 */
const LATE_GRACE_MS = 1000;

/**
 * End-of-segment beeps (three, PD9) scheduled ahead on the AudioContext clock, so
 * they sound on time even in a hidden tab whose timers are throttled (PD5).
 */
export class Beeper {
  private ctx: AudioContextLike | null = null;
  /** The scheduled beeps, the first one's audio-clock start and the real-time end mark (ms). */
  private pending: { oscs: OscillatorNode[]; at: number; endsAt: number } | null = null;

  constructor(
    private readonly createContext: () => AudioContextLike,
    /** Real time in ms (Date.now in production), the same clock as the core. */
    private readonly now: () => number,
  ) {}

  /** Create or resume the context. Must run inside the Empezar click (autoplay policy). */
  arm(): void {
    this.ctx ??= this.createContext();
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch((error: unknown) => {
        console.warn('Pomodoro: the audio context could not resume; no beep.', error);
      });
    }
  }

  /** Schedule the three beeps from the real-time end mark `endsAt` (ms). */
  schedule(endsAt: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    this.cancel();
    const at = ctx.currentTime + Math.max(0, endsAt - this.now()) / 1000;

    const oscs: OscillatorNode[] = [];
    for (let i = 0; i < BEEP_COUNT; i += 1) {
      oscs.push(this.tone(ctx, at + i * (DURATION_S + GAP_S)));
    }
    this.pending = { oscs, at, endsAt };
  }

  /** Silence the pending beeps together (Pausar, Reiniciar, confirmed preset change). */
  cancel(): void {
    const ctx = this.ctx;
    const pending = this.pending;
    this.pending = null;
    if (!ctx || !pending) return;
    // Why: the three beeps are one unit, decided by the first one's start.
    // A segment that ended within LATE_GRACE_MS keeps its beeps, even when the
    // audio clock lags (fresh context, drift) and the first hasn't started yet — the
    // transition that reschedules must not silence the segment that just ended.
    // Beeps of a segment that ended long ago (sleep, suspended audio: the audio
    // clock froze) would sound late, so they are stopped like future ones.
    // Once the first has started, all three are left to finish.
    const sinceEnd = this.now() - pending.endsAt;
    const justEnded = sinceEnd >= 0 && sinceEnd <= LATE_GRACE_MS;
    if (!justEnded && pending.at > ctx.currentTime) {
      for (const osc of pending.oscs) osc.stop(ctx.currentTime);
    }
  }

  /** One short faded tone starting at audio time `start`. */
  private tone(ctx: AudioContextLike, start: number): OscillatorNode {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(PEAK_GAIN, start + RAMP_S);
    gain.gain.setValueAtTime(PEAK_GAIN, start + DURATION_S - RAMP_S);
    gain.gain.linearRampToValueAtTime(0, start + DURATION_S);
    gain.connect(ctx.destination);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = FREQUENCY_HZ;
    osc.connect(gain);
    osc.start(start);
    osc.stop(start + DURATION_S);
    return osc;
  }
}
