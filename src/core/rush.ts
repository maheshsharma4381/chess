// Puzzle Rush ("तेज़ पहेली"): three minutes, three lives, puzzles that get harder with each one solved.
// Pure rules only; the board run lives in play/session.ts.
import type { AppState } from './types.ts';

export const RUSH = { ms: 180_000, lives: 3, step: 60, near: 6 };

/** Difficulty of the first puzzle: easy wins first, kept between 500 and 1500. */
export const rushStart = (rating: number): number => Math.min(1500, Math.max(500, rating - 300));

/** Difficulty wanted after `solved` puzzles. */
export const rushTarget = (start: number, solved: number): number => start + RUSH.step * solved;

/** An unused puzzle among the closest few to the target; when all were used, any may come again. */
export function pickRush<T extends { id: string; rating: number }>(pool: T[], target: number, used: Set<string>, rnd: () => number): T | null {
  if (!pool.length) return null;
  const fresh = pool.filter(p => !used.has(p.id));
  const from = fresh.length ? fresh : pool;
  const near = [...from].sort((a, b) => Math.abs(a.rating - target) - Math.abs(b.rating - target)).slice(0, RUSH.near);
  return near[Math.min(near.length - 1, Math.floor(rnd() * near.length))] ?? null;
}

/** Save the run: the record and the count of runs. */
export function endRush(s: AppState, score: number): { best: number; prev: number; newBest: boolean } {
  const prev = s.rush.best;
  const newBest = score > prev;
  s.rush = { best: Math.max(prev, score), runs: s.rush.runs + 1 };
  return { best: s.rush.best, prev, newBest };
}
