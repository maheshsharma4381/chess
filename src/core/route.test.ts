import { describe, expect, test } from 'vitest';
import { fresh, nextLesson, order } from './srs.ts';
import { LESSON_IDS, lessonsIn, STAGES } from './lessons.ts';
import { routeOf } from './route.ts';
import { classFor } from './klass.ts';
import { DICTS, raw } from '../content/i18n/index.ts';

const at = (start: number, done: string[] = [], stars = 2) => {
  const s = fresh(); s.start = start;
  for (const id of done) s.done[id] = stars;
  return s;
};

describe('routeOf: where the learner is and what is left', () => {
  test('a new learner is at the basics', () => {
    expect(routeOf(at(0))).toEqual({ goal: 'basics', done: 0, total: 12, left: 12, next: 'rook' });
  });
  test('every start names its own part and first lesson', () => {
    STAGES.forEach((st, i) => {
      const n = lessonsIn(st).length;
      expect(routeOf(at(i))).toEqual({ goal: st, done: 0, total: n, left: n, next: lessonsIn(st)[0] });
    });
  });
  test('it counts what is done, and moves to the next part when one is finished', () => {
    expect(routeOf(at(2, ['fork', 'pin']))).toMatchObject({ goal: 'middlegame', done: 2, left: 10 });
    expect(routeOf(at(2, lessonsIn('middlegame')))).toMatchObject({ goal: 'endgame', done: 0 });
  });
  test('with the whole route done the goal is stars, then real games', () => {
    const s = at(3, order(at(3)));
    expect(routeOf(s)).toEqual({ goal: 'stars', done: 0, total: 28, left: 28, next: null });
    s.done.fork = 3;
    expect(routeOf(s)).toMatchObject({ goal: 'stars', done: 1, left: 27 });
    expect(routeOf(at(3, order(at(3)), 3))).toEqual({ goal: 'play', done: 28, total: 28, left: 0, next: null });
  });
});

describe('the basics are not classes for a learner who starts after them', () => {
  test('a beginner goes through all lessons', () => expect(order(at(0))).toEqual(STAGES.flatMap(lessonsIn)));
  test('a strong player goes on to openings and middlegames after the endgames', () => {
    const s = at(3, lessonsIn('endgame'));
    expect(nextLesson(s)).toBe(lessonsIn('opening')[0]);
    for (const i of [1, 2, 3]) for (const id of lessonsIn('basics')) expect(order(at(i))).not.toContain(id);
  });
  test('with the route done the class repeats a route lesson, not the rook', () => {
    expect(lessonsIn('basics')).not.toContain(classFor(at(3, order(at(3))), 100).id);
  });
});

test('both languages have the words for every goal, and an idea line for every lesson', () => {
  for (const lang of ['hi', 'en'] as const) {
    for (const g of [...STAGES, 'stars', 'play']) expect(typeof raw(lang, 'ui.route.goals.' + g), `${lang} ${g}`).toBe('string');
    for (const id of LESSON_IDS) expect((DICTS[lang] as unknown as { ideas: Record<string, string> }).ideas[id], `${lang} ${id}`).toBeTruthy();
  }
});
