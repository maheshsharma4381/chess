// Where the learner is on the path, the goal of this part and what is left (spec 2026-12-29 coach route). Counted, never guessed.
import type { AppState } from './types.ts';
import { LEVELS, levelOf } from './levels.ts';
import { nextLesson, order } from './srs.ts';

/** `goal` is the level being learnt; with every lesson done, three stars in each, then real games. `next` is null then. */
export interface Route { goal: number | 'stars' | 'play'; done: number; total: number; left: number; next: string | null }

export function routeOf(s: AppState): Route {
  const next = nextLesson(s), level = next ? levelOf(next) : 0;
  const ids = level ? LEVELS[level - 1]! : order(s);
  const done = ids.filter(id => level ? s.done[id] : s.done[id] === 3).length;
  const left = ids.length - done;
  return { goal: level || (left ? 'stars' : 'play'), done, total: ids.length, left, next };
}
