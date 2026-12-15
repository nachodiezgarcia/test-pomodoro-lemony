import { PRESETS, type Preset, type PresetId } from '../core/presets';

export interface PresetItem {
  id: PresetId;
  /** Accessible name of the toggle button. */
  title: string;
  /** Shown inside the circle; aria-hidden (it would read «25 barra 5…»). */
  combination: string;
  /** Linked with aria-describedby. */
  description: string;
  pressed: boolean;
}

export function presetItems(selected: PresetId): PresetItem[] {
  return PRESETS.map((p) => ({
    id: p.id,
    title: p.title,
    combination: `${p.work}/${p.break}/${p.longBreak}`,
    description: `Trabajo ${p.work} min · Descanso ${p.break} min · Descanso largo ${p.longBreak} min`,
    pressed: p.id === selected,
  }));
}

export function presetAnnouncement(p: Preset): string {
  return `Tiempos: ${p.title}, ${p.work}, ${p.break} y ${p.longBreak} minutos`;
}
