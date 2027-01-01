// The coach line on Home, above today's class: it states only computed facts — a reviewed weakness, a due count or
// the class's progress.

import type { AppState, StepKind } from './types.ts';
import type { FactId } from './facts.ts';
import type { ClassView } from './klass.ts';
import { due } from './srs.ts';
import { buildReview } from './review.ts';

export type CoachLine =
  | { key: 'weakPractice' | 'weak'; weak: FactId }
  | { key: 'due'; n: number } | { key: 'done' } | { key: 'next'; now: StepKind } | { key: 'ready'; m: number };

export interface Weakness { id: FactId; theme: string | null }

/** Weakness of the learner in the newest finished non-friend game whose review is complete; null otherwise. */
export function lastWeakness(s: AppState): Weakness | null {
  const g = s.games.find(r => r.opp !== 'friend' && r.side);
  if (!g?.side || !g.evals) return null;
  const p = buildReview(g).players[g.side];
  return p?.weakness ? { id: p.weakness, theme: p.theme } : null;
}

/** What the coach says above today's class, from facts only. `ready.m` is the class's minutes still to do. */
export function coachLine(s: AppState, d: number, weak: Weakness | null, view: ClassView): CoachLine {
  if (weak) {
    const practice = view.steps.find(x => x.kind === 'practice');
    return { key: practice && !practice.done && weak.theme === view.theme ? 'weakPractice' : 'weak', weak: weak.id };
  }
  const n = due(s, d).length;
  if (n) return { key: 'due', n };
  if (view.finished) return { key: 'done' };
  if (view.now && view.steps.some(x => x.kind === 'learn' && x.done)) return { key: 'next', now: view.now };
  return { key: 'ready', m: view.steps.filter(x => !x.done).reduce((a, x) => a + x.minutes, 0) };
}
