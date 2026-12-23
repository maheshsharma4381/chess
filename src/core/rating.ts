// The learner's game rating against the coach (Elo). Help during a game cuts the points gained, never the points lost.
import type { GameRating } from './types.ts';

/** Coach rating for strength 0..3: Easy, Medium, Hard, Full. */
export const COACH_RATING = [600, 900, 1200, 1600];
/** Starting rating for each welcome answer; the 4th is expert. */
export const START_RATING = [400, 600, 800, 1000];
const FLOOR = 100;
const KEEP = 60;

export const helpFactor = (helps: number): number => Math.max(0.4, 1 - 0.1 * helps);

export interface RatingChange { value: number; delta: number; helped: boolean }

/** Count one rated game played on day `d`; changes `r` in place. */
export function rateGame(r: GameRating, opp: number, score: 0 | 0.5 | 1, helps: number, d: number): RatingChange {
  const gain = score - 1 / (1 + 10 ** ((opp - r.value) / 400));
  const cut = gain > 0 ? helpFactor(helps) : 1;
  const value = Math.max(FLOOR, r.value + Math.round((r.games < 20 ? 40 : 24) * gain * cut));
  const delta = value - r.value;
  r.value = value;
  r.games++;
  r.history.push({ d, r: value });
  if (r.history.length > KEEP) r.history.shift();
  return { value, delta, helped: cut < 1 };
}
