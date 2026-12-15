import { DEFAULT_PRESET_ID, presetById, type PresetId } from './presets';

export type Segment = 'work' | 'break' | 'longBreak';
export type Status = 'stopped' | 'running' | 'paused';

export interface Snapshot {
  segment: Segment;
  status: Status;
  durationMs: number;
  remainingMs: number;
  /** Real-time end mark of the running segment; null unless running. */
  endsAt: number | null;
  /** Pomodoros completed this session (a Trabajo counts when it ends). */
  completedPomodoros: number;
  /** Position in the cycle towards the long break, 0–4. */
  cyclePosition: number;
  presetId: PresetId;
}

export type PresetChange = 'applied' | 'needs-confirmation' | 'unchanged';

const MIN = 60_000;
/** Pomodoros before the long break. */
export const CYCLE_LENGTH = 4;

/**
 * Pure Pomodoro core. Time comes from the injected `now()` (ms of real time):
 * the remaining time is always `endsAt − now`, never a sum of ticks (PD5).
 */
export class Pomodoro {
  private segment: Segment = 'work';
  private status: Status = 'stopped';
  private endsAt: number | null = null;
  /** Remaining time while paused; null otherwise. */
  private pausedRemaining: number | null = null;
  private completedPomodoros = 0;
  private cyclePosition = 0;
  private presetId: PresetId = DEFAULT_PRESET_ID;

  constructor(private readonly now: () => number) {}

  start(): void {
    if (this.status === 'running') return;
    this.endsAt = this.now() + (this.pausedRemaining ?? this.durationMs());
    this.pausedRemaining = null;
    this.status = 'running';
  }

  pause(): void {
    this.tick();
    if (this.status !== 'running' || this.endsAt === null) return;
    this.pausedRemaining = this.endsAt - this.now();
    this.endsAt = null;
    this.status = 'paused';
  }

  /** Back to the start of the current segment, stopped (PD1, PD8). */
  reset(): void {
    // Why: an end mark passed since the last tick is a transition already due.
    this.tick();
    this.endsAt = null;
    this.pausedRemaining = null;
    this.status = 'stopped';
  }

  /**
   * Choose a preset (PD6, PD7). Stopped: applied at once. With a segment halfway
   * (running or paused) nothing changes until `confirmPreset`; cancelling is
   * simply not confirming.
   */
  selectPreset(id: PresetId): PresetChange {
    if (id === this.presetId) return 'unchanged';
    if (this.status !== 'stopped') return 'needs-confirmation';
    this.presetId = id;
    return 'applied';
  }

  /** Restart the segment in course with the new preset's duration, stopped. */
  confirmPreset(id: PresetId): void {
    this.presetId = id;
    this.reset();
  }

  /**
   * Advances through every segment whose end mark has passed, each one starting
   * at the previous end mark. Returns the segments that just started, in order.
   */
  tick(): Segment[] {
    const started: Segment[] = [];
    while (this.status === 'running' && this.endsAt !== null && this.endsAt <= this.now()) {
      const endedAt = this.endsAt;
      if (this.segment === 'work') {
        this.completedPomodoros += 1;
        this.cyclePosition += 1;
        this.segment = this.cyclePosition >= CYCLE_LENGTH ? 'longBreak' : 'break';
      } else {
        if (this.segment === 'longBreak') this.cyclePosition = 0;
        this.segment = 'work';
      }
      this.endsAt = endedAt + this.durationMs();
      started.push(this.segment);
    }
    return started;
  }

  snapshot(): Snapshot {
    const durationMs = this.durationMs();
    return {
      segment: this.segment,
      status: this.status,
      durationMs,
      remainingMs: this.remaining(durationMs),
      endsAt: this.endsAt,
      completedPomodoros: this.completedPomodoros,
      cyclePosition: this.cyclePosition,
      presetId: this.presetId,
    };
  }

  private remaining(durationMs: number): number {
    if (this.endsAt !== null) return this.endsAt - this.now();
    return this.pausedRemaining ?? durationMs;
  }

  private durationMs(): number {
    return presetById(this.presetId)[this.segment] * MIN;
  }
}
