// Free capture ("मुफ़्त का माल", spec 2026-12-27 fun games, section 4) and the stars of the timed and counted games.
import { Chess } from 'chess.js';
import type { Puzzle } from '../../play/session.ts';
import { uciMove } from '../judge.ts';

export const CAPTURE = { ms: 60_000, maxRating: 1200 };

/** Puzzles whose first learner move (moves[1], after the opponent's moves[0]) captures, rated at most 1200, easiest first. */
export function capturePool(list: Puzzle[]): Puzzle[] {
  return list.filter(p => {
    if (p.rating > CAPTURE.maxRating || p.moves.length < 2) return false;
    try {
      const g = new Chess(p.fen);
      g.move(uciMove(p.moves[0]!));
      return !!g.move(uciMove(p.moves[1]!)).captured;
    } catch { return false; }
  }).sort((a, b) => a.rating - b.rating);
}

/** Free capture: 8 or more right is 3 stars, 5 is 2, 2 is 1. */
export const captureStars = (score: number): 0 | 1 | 2 | 3 => (score >= 8 ? 3 : score >= 5 ? 2 : score >= 2 ? 1 : 0);

/** Save the king: at most one mistake is 3 stars, at most three is 2, else 1. */
export const kingStars = (mistakes: number): 1 | 2 | 3 => (mistakes <= 1 ? 3 : mistakes <= 3 ? 2 : 1);
