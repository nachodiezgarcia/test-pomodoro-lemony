import { describe, expect, it } from 'vitest';
import tokens from '../../docs/design-tokens.json';
import css from './tokens.css?raw';

type Json = { [k: string]: unknown };
type Shadow = { color: string; offsetX: string; offsetY: string; blur: string; spread?: string };
type TokenValue = string | number | string[] | number[] | Shadow | Shadow[];

/** `{a.b.c}` references resolved against the whole token file. */
function resolve(value: TokenValue): TokenValue {
  if (typeof value === 'string') {
    const ref = /^\{(.+)\}$/.exec(value);
    if (ref?.[1]) {
      const node = ref[1].split('.').reduce<unknown>((o, k) => (o as Json)[k], tokens) as Json;
      return resolve(node.$value as TokenValue);
    }
  }
  return value;
}

/** A shadow projects as `offsetX offsetY blur [spread] color`: text glows carry no
 * spread, since `text-shadow` does not take one. A list of shadows joins with commas. */
function shadowText(s: Shadow): string {
  const parts = [s.offsetX, s.offsetY, s.blur, ...(s.spread ? [s.spread] : [])];
  return [...parts, cssText(resolve(s.color))].join(' ');
}

function cssText(value: TokenValue, type?: string): string {
  if (type === 'cubicBezier') return `cubic-bezier(${(value as number[]).join(', ')})`;
  if (Array.isArray(value) && value.every((v) => typeof v === 'object')) {
    return (value as Shadow[]).map(shadowText).join(', ');
  }
  if (Array.isArray(value)) {
    return (value as string[]).map((f) => (f.includes(' ') ? `"${f}"` : f)).join(', ');
  }
  if (typeof value === 'object') return shadowText(value);
  return String(value);
}

/** Every token of a tier as [css custom property, expected value]. */
function flatten(node: Json, path: string[] = []): [string, string][] {
  if ('$value' in node) {
    return [[`--${path.join('-')}`, cssText(resolve(node.$value as TokenValue), node.$type as string)]];
  }
  return Object.entries(node)
    .filter(([k]) => !k.startsWith('$'))
    .flatMap(([k, v]) => flatten(v as Json, [...path, k]));
}

const declared = new Map(
  [...css.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]),
);

function computed(prop: string): string | undefined {
  const raw = declared.get(prop);
  const ref = raw && /^var\((--[\w-]+)\)$/.exec(raw);
  return ref?.[1] ? computed(ref[1]) : raw;
}

describe('tokens.css mirrors docs/design-tokens.json', () => {
  const expected = [...flatten(tokens.semantic as Json), ...flatten(tokens.component as Json)];

  it('covers the semantic and component tiers', () => {
    expect(expected.length).toBeGreaterThan(80);
  });

  it.each(expected)('%s = %s', (prop, value) => {
    expect(computed(prop)).toBe(value);
  });

  it('declares no custom property that is not a token', () => {
    const known = new Set(expected.map(([p]) => p));
    expect([...declared.keys()].filter((p) => !known.has(p))).toEqual([]);
  });
});

// Why: translucent colours are stored with their alpha so `lemony design-tokens
// contrast` can measure them, and each opacity is also an `opacity.*` number token.
// A colour named `<base>-alpha-<NN>` takes the opacity `primitive.opacity.<NN>`; any
// colour with alpha must say so in its name, so the two cannot drift apart.
describe('translucent colours match their opacity tokens', () => {
  const colors = Object.entries(tokens.primitive.color as Json).map(
    ([name, t]) => [name, (t as Json).$value as string] as const,
  );
  const opacity = (tokens.primitive as Json).opacity as Json | undefined;

  it.each(colors.filter(([name]) => /-alpha-\d+$/.test(name)))(
    '%s carries the alpha of its opacity token',
    (name, hex) => {
      const step = /-alpha-(\d+)$/.exec(name)![1]!;
      const value = (opacity?.[step] as Json | undefined)?.$value as number;
      expect(value).toBe(Number(step) / 100);
      expect(parseInt(hex.slice(7, 9), 16)).toBe(Math.round(value * 255));
    },
  );

  it('names every colour that has alpha after its opacity', () => {
    const unnamed = colors.filter(([name, hex]) => hex.length === 9 && !/-alpha-\d+$/.test(name));
    expect(unnamed).toEqual([]);
  });
});

// Why: primitives are only reachable through references; one nothing references is a
// leftover of a retired design (task #4 swept task #1's flat surfaces). Opacity tokens
// are exempt: they pair with their `-alpha-` colours by name, not by reference.
describe('no orphan primitives', () => {
  const text = JSON.stringify(tokens);
  const paths = (node: Json, path: string[]): string[] =>
    '$value' in node
      ? [path.join('.')]
      : Object.entries(node)
          .filter(([k]) => !k.startsWith('$'))
          .flatMap(([k, v]) => paths(v as Json, [...path, k]));
  const primitives = paths(tokens.primitive as Json, ['primitive']).filter(
    (p) => !p.startsWith('primitive.opacity.'),
  );

  it('references every primitive from another token', () => {
    expect(primitives.filter((p) => !text.includes(`{${p}}`))).toEqual([]);
  });
});
