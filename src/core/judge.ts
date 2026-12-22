// Judging moves and choosing the coach's reply (PRD 8.1, 8.6). Pure logic.
import { Chess } from 'chess.js';
import type { Line, GamePhase } from './types.ts';

/** Win chance 0..100 for the side to move. */
export const win = (s: { cp?: number; mate?: number; pv?: string[] }): number =>
  s.mate != null ? (s.mate > 0 ? 100 : 0) : 100 / (1 + Math.exp(-0.00368208 * (s.cp ?? 0)));

export type Verdict = 'great' | 'ok' | 'missed' | 'danger';
export interface Judgement { kind: Verdict; loss: number; now: number; best: number }

export const SLIP_LOSS = 12;

/**
 * @param before engine lines for the learner's position (learner to move)
 * @param uci the learner's move
 * @param after engine lines after the move (opponent to move, opponent's view); null when the move was the best one
 */
export function judge(before: Line[], uci: string, after: Line[] | null): Judgement {
  const top = before[0];
  if (!top) return { kind: 'ok', loss: 0, now: 50, best: 50 };
  const best = win(top);
  const isBest = top.pv[0] === uci;
  const reply = after?.[0];
  const now = isBest || !reply ? best : 100 - win(reply);
  const loss = Math.max(0, best - now);
  const second = before[1];
  const only = isBest && !!second && best - win(second) >= 15;
  const kind: Verdict = loss < SLIP_LOSS ? (only ? 'great' : 'ok') : now >= 55 ? 'missed' : 'danger';
  return { kind, loss, now, best };
}

/** Allowed loss of win chance for strength levels 0..3 (PRD 8.6: 25, 12, 5, 0). */
export const ROOM = [25, 12, 5, 0] as const;

export function pickReply(lines: Line[], level: number, rnd: () => number = Math.random): string {
  const pool = lines.slice(0, 8).filter(l => l.pv.length);
  const top = pool[0];
  if (!top) throw new Error('pickReply: no lines');
  const lvl = Math.max(0, Math.min(3, Math.round(level)));
  if (lvl >= 3) return top.pv[0]!;
  if (top.mate === 1 && lvl >= 1) return top.pv[0]!;
  const room = ROOM[lvl]!, best = win(top);
  const ok = pool.filter(l => best - win(l) <= room);
  return ok[Math.min(ok.length - 1, Math.floor(rnd() * ok.length))]!.pv[0]!;
}

const VAL: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

/** Opening for the first 18 plies, endgame when little material is left. */
export function phase(fen: string, ply: number): GamePhase {
  const pieces = (fen.split(' ')[0] ?? '').replace(/[^nbrqNBRQ]/g, '').toLowerCase();
  if ([...pieces].reduce((a, c) => a + (VAL[c] ?? 0), 0) <= 26) return 'endgame';
  return ply < 18 ? 'opening' : 'middlegame';
}

export const uciMove = (u: string) => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined });

export function toSan(fen: string, pv: string[], max = 6): string[] {
  const g = new Chess(fen), out: string[] = [];
  for (const u of pv.slice(0, max)) {
    try { out.push(g.move(uciMove(u)).san); } catch { break; }
  }
  return out;
}

/** Make a Chess instance that tolerates lesson boards without kings (PRD 13 trap 1). */
export function board(fen?: string): Chess {
  if (!fen) return new Chess();
  try { return new Chess(fen); } catch { return new Chess(fen, { skipValidation: true }); }
}
