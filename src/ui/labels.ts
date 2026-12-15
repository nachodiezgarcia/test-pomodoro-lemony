import type { Segment } from '../core/pomodoro';

/** Segment names as they go in the DOM (normal case; CSS uppercases the label). */
export const SEGMENT_LABEL: Record<Segment, string> = {
  work: 'Trabajo',
  break: 'Descanso',
  longBreak: 'Descanso largo',
};
