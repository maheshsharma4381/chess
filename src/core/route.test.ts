import { describe, expect, test } from 'vitest';
import { fresh, order } from './srs.ts';
import { LESSON_IDS, LESSONS } from './lessons.ts';
import { LEVELS } from './levels.ts';
import { routeOf } from './route.ts';
import { classFor } from './klass.ts';
import { DICTS, raw } from '../content/i18n/index.ts';

const at = (start: number, done: string[] = [], stars = 2) => {
  const s = fresh(); s.start = start;
  for (const id of done) s.done[id] = stars;
  return s;
};

describe('routeOf: where the learner is and what is left', () => {
  test('a new learner is at the first level', () => {
    expect(routeOf(at(0))).toEqual({ goal: 1, done: 0, total: 6, left: 6, next: 'rook' });
  });
  test('every start names its own level and first lesson', () => {
    [0, 1, 2, 3].forEach(i => {
      const ids = LEVELS[i]!;
      expect(routeOf(at(i))).toEqual({ goal: i + 1, done: 0, total: ids.length, left: ids.length, next: ids[0] });
    });
  });
  test('it counts what is done, and moves to the next level when one is finished', () => {
    expect(routeOf(at(2, ['fork', 'pin']))).toMatchObject({ goal: 3, done: 2, left: 7 });
    expect(routeOf(at(2, LEVELS[2]))).toMatchObject({ goal: 4, done: 0 });
  });
  test('with the whole route done the goal is stars, then real games', () => {
    const s = at(3, order(at(3)));
    expect(routeOf(s)).toEqual({ goal: 'stars', done: 0, total: 66, left: 66, next: null });
    s.done.fork = 3;
    expect(routeOf(s)).toMatchObject({ goal: 'stars', done: 1, left: 65 });
    expect(routeOf(at(3, order(at(3)), 3))).toEqual({ goal: 'play', done: 66, total: 66, left: 0, next: null });
  });
});

describe('the levels', () => {
  test('hold every lesson once, and every level after the rules mixes parts of the game', () => {
    expect(LEVELS.flat().sort()).toEqual([...LESSON_IDS].sort());
    for (const ids of LEVELS.slice(2)) expect(new Set(ids.map(id => LESSONS[id]!.stage)).size).toBe(3);
  });
  test('what the learner knows is no class: a beginner gets all, a player neither the moves nor the rules', () => {
    expect(order(at(0))).toEqual(LEVELS.flat());
    expect(order(at(1))).toEqual(LEVELS.slice(1).flat());
    expect(order(at(2))).toEqual(LEVELS.slice(2).flat());
  });
  test('a strong player gets the level that was passed over at the end', () => {
    expect(order(at(3))).toEqual([...LEVELS.slice(3), LEVELS[2]!].flat());
  });
  test('with the route done the class repeats a route lesson, not the rook', () => {
    expect(LEVELS.slice(0, 2).flat()).not.toContain(classFor(at(3, order(at(3))), 100).id);
  });
});

test('both languages have the words for every level and goal, and an idea line for every lesson', () => {
  for (const lang of ['hi', 'en'] as const) {
    LEVELS.forEach((_, i) => { for (const k of ['t', 'goal']) expect(typeof raw(lang, `ui.path6.${i + 1}.${k}`), `${lang} ${i + 1}`).toBe('string'); });
    for (const g of ['stars', 'play']) expect(typeof raw(lang, 'ui.route.goals.' + g), `${lang} ${g}`).toBe('string');
    for (const id of LESSON_IDS) expect((DICTS[lang] as unknown as { ideas: Record<string, string> }).ideas[id], `${lang} ${id}`).toBeTruthy();
  }
});
