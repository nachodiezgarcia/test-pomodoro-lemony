import { describe, expect, it } from 'vitest';
import css from './app.css?raw';

/** The body of the `@media (forced-colors: active)` block, braces balanced. */
function forcedColorsBlock(): string {
  const start = css.indexOf('@media (forced-colors: active)');
  if (start < 0) return '';
  const open = css.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < css.length; i++) {
    if (css[i] === '{') depth++;
    if (css[i] === '}' && --depth === 0) return css.slice(open + 1, i);
  }
  return '';
}

/** Declarations of `selector { … }` inside the given CSS, whitespace-collapsed. */
function rule(scope: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = new RegExp(`(?:^|[}\\s])${escaped}\\s*\\{([^}]*)\\}`).exec(scope);
  return m?.[1]?.replace(/\s+/g, ' ').trim() ?? '';
}

// Why: the forced palette repaints every background (currentColor included) to
// Canvas, so a filled mark would read as an empty ring — the marks are the only
// visible carrier of the cycle position (ui-handoff §5, §9). Verified rendered in
// headless Chrome with forced-colors emulation; this guards the rules from drifting.
describe('cycle marks in forced colours', () => {
  const block = forcedColorsBlock();

  it('opt the marks out of forcing and stroke them in CanvasText', () => {
    const mark = rule(block, '.mark');
    expect(mark).toContain('forced-color-adjust: none');
    expect(mark).toContain('border-color: CanvasText');
  });

  it('fill a filled mark with CanvasText, so it differs from an empty ring', () => {
    expect(rule(block, '.mark[data-filled]')).toContain('background: CanvasText');
  });
});

// Why: in forced colours Chrome paints a text backplate behind each line; the
// clock's is sized from its huge font, reaches above it and covers the bottom of
// the segment label — the only text naming the segment and the pause (§9).
// Verified rendered (forced light/dark, running/paused); this guards the rule.
describe('segment label in forced colours', () => {
  it('stacks the label above the clock, so its backplate cannot cover it', () => {
    const segment = rule(forcedColorsBlock(), '.segment');
    expect(segment).toContain('position: relative');
    expect(segment).toContain('z-index: 1');
  });
});
