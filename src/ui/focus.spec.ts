import { describe, expect, it } from 'vitest';
import { focusAfterPress } from './focus';

const enabled = (start: boolean, pause: boolean) => ({
  startEnabled: start,
  pauseEnabled: pause,
  resetEnabled: true,
});

describe('focusAfterPress (§8)', () => {
  it('moves focus from Empezar to Pausar when Empezar disables itself', () => {
    expect(focusAfterPress('start', enabled(false, true))).toBe('pause');
  });

  it('moves focus from Pausar to Empezar when Pausar disables itself', () => {
    expect(focusAfterPress('pause', enabled(true, false))).toBe('start');
  });

  it('keeps focus on Reiniciar', () => {
    expect(focusAfterPress('reset', enabled(true, false))).toBe('reset');
  });

  it('keeps focus on a button that is still enabled', () => {
    expect(focusAfterPress('start', enabled(true, false))).toBe('start');
  });
});
