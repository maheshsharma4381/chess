// The mistake notebook (spec 2026-12-27, section 8): each saved mistake with its moves, its part of the game and
// when the coach asks it again.
import { Chess } from 'chess.js';
import type { AppState, GamePhase } from './types.ts';
import { phase } from './judge.ts';

export interface NotebookRow {
  fen: string;
  /** The moves as move names, for the text. */
  played: string;
  best: string;
  /** The same moves as squares, for the arrows. */
  playedSq: [string, string];
  bestSq: [string, string];
  part: GamePhase;
  due: boolean;
  /** Days until it comes back; 0 when due. */
  inDays: number;
  /** Right answers so far, of five. */
  box: number;
}

/** A move from..to in the position as a move name; the squares when it cannot be played there. */
function san(fen: string, [from, to]: [string, string]): string {
  try { return new Chess(fen).move({ from, to, promotion: 'q' }).san; } catch { return `${from}-${to}`; }
}

/** How many half-moves into the game the position is, from its move number. */
function ply(fen: string): number {
  const [, turn, , , , n] = fen.split(' ');
  return (Number(n) - 1 || 0) * 2 + (turn === 'b' ? 1 : 0);
}

/** Due mistakes first, then by days left. */
export function notebookRows(s: AppState, d: number): NotebookRow[] {
  return s.slips.map(m => ({
    fen: m.fen, played: san(m.fen, m.played), best: san(m.fen, m.best), playedSq: m.played, bestSq: m.best,
    part: phase(m.fen, ply(m.fen)), due: m.due <= d, inDays: Math.max(0, m.due - d), box: m.box
  })).sort((a, b) => a.inDays - b.inDays);
}
