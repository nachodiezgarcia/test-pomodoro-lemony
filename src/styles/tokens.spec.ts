import { describe, expect, it } from 'vitest';
import tokens from '../../docs/design-tokens.json';
import css from './tokens.css?raw';

type Json = { [k: string]: unknown };
type TokenValue = string | number | string[];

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

function cssText(value: TokenValue): string {
  if (Array.isArray(value)) return value.map((f) => (f.includes(' ') ? `"${f}"` : f)).join(', ');
  return String(value);
}

/** Every token of a tier as [css custom property, expected value]. */
function flatten(node: Json, path: string[] = []): [string, string][] {
  if ('$value' in node) return [[`--${path.join('-')}`, cssText(resolve(node.$value as TokenValue))]];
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
