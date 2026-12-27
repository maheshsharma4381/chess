import { describe, expect, test } from 'vitest';
import { Chess } from 'chess.js';
import { kingRound, kingWays, wayOf } from './king.ts';

describe('the three ways out of check', () => {
  const fen = '4k3/8/8/8/8/8/3B4/r3K3 w - - 0 1';
  test('a king step is "move", a piece between is "block"', () => {
    expect(wayOf(fen, 'e1e2')).toContain('move');
    expect(wayOf(fen, 'd2c1')).toEqual(['block']);
    expect(kingWays(fen)).toEqual(expect.arrayContaining(['move', 'block']));
  });
  test('the king taking the checking piece is both "move" and "capture"', () => {
    expect(wayOf('4k3/8/8/8/8/8/8/3rK3 w - - 0 1', 'e1d1')).toEqual(['move', 'capture']);
  });
});

describe('save-the-king rounds', () => {
  test('ten legal check positions, the asked way always possible, each way at least twice', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const r = kingRound(seed);
      expect(r).toHaveLength(10);
      for (const t of r) {
        const g = new Chess(t.fen);
        expect(g.turn()).toBe('w');
        expect(g.inCheck(), t.fen).toBe(true);
        expect(kingWays(t.fen), t.fen).toContain(t.way);
      }
      for (const w of ['move', 'block', 'capture']) expect(r.filter(t => t.way === w).length, `${seed} ${w}`).toBeGreaterThanOrEqual(2);
    }
  });
  test('the same seed gives the same round', () => {
    expect(kingRound(7)).toEqual(kingRound(7));
  });
});
