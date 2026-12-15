import { formatTime } from '../core/format';
import type { Segment, Snapshot } from '../core/pomodoro';
import type { ControlId } from './focus';
import { SEGMENT_LABEL } from './labels';

/** What the polite live region says. The time itself is never announced every second. */
export function segmentStartMessage(segment: Segment): string {
  return `Empieza ${SEGMENT_LABEL[segment]}`;
}

/** Message after a control is used; `after` is the snapshot once the action applied. */
export function actionMessage(action: ControlId, after: Snapshot): string {
  switch (action) {
    case 'start':
      return 'En marcha';
    case 'pause':
      return 'En pausa';
    case 'reset':
      return `Reiniciado, ${SEGMENT_LABEL[after.segment]} ${formatTime(after.durationMs)}`;
  }
}

const MIN = 60_000;
/** Minute warnings start at this many minutes left. */
const WARN_FROM_MINUTES = 15;

/**
 * «Quedan N minutos» / «Queda 1 minuto» when the remaining time crosses into a new
 * minute with 15 or fewer left — only while running and never in the segment's first
 * minute (it would overlap «Empieza …»). `previousRemainingMs` is the last tick's value.
 */
export function minuteWarning(previousRemainingMs: number, now: Snapshot): string | null {
  if (now.status !== 'running') return null;
  if (now.durationMs - now.remainingMs < MIN) return null;
  const before = Math.ceil(previousRemainingMs / MIN);
  const minutes = Math.ceil(now.remainingMs / MIN);
  if (minutes >= before || minutes < 1 || minutes > WARN_FROM_MINUTES) return null;
  return minutes === 1 ? 'Queda 1 minuto' : `Quedan ${minutes} minutos`;
}
