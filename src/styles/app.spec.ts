import { describe, expect, it } from 'vitest';
import html from '../../index.html?raw';
import css from './app.css?raw';
import layerSource from '../ui/meteor-layer.ts?raw';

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

// Why: iOS Safari ignores `background-attachment: fixed`, so the illustration is an
// element of its own, fixed to the viewport, outside the accessibility tree (PD7,
// ui-handoff §7, §9). The look is checked in the browser; this guards the wiring.
describe('illustration layer', () => {
  it('is an empty, aria-hidden element, first in the body', () => {
    expect(html).toMatch(/<body[^>]*>\s*<div class="illustration" aria-hidden="true"><\/div>/);
  });

  it('stays fixed over the whole viewport, behind the app', () => {
    const layer = rule(css, '.illustration');
    expect(layer).toContain('position: fixed');
    expect(layer).toContain('inset: 0');
    expect(layer).toContain('z-index: -1');
  });

  it('paints the illustration over its fallback colour, cropped around the vortex', () => {
    const layer = rule(css, '.illustration');
    expect(layer).toContain(
      'background: var(--illustration-image) var(--illustration-position) / cover no-repeat, var(--illustration-fallback)',
    );
  });
});

// Why: browsers keep `url()` images in forced colours, so the illustration would stay
// under the system's text and nobody would notice — the contrast tool only measures
// token pairs (ui-handoff §9). Verified in the browser; this guards the rule.
describe('illustration in forced colours', () => {
  it('hides the illustration layer', () => {
    expect(rule(forcedColorsBlock(), '.illustration')).toContain('display: none');
  });
});

// Why: over the illustration a transparent control would put its text on the drawing,
// where no contrast pair can vouch for it; every control sits on a near-opaque panel
// whose token pairs are measured (PD4, PD10, ui-handoff §5, §9).
describe('dark panels', () => {
  // Break overrides sit in :where(), so they beat only the outline rule they replace,
  // never the primary's yellow fill or the disabled state.
  const BREAK = ":where(body[data-surface='break'])";

  it('lets the primary keep its yellow fill and pressed fill in a break', () => {
    const outline = [...css.matchAll(/(?<!:where\()body\[data-surface='break'\][^{]*\.btn[^{]*\{/g)];
    expect(outline.map((m) => m[0])).toEqual([]);
  });

  it('fills the outline buttons, disabled included, with the panel', () => {
    expect(rule(css, '.btn')).toContain('background: var(--button-outline-bg)');
    expect(rule(css, '.btn:disabled')).toContain('background: var(--button-outline-bg)');
    expect(rule(css, `${BREAK} .btn`)).toContain(
      'background: var(--button-outline-bg-break)',
    );
    expect(rule(css, `${BREAK} .btn:disabled`)).toContain(
      'background: var(--button-outline-bg-break)',
    );
  });

  it('presses an outline button to an opaque lighter panel with a strong border', () => {
    const pressed = rule(css, '.btn:active:not(:disabled)');
    expect(pressed).toContain('background: var(--button-outline-bg-pressed)');
    expect(pressed).toContain('border-color: var(--button-outline-border-pressed)');
    expect(rule(css, `${BREAK} .btn:active:not(:disabled)`)).toContain(
      'background: var(--button-outline-bg-pressed-break)',
    );
  });

  it('fills the preset rows with the panel and presses them like the buttons', () => {
    expect(rule(css, '.preset')).toContain('background: var(--preset-row-bg)');
    expect(rule(css, `${BREAK} .preset`)).toContain(
      'background: var(--preset-row-bg-break)',
    );
    const pressed = rule(css, '.preset:active');
    expect(pressed).toContain('background: var(--preset-row-bg-pressed)');
    expect(pressed).toContain('border-color: var(--preset-row-border-pressed)');
    expect(rule(css, `${BREAK} .preset:active`)).toContain(
      'background: var(--preset-row-bg-pressed-break)',
    );
  });
});

// Why: the label, time and counter sit straight on the drawing; a tight dark shadow
// hugging the glyphs keeps them readable over any part of it, with no dark blot in the
// centre (PD11, superseding PD4's darkening). The real check is in the browser over the
// golds and light magentas; this guards the wiring.
describe('legibility shadow on the drawing', () => {
  it('draws no central darkening', () => {
    expect(css).not.toContain('.timer::before');
    expect(css).not.toContain('--darkening');
  });

  it('hugs the label and the counter text with the small shadow', () => {
    expect(rule(css, '.segment')).toContain('text-shadow: var(--text-shadow-small)');
    expect(rule(css, '.counter')).toContain('text-shadow: var(--text-shadow-small)');
  });

  it('edges the cycle marks too, the only visual carrier of the cycle', () => {
    expect(rule(css, '.marks')).toContain('filter: drop-shadow(var(--counter-mark-shadow))');
    expect(rule(forcedColorsBlock(), '.marks')).toContain('filter: none');
  });
});

// Why: the ring sits off the control, over the illustration, whose golds can swallow a
// yellow ring; a dark outer edge keeps it visible anywhere, measured as its own pair
// (ui-handoff §5, §9).
describe('two-tone focus ring', () => {
  it.each(['.btn:focus-visible', '.preset:focus-visible'])('%s draws the yellow ring on a dark edge', (sel) => {
    const focus = rule(css, sel);
    expect(focus).toContain('outline: var(--focus-ring-width) solid var(--focus-ring-color)');
    expect(focus).toContain('box-shadow: var(--focus-ring-edge)');
  });
});

// Why: a break must read as a break at a glance, also while the image loads; the veil is
// a layer of the fixed illustration element, over the image and the fallback colour, so
// it scrolls with nothing and the forced-colours rule hides it with the layer (PD3, §9).
describe('break veil', () => {
  it('covers the illustration and its fallback colour in a break', () => {
    expect(rule(css, "body[data-surface='break'] .illustration")).toContain(
      'background: linear-gradient(var(--illustration-veil-break), var(--illustration-veil-break)), var(--illustration-image) var(--illustration-position) / cover no-repeat, var(--illustration-fallback)',
    );
  });

  it("retires task #1's flat surfaces", () => {
    expect(css).not.toMatch(/--color-surface-(work|break)/);
  });
});

// Why: the halo marks what is live (PD5) and goes out with the pause (PD6); it never
// carries a state alone, since the time's colour already does (ui-handoff §9).
// The dark legibility shadow comes first, so it paints on top; the halo shows outside it.
describe('halo on the time', () => {
  it('glows yellow in work and cyan in a break', () => {
    expect(rule(css, '.time')).toContain(
      'text-shadow: var(--text-shadow-display), var(--timer-halo-work)',
    );
    expect(rule(css, "body[data-surface='break'] .time")).toContain(
      'text-shadow: var(--text-shadow-display), var(--timer-halo-break)',
    );
  });

  it('goes out while paused, keeping only the dark shadow, after the break rule', () => {
    expect(rule(css, 'body[data-paused] .time')).toContain('text-shadow: var(--text-shadow-display);');
    expect(css.indexOf('body[data-paused] .time')).toBeGreaterThan(css.indexOf("body[data-surface='break'] .time"));
  });
});

// Why: a soft glow marks what is active — Empezar when stopped and the chosen preset
// (PD5); resume and disabled stay dark (PD6). Both glows share box-shadow with the focus
// ring's dark edge, so a focused glowing control must keep both (ui-handoff §5).
describe('glows and dialog shadow', () => {
  it('glows on Empezar only as the primary of the controls', () => {
    expect(rule(css, ".controls .btn[data-variant='primary']")).toContain(
      'box-shadow: var(--button-primary-glow)',
    );
    expect(rule(css, ".controls .btn[data-variant='primary']:focus-visible")).toContain(
      'box-shadow: var(--focus-ring-edge), var(--button-primary-glow)',
    );
  });

  it('glows on the chosen preset, focused or not', () => {
    expect(rule(css, ".preset[aria-pressed='true']")).toContain(
      'box-shadow: var(--preset-row-glow-selected)',
    );
    expect(rule(css, ".preset[aria-pressed='true']:focus-visible")).toContain(
      'box-shadow: var(--focus-ring-edge), var(--preset-row-glow-selected)',
    );
  });

  it('lifts the dialog with a soft shadow', () => {
    expect(rule(css, '.dialog')).toContain('box-shadow: var(--dialog-shadow)');
  });
});

/** The body of the first `@media <query>` block, braces balanced. */
function mediaBlock(query: string): string {
  const start = css.indexOf(`@media ${query}`);
  if (start < 0) return '';
  const open = css.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < css.length; i++) {
    if (css[i] === '{') depth++;
    if (css[i] === '}' && --depth === 0) return css.slice(open + 1, i);
  }
  return '';
}

// Why: the preset hover is the app's only motion (PD12): a not-chosen row eases to a
// translucent yellow fill, its circle and underline warm, and eases back on leaving; the
// chosen row does not react. Reduced motion makes it instant, forced colours drop the
// fill. Every other state switches instantly (ui-handoff §8). Checked in the browser.
describe('preset hover transition', () => {
  const HOVER = ".preset:hover:not([aria-pressed='true']):not(:active)";
  // The fill sits in :where(): no stronger than `.preset`, so the pressed fills still win.
  const HOVER_FILL = ".preset:where(:hover:not([aria-pressed='true']):not(:active))";
  const TIMING = 'var(--preset-hover-duration) var(--preset-hover-easing)';
  /** A rule whose selector starts its line (not a descendant part of a longer one). */
  const own = (selector: string) =>
    new RegExp(`\\n${selector.replace(/[.]/g, '\\.')}\\s*\\{([^}]*)\\}`)
      .exec(css)?.[1]
      ?.replace(/\s+/g, ' ')
      .trim() ?? '';

  it('washes a not-chosen row in translucent accent yellow, its text turning dark ink', () => {
    const fill = rule(css, HOVER_FILL);
    expect(fill).toContain('background-color: var(--preset-row-bg-hover)');
    expect(fill).toContain('color: var(--preset-title-fg-hover)');
    const circle = rule(css, `${HOVER} .preset__circle`);
    expect(circle).toContain('border-color: var(--preset-circle-border-hover)');
    expect(circle).toContain('color: var(--preset-circle-fg-hover)');
    expect(rule(css, `${HOVER} .preset__title`)).toContain(
      'text-decoration-color: var(--preset-title-underline-hover)',
    );
    expect(rule(css, `${HOVER} .preset__desc`)).toContain(
      'color: var(--preset-description-fg-hover)',
    );
  });

  it('eases the fill, the glow, the circle and the underline in and out with the token timing', () => {
    // The chosen row's glow eases in with its fill, not ahead of it.
    expect(rule(css, '.preset')).toContain(
      `transition: background-color ${TIMING}, border-color ${TIMING}, color ${TIMING}, box-shadow ${TIMING}`,
    );
    expect(own('.preset__desc')).toContain(`transition: color ${TIMING}`);
    expect(own('.preset__circle')).toContain(
      `transition: background-color ${TIMING}, border-color ${TIMING}, color ${TIMING}`,
    );
    expect(own('.preset__title')).toContain(`transition: text-decoration-color ${TIMING}`);
  });

  it('leaves a pressed row to the pressed panel, never dark ink on it', () => {
    const hoverRules = [...css.matchAll(/^[^{}\n]*:hover[^{]*\{/gm)].map((m) => m[0]);
    const presetHovers = hoverRules.filter((sel) => sel.startsWith('.preset') || sel.includes(' .preset'));
    expect(presetHovers.length).toBeGreaterThanOrEqual(4);
    for (const sel of presetHovers) expect(sel).toContain(':not(:active)');
  });

  it('presses instantly, so the press still shows under a slow fill', () => {
    expect(rule(css, '.preset:active')).toContain('transition: none');
  });

  it('beats the break panel by order and loses to the pressed fills', () => {
    // The break rule has the specificity of `.preset` too: the hover fill must follow it.
    expect(css.indexOf(`${HOVER_FILL} {`)).toBeGreaterThan(
      css.indexOf(":where(body[data-surface='break']) .preset {"),
    );
  });

  it('turns every transition off under reduced motion', () => {
    const block = mediaBlock('(prefers-reduced-motion: reduce)');
    expect(block.replace(/\s+/g, ' ')).toMatch(
      /\.preset, \.preset__circle, \.preset__title, \.preset__desc \{ transition: none; \}/,
    );
  });

  it('drops the translucent fill and the motion in forced colours', () => {
    const block = forcedColorsBlock().replace(/\s+/g, ' ');
    expect(block).toMatch(
      /\.preset, \.preset__circle, \.preset__title, \.preset__desc \{ transition: none; \}/,
    );
    expect(rule(forcedColorsBlock(), HOVER_FILL)).toContain('background-color: Canvas');
  });

  it('is the only transition in the app; the meteor dust is the only animation (PD13)', () => {
    const outside = css
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\.preset[^{]*\{[^}]*\}/g, '')
      .replace(/\.preset__(circle|title|desc)[^{]*\{[^}]*\}/g, '')
      .replace(/\.meteor-dust[^{]*\{[^}]*\}/g, '')
      .replace(/@keyframes meteor-dust\s*\{(?:[^{}]*\{[^}]*\})*\s*\}/g, '');
    expect(outside).not.toMatch(/transition|animation|@keyframes/);
  });
});

// Why: the meteors (PD13) are decoration between the veil and the app column: outside the
// accessibility tree, under every control. The column is lifted above them; the motion is
// checked in the browser, this guards the layering.
describe('meteor layer', () => {
  it('is an empty, aria-hidden element between the illustration and the app', () => {
    expect(html).toMatch(
      /<div class="illustration" aria-hidden="true"><\/div>\s*<div class="meteors" aria-hidden="true"><\/div>\s*<main class="app">/,
    );
  });

  it('is fixed over the viewport, above the illustration and below the app column', () => {
    const layer = rule(css, '.meteors');
    expect(layer).toContain('position: fixed');
    expect(layer).toContain('inset: 0');
    expect(layer).toContain('z-index: 0');
    expect(layer).toContain('overflow: hidden');
    const app = rule(css, '.app');
    expect(app).toContain('position: relative');
    expect(app).toContain('z-index: 1');
  });

  it('casts a soft shadow under each crystal, unturned by its spin', () => {
    // On the unrotated wrapper: the shadow keeps falling down while the crystal turns.
    expect(rule(css, '.meteor')).toContain('filter: drop-shadow(var(--meteor-shadow))');
  });

  it('lets a crystal be grabbed only by its own oval, with a grab cursor and no page pan', () => {
    expect(rule(css, '.meteors')).toContain('pointer-events: none');
    const body = rule(css, '.meteor__body');
    expect(body).toContain('pointer-events: auto');
    expect(body).toContain('border-radius: 50%');
    expect(body).toContain('cursor: grab');
    expect(body).toContain('touch-action: none');
    expect(rule(css, '.meteor[data-held] .meteor__body')).toContain('cursor: grabbing');
    expect(rule(css, '.meteor__body img')).toContain('pointer-events: none');
  });

  // Why: the column covers the whole viewport above the meteors; its empty space must let
  // the pointer through to them, while every control and text keeps receiving it.
  it('lets the pointer through the empty column, never through a control or the text', () => {
    expect(rule(css, '.app')).toContain('pointer-events: none');
    expect(rule(css, '.app :is(.segment, .time, .counter, .btn, .presets)')).toContain(
      'pointer-events: auto',
    );
  });

  it('puffs each crystal into dust that drifts and fades out with the token timing', () => {
    expect(rule(css, '.meteor-dust')).toContain(
      'animation: meteor-dust var(--meteor-dust-duration) var(--meteor-dust-easing) forwards',
    );
    const frames = /@keyframes meteor-dust\s*\{([\s\S]*?\})\s*\}/.exec(css)?.[1] ?? '';
    expect(frames.replace(/\s+/g, ' ')).toMatch(/to \{[^}]*opacity: 0/);
    expect(frames).toContain('var(--dust-dx)');
  });
});

// Why: the meteors are decoration (PD13): never a stop for the keyboard or a word for the
// screen reader, gone in forced colours like the rest of the drawing, and no dust under
// reduced motion. Checked in the browser; this guards the rules.
describe('meteors, accessibly', () => {
  it('are hidden in forced colours', () => {
    expect(rule(forcedColorsBlock(), '.meteors')).toContain('display: none');
  });

  it('raise no dust under reduced motion', () => {
    expect(rule(mediaBlock('(prefers-reduced-motion: reduce)'), '.meteor-dust')).toContain('display: none');
  });

  it('take no keyboard focus and say nothing: no tab stop, empty alt, inside the aria-hidden layer', () => {
    expect(layerSource).not.toMatch(/tabindex|tabIndex|focus\(/);
    expect(layerSource).toContain("img.alt = '';");
    expect(html).toContain('<div class="meteors" aria-hidden="true"></div>');
  });
});
