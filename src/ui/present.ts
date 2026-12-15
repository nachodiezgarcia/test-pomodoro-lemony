import { formatTime } from '../core/format';
import { CYCLE_LENGTH, type Snapshot } from '../core/pomodoro';
import { SEGMENT_LABEL } from './labels';

/** Everything the screen shows, derived purely from the core's snapshot. */
export interface View {
  segmentLabel: string;
  /** Show «· En pausa» (PD8: only a segment stopped halfway with Pausar). */
  paused: boolean;
  time: string;
  startEnabled: boolean;
  pauseEnabled: boolean;
  resetEnabled: boolean;
  /** primary when stopped, accent outline to resume from pause, disabled while running. */
  startVariant: 'primary' | 'resume' | 'disabled';
  /** Visible counter: «1 pomodoro» / «N pomodoros». */
  counterText: string;
  /** Accessible counter text (the marks are aria-hidden). */
  counterLabel: string;
  /** One entry per cycle mark; true = filled. */
  marks: boolean[];
  /** Document title: «mm:ss · <Tramo>» while running, the app name otherwise (PD4). */
  documentTitle: string;
  /** Colour system of the segment (§2); pause is layered on top via `paused`. */
  surface: 'work' | 'break';
}

export const APP_TITLE = 'Pomodoro';

const START_VARIANT = { stopped: 'primary', paused: 'resume', running: 'disabled' } as const;

export function present(s: Snapshot): View {
  const segmentLabel = SEGMENT_LABEL[s.segment];
  const time = formatTime(s.remainingMs);
  return {
    segmentLabel,
    paused: s.status === 'paused',
    time,
    startEnabled: s.status !== 'running',
    pauseEnabled: s.status === 'running',
    resetEnabled: true,
    startVariant: START_VARIANT[s.status],
    counterText: pomodoros(s.completedPomodoros),
    counterLabel: `Llevas ${s.cyclePosition} de ${CYCLE_LENGTH} para el descanso largo · ${pomodoros(s.completedPomodoros)}`,
    marks: Array.from({ length: CYCLE_LENGTH }, (_, i) => i < s.cyclePosition),
    documentTitle: s.status === 'running' ? `${time} · ${segmentLabel}` : APP_TITLE,
    surface: s.segment === 'work' ? 'work' : 'break',
  };
}

function pomodoros(n: number): string {
  return n === 1 ? '1 pomodoro' : `${n} pomodoros`;
}
