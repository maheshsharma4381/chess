// Where the learner is on the path, the goal of this part and what is left (spec 2026-12-29 coach route). Counted, never guessed.
import type { AppState, Stage } from './types.ts';
import { LESSONS, lessonsIn } from './lessons.ts';
import { nextLesson, order } from './srs.ts';

/** `goal` is the part being learnt; with every lesson done, three stars in each, then real games. `next` is null then. */
export interface Route { goal: Stage | 'stars' | 'play'; done: number; total: number; left: number; next: string | null }

export function routeOf(s: AppState): Route {
  const next = nextLesson(s);
  const ids = next ? lessonsIn(LESSONS[next]!.stage) : order(s);
  const done = ids.filter(id => next ? s.done[id] : s.done[id] === 3).length;
  const left = ids.length - done;
  return { goal: next ? LESSONS[next]!.stage : left ? 'stars' : 'play', done, total: ids.length, left, next };
}
