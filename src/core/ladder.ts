// The ladder of coaches (spec 2026-12-30 coach ladder): how strongly each one plays. Pure logic.
// Strength is set by how deep a coach looks and how often it strays, never by seconds: the same coach must be as strong on a slow phone as on a fast one.
import type { AppState, Color, Ladder, Line, Worst } from './types.ts';
import { win } from './judge.ts';
import { addGame, newGameId } from './games.ts';
import { countGame, today } from './srs.ts';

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

/** Coaches that can be played; the ones above wait for the deeper lessons (spec, "The gap in teaching"). */
export const OPEN = 5;
/** A coach is beaten by NEED wins in the last OF games. */
export const NEED = 3, OF = 5;
/** The lesson that helps most against each open coach. The reviewing chess coach checks this list. */
export const COACH_LESSON = ['checkmate', 'values', 'fork', 'pin', 'sacrifice'];

const EMPTY: Readonly<Ladder> = { won: [], last: '', n: 0 };
/** For reading only: nothing is stored until a ladder game is played. */
export const ladderOf = (s: AppState): Readonly<Ladder> => s.ladder ?? EMPTY;
export const ladderFor = (s: AppState): Ladder => (s.ladder ??= { won: [], last: '', n: 0 });

export type CoachState = 'won' | 'now' | 'later' | 'soon';
export function coachState(s: AppState, n: number): CoachState {
  const up = ladderOf(s).won.length;
  return n < up ? 'won' : n >= OPEN ? 'soon' : n === up ? 'now' : 'later';
}
export const winsIn = (last: string): number => [...last].filter(x => x === 'w').length;
/** The learner's colour in the next ladder game: white first, then in turns. */
export const nextSide = (s: AppState): Color => (ladderOf(s).n % 2 ? 'b' : 'w');

/** `last` is what the dots show after this game; `counted` is false in a game against a coach already beaten. */
export interface LadderResult { n: number; counted: boolean; passed: boolean; last: string; worst?: Worst }

/** A ladder game is over: count it, and open the next coach after three wins in the last five. */
export function recordLadder(s: AppState, n: number, won: boolean | null, worst?: Worst, d = today()): LadderResult {
  const L = ladderFor(s), counted = coachState(s, n) === 'now';
  delete L.game;
  L.n++;
  if (won) delete L.lost;
  else if (won === false) { if (worst) L.lost = worst; else delete L.lost; }
  if (!counted) return { n, counted, passed: false, last: '', worst };
  const last = L.last = (L.last + (won === null ? 'd' : won ? 'w' : 'l')).slice(-OF);
  const passed = winsIn(last) >= NEED;
  if (passed) { L.won.push(d); L.last = ''; }
  return { n, counted, passed, last, worst };
}

/** Give up the unfinished ladder game: a loss like any other, kept for review. Null when there is none. */
export function resignLadder(s: AppState, d = today()): LadderResult | null {
  const g = s.ladder?.game;
  if (g?.ladder === undefined) return null;
  addGame(s, { id: newGameId(), date: d, at: Date.now(), pgn: g.pgn, side: g.side, opp: 'ladder', ladder: g.ladder, result: g.side === 'w' ? 'b' : 'w', attempts: [] });
  countGame(s, d);
  return recordLadder(s, g.ladder, false, g.worst, d);
}
