// Finding the learner's level from three real games with the coach, then the plan (spec 2027-01-01 first games).
// The coach gets stronger after a win and easier after a loss. No help while it lasts, so the games show the learner's own play.
import type { AppState } from './types.ts';
import type { Result } from '../play/session.ts';
import { gameById } from './games.ts';
import { COACH_RATING, START_RATING } from './rating.ts';

export const CHECK_N = 3;
/** Medium: the first game's coach. */
const FIRST = 1;

export const checking = (s: AppState): boolean => !!s.check && !s.check.end;

/** "Not a beginner": the profile is ready, and Home shows the games instead of a class until the plan is taken. */
export function startCheck(s: AppState): void {
  s.check = { games: [] };
  s.start = 1; s.level = FIRST; s.talk = 'normal'; s.noHelp = true; s.ready = true;
  if (!s.rating.games) s.rating.value = START_RATING[FIRST]!;
  delete s.cls;
}

/** Back to the question, while no game has been played. */
export function leaveCheck(s: AppState): void {
  delete s.check;
  s.noHelp = false; s.ready = false; s.game = null;
}

/** A finished coach game counts; the next coach is one step stronger after a win, one easier after a loss. */
export function takeGame(s: AppState, r: Result): void {
  const c = s.check;
  if (!c || c.end || c.games.length >= CHECK_N || r.kind !== 'game' || r.id || r.ladder || r.trial || !r.gameId) return;
  const g = gameById(s, r.gameId);
  if (!g || typeof g.opp !== 'number') return;
  const score = r.won === null ? 0.5 : r.won ? 1 : 0;
  c.games.push({ id: g.id, opp: g.opp, score });
  if (score !== 0.5) s.level = Math.max(0, Math.min(3, g.opp + (score ? 1 : -1))) as AppState['level'];
}

/**
 * Where the path starts after these games: the mean of the coach's strength, a win counting above it and a loss below.
 * The limits are our own first guess until rated players have tried them, so no number is shown to the learner.
 */
export function startFrom(games: { opp: number; score: number }[]): number {
  const mean = games.reduce((a, g) => a + COACH_RATING[g.opp]! + 400 * (g.score - 0.5), 0) / games.length;
  return mean < 650 ? 1 : mean < 1000 ? 2 : mean < 1350 ? 3 : 4;
}

/** The plan is taken: classes begin at that level, with help again, against the coach the games led to. */
export function endCheck(s: AppState, now = Date.now()): void {
  const c = s.check;
  if (!c || !c.games.length) return;
  c.end = now;
  s.start = startFrom(c.games);
  s.noHelp = false;
  delete s.cls;
}
