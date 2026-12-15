import type { View } from './present';

export type ControlId = 'start' | 'pause' | 'reset';

type Availability = Pick<View, 'startEnabled' | 'pauseEnabled' | 'resetEnabled'>;

const PAIR: Record<ControlId, ControlId> = { start: 'pause', pause: 'start', reset: 'reset' };

export function isEnabled(id: ControlId, view: Availability): boolean {
  return { start: view.startEnabled, pause: view.pauseEnabled, reset: view.resetEnabled }[id];
}

/**
 * Where focus goes after pressing a control: if the pressed button disabled itself,
 * to its pair (Empezar ↔ Pausar), so keyboard and screen-reader focus is never lost.
 */
export function focusAfterPress(pressed: ControlId, view: Availability): ControlId {
  return isEnabled(pressed, view) ? pressed : PAIR[pressed];
}
