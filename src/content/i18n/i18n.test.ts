import { test, expect } from 'vitest';
import { DICTS, t, pick, fill, oblique } from './index.ts';
import { NAME_MAX } from '../../data/store.ts';

function shape(o: unknown, path = ''): string[] {
  if (Array.isArray(o)) return [`${path}[${o.length}]`, ...o.flatMap((x, i) => (typeof x === 'object' ? shape(x, `${path}.${i}`) : []))];
  if (o && typeof o === 'object') return Object.entries(o).flatMap(([k, v]) => shape(v, path ? `${path}.${k}` : k));
  return [path];
}
const placeholders = (o: unknown): string[] => [...new Set([...JSON.stringify(o).matchAll(/\{(\w+?)(?:_obl|_aa|_e|_ta)?\}/g)].map(m => m[1]!))].sort();

test('Hindi and English files have the same keys', () => {
  const hi = new Set(shape(DICTS.hi)), en = new Set(shape(DICTS.en));
  const lists = (s: Set<string>) => [...s].map(k => k.replace(/\[\d+\]$/, '[]'));
  expect([...new Set(lists(hi))].sort()).toEqual([...new Set(lists(en))].sort());
});

test('every key uses the same placeholders in both languages', () => {
  const walk = (a: unknown, b: unknown, p: string) => {
    if (typeof a === 'string') { expect(placeholders(a), p).toEqual(placeholders(b)); return; }
    if (a && typeof a === 'object') for (const k of Object.keys(a)) {
      const x = (a as Record<string, unknown>)[k], y = (b as Record<string, unknown>)[k];
      if (Array.isArray(x) && typeof x[0] === 'string') expect(new Set(placeholders(x)), p + k).toEqual(new Set(placeholders(y)));
      else walk(x, y, p + k + '.');
    }
  };
  walk(DICTS.en, DICTS.hi, '');
});

test('the suggested nicknames fit the name box', () => {
  for (const d of [DICTS.hi, DICTS.en]) {
    const names = (d.ui as { funNames: string[] }).funNames;
    expect(names.length).toBeGreaterThanOrEqual(8);
    for (const n of names) expect(n.length, n).toBeLessThanOrEqual(NAME_MAX);
  }
});

test('plural forms and placeholders', () => {
  expect(t('en', 'ui.fixN', { n: 1 })).toBe('1 move to play again');
  expect(t('en', 'ui.fixN', { n: 3 })).toBe('3 moves to play again');
  expect(t('en', 'ui.slips', { n: 0 })).toBe('Not one mistake');
  expect(t('hi', 'ui.fixN', { n: 2 })).toBe('2 चालें दोबारा खेलनी हैं');
  expect(t('en', 'ui.missing.key')).toBe('ui.missing.key');
});

test('Hindi oblique forms before को', () => {
  expect(oblique('प्यादा')).toBe('प्यादे');
  expect(oblique('घोड़ा')).toBe('घोड़े');
  expect(oblique('रूक')).toBe('रूक');
  expect(fill('अपने {piece_obl} को देखो', { piece: 'घोड़ा' })).toBe('अपने घोड़े को देखो');
});

test('Hindi agreement follows the piece', () => {
  expect(fill('आपक{piece_aa} {piece} सक{piece_ta} है, अपन{piece_e} {piece_obl} को', { piece: 'क्वीन' })).toBe('आपकी क्वीन सकती है, अपनी क्वीन को');
  expect(fill('आपक{piece_aa} {piece} सक{piece_ta} है, अपन{piece_e} {piece_obl} को', { piece: 'घोड़ा' })).toBe('आपका घोड़ा सकता है, अपने घोड़े को');
});

test('Hindi review lines use the oblique form of a piece before a postposition', () => {
  const hi = DICTS.hi as { facts: Record<string, unknown>; review: { side?: unknown } };
  const lines = JSON.stringify([...['winsMaterial', 'makesFork', 'givesMate', 'stopsThreat'].map(id => hi.facts[id]), hi.review.side ?? {}]);
  expect(lines.match(/\{(?:piece|by|target|pinned|behind)\} (?:का|की|के|को|पर|से|ने|में)(?![\u0900-\u097F])/g)).toBeNull();
});

test('pick never repeats the same wording twice in a row', () => {
  let prev = '';
  for (let i = 0; i < 30; i++) { const s = pick('en', 'coach.fixed', {}, () => 0); expect(s).not.toBe(prev); prev = s; }
});
