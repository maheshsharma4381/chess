import { test, expect } from 'vitest';
import { explain, spokenMove, factText } from './explain.ts';
import { facts, type Fact } from './facts.ts';
import { DICTS } from '../content/i18n/index.ts';

const hang = facts({ fen: '4k3/8/8/3q4/8/8/8/R3K3 w - - 0 1', move: 'a1a5', before: [{ cp: 0, pv: ['a1a8'] }], after: [{ cp: 900, pv: ['d5a5'] }] });

test('the most important fact is explained, in two sentences at most', () => {
  const e = explain(hang, 'en', 'say');
  expect(e.fact?.id).toBe('hangs');
  expect(e.text).toMatch(/rook on a5/);
  expect(e.text.split(/[.?!]\s/).length).toBeLessThanOrEqual(2);
});

test('every template in every language is at most two sentences and has at least three wordings', () => {
  for (const lang of ['en', 'hi'] as const) {
    const fs = DICTS[lang].facts as Record<string, { say: string[]; ask: string[] }>;
    for (const [id, v] of Object.entries(fs)) {
      expect(v.say.length, `${lang} ${id}`).toBeGreaterThanOrEqual(3);
      expect(v.ask.length, `${lang} ${id}`).toBeGreaterThanOrEqual(3);
      for (const s of v.say) expect(s.split(/[.?!।]\s/).filter(Boolean).length, `${lang} ${id}: ${s}`).toBeLessThanOrEqual(2);
    }
  }
});

test('with no fact the coach says so honestly and never invents a reason', () => {
  const only: Fact[] = [{ id: 'bestMove', priority: 10, vars: { san: 'Nf3', piece: 'n', from: 'g1', to: 'f3' } }];
  const texts = new Set<string>();
  for (let i = 0; i < 6; i++) texts.add(explain(only, 'en', 'say').text);
  expect([...texts].some(s => s === 'The computer prefers knight to f3. Compare where each move puts your pieces.')).toBe(true);
  expect(explain([], 'en', 'say').text).toMatch(/I can help with this position/);
});

test('danger slips prefer the threat over the best move', () => {
  const fs: Fact[] = [
    { id: 'threat', priority: 20, vars: { san: 'Qxa5', piece: 'q', from: 'd5', to: 'a5' } },
    { id: 'bestMove', priority: 10, vars: { san: 'Ra8+', piece: 'r', from: 'a1', to: 'a8' } }
  ];
  expect(explain(fs, 'en', 'say', 'threat').fact?.id).toBe('threat');
  expect(explain(fs, 'en', 'say', 'bestMove').fact?.id).toBe('bestMove');
});

test('moves are spoken as words', () => {
  expect(spokenMove('Nf3', 'en')).toBe('knight to f3');
  expect(spokenMove('exd5', 'en')).toBe('pawn takes on d5');
  expect(spokenMove('O-O', 'en')).toBe('castle on the king side');
  expect(spokenMove('e8=Q+', 'en')).toBe('pawn to e8 and becomes a queen');
  expect(spokenMove('Nf3', 'hi')).toBe('घोड़ा f3 पर');
  // A move is named, not ordered: no तुम imperative (AGENTS: polite Hindi).
  expect(spokenMove('Qxa5+', 'hi')).toBe('क्वीन से a5 पर मारना');
  expect(spokenMove('e8=Q', 'hi')).toBe('प्यादा e8 पर, और क्वीन बनाना');
  expect(spokenMove('O-O-O', 'hi')).toBe('बड़ा कैसल');
});

test('Hindi wording agrees with a feminine piece', () => {
  const f: Fact = { id: 'hangs', priority: 90, vars: { piece: 'q', sq: 'd4' } };
  const texts = new Set<string>();
  for (let i = 0; i < 6; i++) texts.add(factText(f, 'hi', 'say'));
  for (const s of texts) { expect(s).toContain('आपकी क्वीन'); expect(s).not.toContain('आपका क्वीन'); }
});
