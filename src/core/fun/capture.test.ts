import { expect, test } from 'vitest';
import { capturePool, captureStars, kingStars, CAPTURE } from './capture.ts';
import type { Puzzle } from '../../play/session.ts';

const FEN = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 0 1';
const pz = (id: string, moves: string, rating: number): Puzzle => ({ id, fen: FEN, moves: moves.split(' '), rating, theme: 'hangingPiece' });

test('the capture pool keeps puzzles whose first answer captures, rated 1200 or less, easiest first', () => {
  // After a7a6 (the opponent's move in this fixture), Nf3xe5 takes a pawn; d2d3 is quiet.
  const a = pz('a', 'a7a6 f3e5', 900), quiet = pz('q', 'a7a6 d2d3', 800), hard = pz('h', 'a7a6 f3e5', 1300), b = pz('b', 'a7a6 f3e5', 700);
  expect(capturePool([a, quiet, hard, b]).map(p => p.id)).toEqual(['b', 'a']);
  expect(CAPTURE).toEqual({ ms: 60_000, maxRating: 1200 });
});

test('capture stars: 8 or more is 3, 5 is 2, 2 is 1, less is 0', () => {
  expect([captureStars(8), captureStars(5), captureStars(2), captureStars(1)]).toEqual([3, 2, 1, 0]);
});

test('save-the-king stars: at most one mistake is 3, three is 2, more is 1', () => {
  expect([kingStars(1), kingStars(3), kingStars(4)]).toEqual([3, 2, 1]);
});
