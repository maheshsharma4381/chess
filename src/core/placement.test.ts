import { test, expect } from 'vitest';
import { Chess } from 'chess.js';
import { placementFrom, PLACEMENT } from './placement.ts';
import { uciMove } from './judge.ts';

const n = (k: number) => Array.from({ length: 6 }, (_, i) => i < k);

test('the placement table', () => {
  expect(placementFrom(n(0))).toEqual({ start: 0, level: 0, talk: 'normal', pz: 600 });
  expect(placementFrom(n(1))).toEqual({ start: 0, level: 0, talk: 'normal', pz: 600 });
  expect(placementFrom(n(2))).toEqual({ start: 1, level: 1, talk: 'normal', pz: 800 });
  expect(placementFrom(n(3))).toEqual({ start: 1, level: 1, talk: 'normal', pz: 800 });
  expect(placementFrom(n(4))).toEqual({ start: 2, level: 2, talk: 'normal', pz: 1050 });
  expect(placementFrom(n(5))).toEqual({ start: 2, level: 2, talk: 'normal', pz: 1050 });
  expect(placementFrom(n(6))).toEqual({ start: 2, level: 3, talk: 'less', pz: 1300 });
});
test('only the number right counts, not which', () => {
  expect(placementFrom([false, false, false, false, true, true])).toEqual(placementFrom(n(2)));
});
test('six positions, rising, each an opponent move then one legal learner move', () => {
  expect(PLACEMENT).toHaveLength(6);
  expect(PLACEMENT.map(p => p.theme)).toEqual(['mateIn1', 'hangingPiece', 'fork', 'backRankMate', 'pin', 'pawnEndgame']);
  for (let i = 1; i < 6; i++) expect(PLACEMENT[i]!.rating).toBeGreaterThan(PLACEMENT[i - 1]!.rating);
  for (const p of PLACEMENT) {
    expect(p.moves).toHaveLength(2);
    const g = new Chess(p.fen);
    expect(g.move(uciMove(p.moves[0]!))).toBeTruthy();
    expect(g.move(uciMove(p.moves[1]!))).toBeTruthy();
  }
});
