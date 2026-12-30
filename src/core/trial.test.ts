import { describe, expect, test } from 'vitest';
import { fresh } from './srs.ts';
import { readRating, recordTrial, resignTrial, suggest, trialCode, trialFor, trialSide } from './trial.ts';

describe('the coach test', () => {
  test('a rating is three or four digits between 100 and 3300', () => {
    expect(['1650', ' 900 ', '99', '3400', '16a', '', '16.5', '0099'].map(readRating)).toEqual([1650, 900, null, null, null, null, null, null]);
  });
  test('it starts near the rating, then goes one up after a win and one down after a loss, within the eight', () => {
    const s = fresh(), t = trialFor(s);
    expect([400, 1000, 1650, 2000, 2700].map(rating => suggest({ ...t, rating }))).toEqual([0, 2, 5, 7, 7]);
    recordTrial(s, 5, 'w', true, 40); expect(suggest(t)).toBe(6);
    recordTrial(s, 6, 'b', null, 40); expect(suggest(t)).toBe(6);
    recordTrial(s, 6, 'w', false, 40); expect(suggest(t)).toBe(5);
    recordTrial(s, 7, 'w', true, 40); expect(suggest(t)).toBe(7);
    recordTrial(s, 0, 'w', false, 40); expect(suggest(t)).toBe(0);
  });
  test('the colours take turns, and the code holds coach, colour, result and own moves', () => {
    const s = fresh(), t = trialFor(s); t.rating = 1650;
    expect(trialSide(s)).toBe('w'); recordTrial(s, 5, 'w', true, 45);
    expect(trialSide(s)).toBe('b'); recordTrial(s, 6, 'b', false, 81); recordTrial(s, 5, 'w', null, 60);
    expect(trialCode(t)).toBe('T1 1650 fide 6w+23 7b-40 6w=30');
  });
  test('giving up is a loss, once', () => {
    const s = fresh(); trialFor(s).game = { pgn: '1. e4 e5 2. Nf3 Nc6', side: 'w', ladder: 3 };
    resignTrial(s); resignTrial(s);
    expect(s.trial).toEqual({ kind: 'fide', games: [{ n: 3, side: 'w', r: 'l', moves: 2 }] });
  });
});
