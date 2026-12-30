// The ladder of coaches (spec 2026-12-30 coach ladder): how strongly each one plays. Pure logic.
// Strength is set by how deep a coach looks and how often it strays, never by seconds: the same coach must be as strong on a slow phone as on a fast one.
import type { Line } from './types.ts';
import { win } from './judge.ts';

export interface Strength {
  /** How many moves ahead the engine looks. */
  depth: number;
  /** Win chance (0 to 100) lost at which a move becomes about a third as likely as the best one. 0 = always the best move. */
  stray: number;
}

/** How many moves the engine must weigh. A coach that looks only a little ahead can also play a really bad one, so it weighs them all; for a deep one that would be slow (0.2 s a move on a computer) and useless. */
export const linesFor = (s: Strength): number => (s.stray <= 0 ? 1 : s.depth <= 3 ? 60 : 8);

/** The coach's move from the engine's lines, best first: the more a move loses, the rarer it is. */
export function coachMove(lines: Line[], s: Strength, rnd: () => number = Math.random): string {
  const pool = lines.filter(l => l.pv.length), top = pool[0];
  if (!top) throw new Error('coachMove: no lines');
  if (s.stray <= 0) return top.pv[0]!;
  const best = win(top), w = pool.map(l => Math.exp(-Math.max(0, best - win(l)) / s.stray));
  let x = rnd() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) { x -= w[i]!; if (x < 0) return pool[i]!.pv[0]!; }
  return top.pv[0]!;
}

/**
 * Coaches 1 to 8, weakest first. Measured on 30 December 2026 (spec): each one beats the one before it. No rating is given here,
 * and none may be shown, until people with known ratings have played them.
 */
export const COACHES: readonly Strength[] = [
  { depth: 1, stray: 60 },
  { depth: 1, stray: 20 },
  { depth: 1, stray: 7 },
  { depth: 2, stray: 2.5 },
  { depth: 2, stray: 1.2 },
  { depth: 3, stray: 0.8 },
  { depth: 4, stray: 0.7 },
  { depth: 6, stray: 0.7 }
];
