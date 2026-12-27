import { describe, expect, test } from 'vitest';
import { PAWN_LEVELS, pawnEnd, pawnReply, pawnStart, pawnWinner } from './pawns.ts';

/** A small seeded generator for repeatable "random" picks. */
const seeded = (seed: number) => { let a = seed; return () => ((a = (a * 16807) % 2147483647) / 2147483647); };

describe('pawn race rules', () => {
  test('level 1 starts with three pawns each on c, d and e', () => {
    expect(pawnStart(1)).toBe('8/2ppp3/8/8/8/8/2PPP3/8 w - - 0 1');
    expect(PAWN_LEVELS.map(l => l.files)).toEqual(['cde', 'bcdef', 'abcdefgh']);
  });
  test('a promoted pawn wins', () => {
    expect(pawnWinner('3Q4/8/8/8/8/8/1p6/8 b - - 0 1')).toBe('w');
  });
  test('taking every enemy pawn wins', () => {
    expect(pawnWinner('8/8/8/8/8/8/2P5/8 b - - 0 1')).toBe('w');
  });
  test('a side with no legal move loses', () => {
    expect(pawnWinner('8/8/8/8/8/2p5/2P5/8 w - - 0 1')).toBe('b');
  });
  test('pawnEnd says how the race ended, so the coach names the real reason', () => {
    expect(pawnEnd('3Q4/8/8/8/8/8/1p6/8 b - - 0 1')).toEqual({ winner: 'w', how: 'promote' });
    expect(pawnEnd('8/8/8/8/8/8/1p6/3q4 w - - 0 1')).toEqual({ winner: 'b', how: 'promote' });
    expect(pawnEnd('8/8/8/8/8/8/2P5/8 b - - 0 1')).toEqual({ winner: 'w', how: 'taken' });
    expect(pawnEnd('8/8/8/8/8/2p5/2P5/8 w - - 0 1')).toEqual({ winner: 'b', how: 'stuck' });
    expect(pawnEnd(pawnStart(1))).toBeNull();
  });
  test('the start of a race has no winner', () => {
    expect(pawnWinner(pawnStart(3))).toBeNull();
  });
});

describe('pawn race opponent', () => {
  test('takes a free promotion', () => {
    expect(pawnReply('8/8/8/8/8/8/1p4P1/8 b - - 0 1', 2, 0, () => 0)).toBe('b2b1q');
  });
  test('level 1 never misses a win, whatever the random pick', () => {
    for (let k = 1; k <= 20; k++) expect(pawnReply('8/8/8/2p5/1P6/8/8/8 b - - 0 1', 2, 60, seeded(k))).toBe('c5b4');
  });
  test('level 3 answers the full race in time', () => {
    const t = performance.now();
    pawnReply(pawnStart(3), PAWN_LEVELS[2]!.depth, 0, Math.random);
    expect(performance.now() - t).toBeLessThan(1500);
  });
});
