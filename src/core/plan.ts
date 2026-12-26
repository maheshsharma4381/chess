// Today's plan on Home: a lesson, a practice and a short game, and the coach line above them.
// The line states only computed facts: a reviewed weakness, a due count or the plan's progress.

import type { AppState } from './types.ts';
import type { FactId } from './facts.ts';
import { nextLesson, due } from './srs.ts';
import { buildReview } from './review.ts';

/** Estimated minutes per step, shown as "about". */
export const MINUTES = { lesson: 3, practice: 2, game: 5 } as const;
/** The game step is done after this many of the learner's own moves today. */
export const GAME_MOVES = 10;

export type PlanStep =
  | { kind: 'lesson'; id: string; done: boolean; minutes: number }
  | { kind: 'practice'; via: 'fix'; n: number; done: boolean; minutes: number }
  | { kind: 'practice'; via: 'theme'; theme: string; weak: boolean; done: boolean; minutes: number }
  | { kind: 'game'; resume: boolean; done: boolean; minutes: number };

export type CoachLine =
  | { key: 'weakPractice' | 'weak'; weak: FactId }
  | { key: 'due'; n: number } | { key: 'done' } | { key: 'ready'; m: number };

export interface Plan { steps: PlanStep[]; now: PlanStep | null; minutes: number; line: CoachLine }
export interface Weakness { id: FactId; theme: string | null }

/** Weakness of the learner in the newest finished non-friend game whose review is complete; null otherwise. */
export function lastWeakness(s: AppState): Weakness | null {
  const g = s.games.find(r => r.opp !== 'friend' && r.side);
  if (!g?.side || !g.evals) return null;
  const p = buildReview(g).players[g.side];
  return p?.weakness ? { id: p.weakness, theme: p.theme } : null;
}

export function todayPlan(s: AppState, d: number, weak: Weakness | null, dayTheme: string): Plan {
  const log = s.log[d];
  const steps: PlanStep[] = [];
  const lesson = nextLesson(s);
  if (lesson) steps.push({ kind: 'lesson', id: lesson, done: (log?.lessons || 0) > 0, minutes: MINUTES.lesson });
  const practised = (log?.fixed || 0) > 0 || (log?.solved || 0) > 0;
  const n = due(s, d).length;
  if (n) steps.push({ kind: 'practice', via: 'fix', n, done: practised, minutes: MINUTES.practice });
  else if (weak?.theme) steps.push({ kind: 'practice', via: 'theme', theme: weak.theme, weak: true, done: practised, minutes: MINUTES.practice });
  else steps.push({ kind: 'practice', via: 'theme', theme: dayTheme, weak: false, done: practised, minutes: MINUTES.practice });
  steps.push({ kind: 'game', resume: !!s.game, done: (log?.games || 0) > 0 || (log?.played || 0) >= GAME_MOVES, minutes: MINUTES.game });

  const now = steps.find(x => !x.done) ?? null;
  const minutes = steps.reduce((a, x) => a + x.minutes, 0);
  const practice = steps.find(x => x.kind === 'practice');
  const line: CoachLine =
    weak && practice?.kind === 'practice' && practice.via === 'theme' && practice.weak ? { key: 'weakPractice', weak: weak.id }
    : weak ? { key: 'weak', weak: weak.id }
    : n ? { key: 'due', n }
    : !now ? { key: 'done' }
    : { key: 'ready', m: minutes };
  return { steps, now, minutes, line };
}
