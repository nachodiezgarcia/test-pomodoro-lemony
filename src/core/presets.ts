export type PresetId = 'classic' | 'long' | 'short' | 'medium';

export interface Preset {
  id: PresetId;
  title: string;
  /** Minutes. */
  work: number;
  break: number;
  longBreak: number;
}

export const PRESETS: readonly Preset[] = [
  { id: 'classic', title: 'Clásico', work: 25, break: 5, longBreak: 15 },
  { id: 'long', title: 'Concentración larga', work: 50, break: 10, longBreak: 30 },
  { id: 'short', title: 'Tramos cortos', work: 15, break: 3, longBreak: 10 },
  { id: 'medium', title: 'Tramos medios', work: 20, break: 4, longBreak: 12 },
];

export const DEFAULT_PRESET_ID: PresetId = 'classic';

export function presetById(id: PresetId): Preset {
  const preset = PRESETS.find((p) => p.id === id);
  if (!preset) throw new Error(`Unknown preset: ${id}`);
  return preset;
}
