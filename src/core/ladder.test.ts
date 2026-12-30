import { describe, expect, test } from 'vitest';
import { COACHES, coachMove, linesFor } from './ladder.ts';
import type { Line } from './types.ts';

const L = (cp: number, u: string): Line => ({ cp, pv: [u] });
const lines = [L(100, 'good'), L(60, 'fair'), L(-500, 'awful')];
/** How often each move comes, over evenly spread draws. */
const share = (stray: number, u: string) => Array.from({ length: 1000 }, (_, i) => coachMove(lines, { depth: 1, stray }, () => (i + 0.5) / 1000)).filter(x => x === u).length / 1000;

describe('coachMove', () => {
  test('stray 0 is always the best move', () => { expect(share(0, 'good')).toBe(1); });
  test('the better the move, the more often it comes, and a stricter coach strays less', () => {
    for (const s of [60, 20, 7, 1]) { expect(share(s, 'good')).toBeGreaterThan(share(s, 'fair')); expect(share(s, 'fair')).toBeGreaterThanOrEqual(share(s, 'awful')); }
    expect(share(60, 'awful')).toBeGreaterThan(0.1);
    expect(share(1, 'awful')).toBe(0);
    expect(share(1, 'good')).toBeGreaterThan(share(20, 'good'));
  });
  test('a missed mate counts as a big loss', () => {
    expect(coachMove([{ mate: 1, pv: ['mate'] }, L(0, 'other')], { depth: 1, stray: 1 }, () => 0.999)).toBe('mate');
  });
  test('no lines is an error, a draw at the very end still gives a move', () => {
    expect(() => coachMove([], COACHES[0]!)).toThrow();
    expect(['good', 'fair', 'awful']).toContain(coachMove(lines, COACHES[0]!, () => 1));
  });
});

describe('COACHES', () => {
  test('eight, each looking at least as far as the one before and straying no more', () => {
    expect(COACHES).toHaveLength(8);
    COACHES.slice(1).forEach((c, i) => { const p = COACHES[i]!; expect(c.depth).toBeGreaterThanOrEqual(p.depth); expect(c.stray).toBeLessThanOrEqual(p.stray); });
    expect(new Set(COACHES.map(c => `${c.depth}:${c.stray}`)).size).toBe(8);
  });
  test('only the ones that look a little ahead weigh every move', () => {
    expect(COACHES.map(linesFor)).toEqual([60, 60, 60, 60, 60, 60, 8, 8]);
    expect(linesFor({ depth: 9, stray: 0 })).toBe(1);
  });
});
