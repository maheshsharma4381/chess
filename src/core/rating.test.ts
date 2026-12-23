import { test, expect } from 'vitest';
import { helpFactor, rateGame } from './rating.ts';
import type { GameRating } from './types.ts';

test('equal ratings, a win with no help gains K/2', () => {
  const r = { value: 900, games: 0, history: [] };
  expect(rateGame(r, 900, 1, 0, 5)).toEqual({ value: 920, delta: 20, helped: false });
  expect(r).toMatchObject({ value: 920, games: 1, history: [{ d: 5, r: 920 }] });
});
test('K is 24 after 20 rated games', () => {
  const r = { value: 900, games: 20, history: [] };
  expect(rateGame(r, 900, 1, 0, 1).delta).toBe(12);
});
test('help lowers gains but never below 40%, and never changes losses', () => {
  expect(helpFactor(0)).toBe(1); expect(helpFactor(2.5)).toBeCloseTo(0.75); expect(helpFactor(9)).toBe(0.4);
  const a = { value: 900, games: 0, history: [] };
  expect(rateGame(a, 900, 1, 3, 1)).toEqual({ value: 914, delta: 14, helped: true });
  const b = { value: 900, games: 0, history: [] };
  expect(rateGame(b, 900, 0, 6, 1).delta).toBe(-20);
});
test('a draw against a stronger coach still gains; rating floor is 100', () => {
  expect(rateGame({ value: 600, games: 0, history: [] }, 1200, 0.5, 0, 1).delta).toBeGreaterThan(0);
  const low = { value: 101, games: 0, history: [] };
  expect(rateGame(low, 600, 0, 0, 1).value).toBe(100);
});
test('history keeps the last 60 points', () => {
  const r: GameRating = { value: 900, games: 0, history: [] };
  for (let i = 0; i < 70; i++) rateGame(r, 900, 0.5, 0, i);
  expect(r.history).toHaveLength(60); expect(r.history[0]!.d).toBe(10);
});
