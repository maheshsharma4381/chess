import { readFileSync } from 'node:fs';
import { Chess } from 'chess.js';
import { expect, test } from 'vitest';
import type { Puzzle } from '../play/session.ts';
import type { Theme } from '../content/puzzles.ts';
import { buildExam, EXAM_N, examDue, examOpen, examThemes, passed, takeExam, toRepeat } from './exam.ts';
import { LEVELS } from './levels.ts';
import { LESSONS } from './lessons.ts';
import { fresh } from './srs.ts';
import { uciMove } from './judge.ts';

const pool = (th: string): Puzzle[] => (JSON.parse(readFileSync(`public/puzzles/${th}.json`, 'utf8')) as [string, string, string, number][])
  .map(([id, fen, m, rating]) => ({ id, fen, moves: m.split(' '), rating, theme: th }));
const pools = (n: number) => Object.fromEntries(examThemes(n).map(th => [th, pool(th)])) as Partial<Record<Theme, Puzzle[]>>;
const done = (...ns: number[]) => { const s = fresh(); for (const n of ns) for (const id of LEVELS[n - 1]!) s.done[id] = 2; return s; };

test('the test is asked for the highest finished stage, until it or a higher one is passed', () => {
  expect(examDue(fresh())).toBeNull();
  const s = done(1, 2);
  expect([examDue(s), examOpen(s, 1), examOpen(s, 3)]).toEqual([2, true, false]);
  s.exams = { 2: { best: 3, at: 1 } }; expect(examDue(s)).toBe(2);
  s.exams = { 2: { best: 4, at: 1 } }; expect([examDue(s), passed(s, 2)]).toEqual([null, true]);
});

test('every stage gives six different playable positions, each with a lesson of that stage', () => {
  LEVELS.forEach((ids, i) => {
    const items = buildExam(fresh(), i + 1, pools(i + 1));
    expect(items, `stage ${i + 1}`).toHaveLength(EXAM_N);
    expect(new Set(items.map(x => x.puzzle.id)).size).toBe(EXAM_N);
    expect(items.filter(x => x.puzzle.theme === 'line').length).toBeLessThanOrEqual(2);
    for (const { puzzle: p, lesson } of items) {
      expect(ids).toContain(lesson);
      const g = new Chess(p.fen); g.move(uciMove(p.moves[0]!)); g.move(uciMove(p.moves[1]!));
    }
  });
});

test('harder with the stage, and another try brings other positions', () => {
  const mean = (n: number) => { const r = buildExam(fresh(), n, pools(n)).map(x => x.puzzle.rating).filter(Boolean); return r.reduce((a, b) => a + b, 0) / r.length; };
  expect(mean(7)).toBeGreaterThan(mean(5)); expect(mean(5)).toBeGreaterThan(mean(3)); expect(mean(3)).toBeGreaterThan(mean(1));
  const s = fresh(), ids = () => buildExam(s, 1, pools(1)).map(x => x.puzzle.id), first = ids();
  takeExam(s, { kind: 'test', right: first.map(() => false), exam: { n: 1, lessons: [], ids: first } });
  expect(ids().filter(x => first.includes(x))).toEqual([]);
});

test('without puzzles there is no full test', () => { expect(buildExam(fresh(), 3, {}).length).toBeLessThan(EXAM_N); });

test('takeExam keeps the best score; the placement test is left alone', () => {
  const s = fresh(), r = (n: number) => ({ kind: 'test' as const, right: [0, 1, 2, 3, 4, 5].map(i => i < n), exam: { n: 3, lessons: [], ids: ['a', 'line:italian:2'] } });
  takeExam(s, r(5), 100); takeExam(s, r(2), 100);
  expect(s.exams![3]!.best).toBe(5);
  expect(s.puzzles.seen).toEqual(['a']);
  expect(s.log[100]).toMatchObject({ puzzles: 12, solved: 7 });
  const t = fresh(); takeExam(t, { kind: 'test', right: [true] }); expect(t.exams).toBeUndefined();
});

test('the lessons behind the wrong answers, each once', () => {
  expect(toRepeat([true, false, false, false], ['a', 'b', 'c', 'b'])).toEqual(['b', 'c']);
});

test('the deep lessons play to their end, with a step for each of the learner\'s moves', () => {
  for (const id of LEVELS[6]!) {
    const L = LESSONS[id]!, g = new Chess(L.fen);
    let mine = 0;
    for (const m of L.line!) { if (g.turn() === L.side) mine++; g.move(m); }
    expect([L.deep, L.text.hi.steps.length, L.text.en.steps.length], id).toEqual([true, mine, mine]);
  }
});
