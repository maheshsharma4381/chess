// The coach test (spec 2026-12-30 coach ladder, step 2): people with known ratings play the ladder's coaches, so that each coach
// can be given a rating. Results stay on the phone until the tester sends them; no name is asked. Pure logic.
import { Chess } from 'chess.js';
import type { AppState, Color, Trial, TrialGame, TrialKind } from './types.ts';
import { COACHES } from './ladder.ts';

export const KINDS: TrialKind[] = ['fide', 'chesscom', 'lichess'];
/** Games asked of each tester. */
export const TRIAL_N = 6;

export const trialFor = (s: AppState): Trial => (s.trial ??= { kind: 'fide', games: [] });

/** A typed rating, or null when it cannot be one. */
export function readRating(x: string): number | null {
  const v = x.trim();
  return /^\d{3,4}$/.test(v) && Number(v) >= 100 && Number(v) <= 3300 ? Number(v) : null;
}

const last = COACHES.length - 1;
/** The coach to play next: first the one aimed nearest the tester's rating (600, 800, ... 2000), then one up after a win and one
 * down after a loss. Close games say the most about a coach's strength. */
export function suggest(t: Trial): number {
  const g = t.games.at(-1);
  const n = g ? g.n + (g.r === 'w' ? 1 : g.r === 'l' ? -1 : 0) : Math.round(((t.rating ?? 1200) - 600) / 200);
  return Math.max(0, Math.min(last, n));
}

/** White first, then in turns. */
export const trialSide = (s: AppState): Color => ((s.trial?.games.length ?? 0) % 2 ? 'b' : 'w');

/** `plies` are half-moves; the tester's own moves are kept, so that a game given up at once can be seen. */
export function recordTrial(s: AppState, n: number, side: Color, won: boolean | null, plies: number): void {
  const t = trialFor(s);
  delete t.game;
  t.games.push({ n, side, r: won === null ? 'd' : won ? 'w' : 'l', moves: side === 'w' ? Math.ceil(plies / 2) : Math.floor(plies / 2) });
}

/** Give up the unfinished test game: a loss. */
export function resignTrial(s: AppState): void {
  const g = s.trial?.game;
  if (g?.ladder === undefined) return;
  const c = new Chess();
  c.loadPgn(g.pgn);
  recordTrial(s, g.ladder, g.side, false, c.history().length);
}

const SIGN: Record<TrialGame['r'], string> = { w: '+', l: '-', d: '=' };
/** The results on one line, the same in every language: "T1 1650 fide 6w+23 7b-41" is coach 6, white, won in 23 moves, and so on. */
export const trialCode = (t: Trial): string => ['T1', t.rating, t.kind, ...t.games.map(g => `${g.n + 1}${g.side}${SIGN[g.r]}${g.moves}`)].join(' ');
