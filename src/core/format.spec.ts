import { describe, expect, it } from 'vitest';
import { formatTime } from './format';

describe('formatTime', () => {
  it('shows whole minutes as mm:00', () => {
    expect(formatTime(25 * 60_000)).toBe('25:00');
  });

  it('rounds partial seconds up, so 25:00 stays during the first second', () => {
    expect(formatTime(25 * 60_000 - 1)).toBe('25:00');
    expect(formatTime(25 * 60_000 - 1000)).toBe('24:59');
    expect(formatTime(1)).toBe('00:01');
  });

  it('pads minutes and seconds and never goes below 00:00', () => {
    expect(formatTime(65_000)).toBe('01:05');
    expect(formatTime(0)).toBe('00:00');
    expect(formatTime(-500)).toBe('00:00');
  });
});
