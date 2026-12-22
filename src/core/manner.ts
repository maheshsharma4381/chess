// Adapting to the learner (PRD 8.8). Looks only at how this game is going; never names a feeling.
// Lives in memory for one game and is never saved, synced or reported.
import type { FactId } from './facts.ts';

export type Manner = 'slow_down' | 'show_differently' | 'encourage' | 'offer_hint' | 'ease' | 'break' | 'stretch';

/** Order when several fire together: the learner's words first (handled by `words`), then this list. */
export const ORDER: Manner[] = ['encourage', 'show_differently', 'slow_down', 'offer_hint', 'break', 'stretch'];
export const COOLDOWN_MOVES = 5;
export const FAST_MS = 2000;
export const IDLE_MS = 60_000;
export const BREAK_MS = 30 * 60_000;

export interface MoveSignal {
  /** Time the learner took for this move. */
  ms: number;
  slip: boolean;
  /** Lesson moves (following an arrow) and recaptures do not count as rushing. */
  lesson?: boolean;
  recapture?: boolean;
  fact?: FactId | null;
  /** SAN of the move, to praise a real good move later. */
  san?: string;
  great?: boolean;
}

export interface MannerState {
  moves: MoveSignal[];
  facts: Partial<Record<FactId, number>>;
  lastChange: number | null;
  startedAt: number;
  breakDone: boolean;
  hintOfferedAt: number | null;
}

export const fresh = (now = Date.now()): MannerState => ({ moves: [], facts: {}, lastChange: null, startedAt: now, breakDone: false, hintOfferedAt: null });

const cooled = (s: MannerState) => s.lastChange == null || s.moves.length - s.lastChange >= COOLDOWN_MOVES;

function fire(s: MannerState, m: Manner): Manner { s.lastChange = s.moves.length; return m; }

/** Call after each learner move (first tries only). Returns at most one change of manner. */
export function onMove(s: MannerState, sig: MoveSignal, now = Date.now()): Manner | null {
  s.moves.push(sig);
  if (sig.fact) s.facts[sig.fact] = (s.facts[sig.fact] || 0) + 1;
  const n = s.moves.length, last = (k: number) => s.moves.slice(-k);
  const fired = new Set<Manner>();
  if (last(4).filter(x => x.slip).length >= 3 && n >= 3) fired.add('encourage');
  if (sig.fact && s.facts[sig.fact] === 2) fired.add('show_differently');
  const three = last(3).filter(x => !x.lesson && !x.recapture);
  if (three.length === 3 && n >= 3 && three.every(x => x.ms < FAST_MS) && three.some(x => x.slip)) fired.add('slow_down');
  if (!s.breakDone && now - s.startedAt >= BREAK_MS) fired.add('break');
  const five = last(5);
  if (five.length === 5 && five.every(x => !x.slip && !x.lesson)) fired.add('stretch');
  if (!fired.size || !cooled(s)) return null;
  const m = ORDER.find(x => fired.has(x))!;
  if (m === 'break') s.breakDone = true;
  return fire(s, m);
}

/** Call while waiting for the learner. Offers a hint once per position after 60 s. */
export function onIdle(s: MannerState, idleMs: number): Manner | null {
  if (idleMs < IDLE_MS || s.hintOfferedAt === s.moves.length || !cooled(s)) return null;
  s.hintOfferedAt = s.moves.length;
  return fire(s, 'offer_hint');
}

/** The learner's own words ("I can't do it") come first and are always answered. */
export function words(s: MannerState): Manner { return fire(s, 'ease'); }

/** A good move already played, to point back to when encouraging. Only real good moves. */
export const goodMove = (s: MannerState): string | null => [...s.moves].reverse().find(x => x.great && x.san)?.san ?? null;
