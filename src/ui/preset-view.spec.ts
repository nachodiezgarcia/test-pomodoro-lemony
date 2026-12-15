import { describe, expect, it } from 'vitest';
import { PRESETS, presetById } from '../core/presets';
import { presetAnnouncement, presetItems } from './preset-view';

describe('preset list texts', () => {
  it('gives each preset its title, combination and description, marking the chosen one', () => {
    expect(presetItems('long')).toEqual([
      {
        id: 'classic',
        title: 'Clásico',
        combination: '25/5/15',
        description: 'Trabajo 25 min · Descanso 5 min · Descanso largo 15 min',
        pressed: false,
      },
      {
        id: 'long',
        title: 'Concentración larga',
        combination: '50/10/30',
        description: 'Trabajo 50 min · Descanso 10 min · Descanso largo 30 min',
        pressed: true,
      },
      {
        id: 'short',
        title: 'Tramos cortos',
        combination: '15/3/10',
        description: 'Trabajo 15 min · Descanso 3 min · Descanso largo 10 min',
        pressed: false,
      },
    ]);
    expect(presetItems('classic').filter((p) => p.pressed)).toHaveLength(1);
    expect(PRESETS).toHaveLength(3);
  });

  it('announces a change as «Tiempos: <Título>, a, b y c minutos»', () => {
    expect(presetAnnouncement(presetById('classic'))).toBe('Tiempos: Clásico, 25, 5 y 15 minutos');
    expect(presetAnnouncement(presetById('short'))).toBe('Tiempos: Tramos cortos, 15, 3 y 10 minutos');
  });
});
