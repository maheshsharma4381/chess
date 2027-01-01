// The placement test (spec 2026-12-27 coaching room): six positions on first open, and where the learner starts from the number right.
import data from '../content/placement.json' with { type: 'json' };
import type { Puzzle } from '../play/session.ts';

type Row = [id: string, fen: string, moves: string[], rating: number, theme: string];
export const PLACEMENT: Puzzle[] = (data as Row[]).map(([id, fen, moves, rating, theme]) => ({ id, fen, moves, rating, theme }));

export interface Placement { start: number; level: number; talk: 'less' | 'normal'; pz: number }

/** Start stage, coach strength, how much the coach talks, and the first puzzle rating, from the answers. */
export function placementFrom(right: boolean[]): Placement {
  const n = right.filter(Boolean).length;
  if (n >= 6) return { start: 3, level: 3, talk: 'less', pz: 1300 };
  if (n >= 4) return { start: 2, level: 2, talk: 'normal', pz: 1050 };
  if (n >= 2) return { start: 1, level: 1, talk: 'normal', pz: 800 };
  return { start: 0, level: 0, talk: 'normal', pz: 600 };
}
