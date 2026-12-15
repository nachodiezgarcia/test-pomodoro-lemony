import type { MeteorField } from '../core/meteors';

/** The parts of a PointerEvent the hold reads. */
export interface PointerLike {
  pointerId: number;
  button: number;
  clientX: number;
  clientY: number;
}

/**
 * Which pointer owns crystal `id` (PD13): the first to grab it. Every other pointer's
 * moves and lifts are ignored, so a second finger on the same crystal (which gets touch's
 * implicit capture on it) can neither drag it nor let it go.
 */
export function pointerHold(field: Pick<MeteorField, 'grab' | 'drag' | 'release'>, id: number) {
  let pointer: number | null = null;
  return {
    /** True when this pointer took the crystal. */
    down(event: PointerLike): boolean {
      if (pointer !== null || event.button !== 0) return false;
      // One crystal at a time: a second finger while another is held takes nothing.
      if (!field.grab(id, event.clientX, event.clientY)) return false;
      pointer = event.pointerId;
      return true;
    },
    move(event: PointerLike): void {
      if (event.pointerId === pointer) field.drag(id, event.clientX, event.clientY);
    },
    /** True when the holding pointer let go (up, cancel or capture lost). */
    up(event: Pick<PointerLike, 'pointerId'>): boolean {
      if (pointer === null || event.pointerId !== pointer) return false;
      pointer = null;
      field.release(id);
      return true;
    },
  };
}
