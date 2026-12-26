import { describe, test, expect } from 'vitest';
import { fresh } from './srs.ts';
import { LESSON_IDS } from './lessons.ts';
import { todayPlan, lastWeakness, MINUTES, GAME_MOVES } from './plan.ts';
import type { AppState, GameRecord, Line } from './types.ts';

const D = 500;
const slip = (due: number) => ({ fen: '8/8/8/8/8/8/8/8 w - - 0 1', played: ['a1', 'a2'] as [string, string], best: ['a1', 'a3'] as [string, string], box: 0, due });

describe('todayPlan', () => {
  test('a new learner gets lesson, today\'s puzzle and a game, about 10 minutes, with the lesson as now and the ready line', () => {
    const p = todayPlan(fresh(), D, null, 'fork');
    expect(p.steps.map(x => x.kind)).toEqual(['lesson', 'practice', 'game']);
    expect(p.steps[0]).toMatchObject({ kind: 'lesson', id: 'rook', done: false, minutes: MINUTES.lesson });
    expect(p.steps[1]).toMatchObject({ kind: 'practice', via: 'theme', theme: 'fork', weak: false, done: false });
    expect(p.steps[2]).toMatchObject({ kind: 'game', resume: false, done: false, minutes: MINUTES.game });
    expect(p.minutes).toBe(10);
    expect(p.now?.kind).toBe('lesson');
    expect(p.line).toEqual({ key: 'ready', m: 10 });
  });

  test('due mistakes make the practice step and the line', () => {
    const s = fresh(); s.slips = [slip(D - 1), slip(D), slip(D + 3)];
    const p = todayPlan(s, D, null, 'fork');
    expect(p.steps[1]).toMatchObject({ kind: 'practice', via: 'fix', n: 2 });
    expect(p.line).toEqual({ key: 'due', n: 2 });
  });

  test('a reviewed weakness with a theme becomes the puzzle and the weakPractice line', () => {
    const p = todayPlan(fresh(), D, { id: 'hangs', theme: 'hangingPiece' }, 'fork');
    expect(p.steps[1]).toMatchObject({ kind: 'practice', via: 'theme', theme: 'hangingPiece', weak: true });
    expect(p.line).toEqual({ key: 'weakPractice', weak: 'hangs' });
  });

  test('a weakness without a theme only says what happened', () => {
    const p = todayPlan(fresh(), D, { id: 'movedTwiceInOpening', theme: null }, 'fork');
    expect(p.steps[1]).toMatchObject({ kind: 'practice', via: 'theme', theme: 'fork', weak: false });
    expect(p.line).toEqual({ key: 'weak', weak: 'movedTwiceInOpening' });
  });

  test('due mistakes take the practice step even with a weakness, so the line is only "weak"', () => {
    const s = fresh(); s.slips = [slip(D)];
    const p = todayPlan(s, D, { id: 'hangs', theme: 'hangingPiece' }, 'fork');
    expect(p.steps[1]).toMatchObject({ via: 'fix', n: 1 });
    expect(p.line).toEqual({ key: 'weak', weak: 'hangs' });
  });

  test('steps finished today are done, and now moves on', () => {
    const s = fresh();
    s.log[D] = { lessons: 1, games: 0, fixed: 0, moves: 0, solved: 1 };
    let p = todayPlan(s, D, null, 'fork');
    expect(p.steps.map(x => x.done)).toEqual([true, true, false]);
    expect(p.now?.kind).toBe('game');
    s.log[D]!.played = GAME_MOVES - 1;
    expect(todayPlan(s, D, null, 'fork').now?.kind).toBe('game');
    s.log[D]!.played = GAME_MOVES;
    p = todayPlan(s, D, null, 'fork');
    expect(p.steps.every(x => x.done)).toBe(true);
    expect(p.now).toBeNull();
    expect(p.line).toEqual({ key: 'done' });
  });

  test('yesterday does not count, and a fixed mistake or a finished game does', () => {
    const s = fresh();
    s.log[D - 1] = { lessons: 1, games: 1, fixed: 1, moves: 0, solved: 1, played: 20 };
    expect(todayPlan(s, D, null, 'fork').steps.map(x => x.done)).toEqual([false, false, false]);
    s.log[D] = { lessons: 0, games: 1, fixed: 1, moves: 0 };
    expect(todayPlan(s, D, null, 'fork').steps.map(x => x.done)).toEqual([false, true, true]);
  });

  test('a learner who finished every lesson has no lesson step', () => {
    const s = fresh();
    for (const id of LESSON_IDS) s.done[id] = 3;
    const p = todayPlan(s, D, null, 'fork');
    expect(p.steps.map(x => x.kind)).toEqual(['practice', 'game']);
    expect(p.minutes).toBe(7);
    expect(p.now?.kind).toBe('practice');
    expect(p.line).toEqual({ key: 'ready', m: 7 });
  });

  test('a saved game makes the game step a resume', () => {
    const s = fresh(); s.game = { pgn: '1. e4', side: 'w' };
    expect(todayPlan(s, D, null, 'fork').steps[2]).toMatchObject({ kind: 'game', resume: true });
  });
});

// The fixture from review.test.ts: 3. Nxe5 leaves the knight to Nxe5, a "hangs" weakness with the hanging-piece theme.
const line = (w: number, best = 'a1a1'): Line => ({ cp: -Math.log(100 / w - 1) / 0.00368208, pv: [best] });
const L = (w: number, best?: string): Line[] => [line(w, best)];
const EVALS = [L(50), L(50), L(50), L(50), L(55, 'd2d4'), L(80, 'c6e5'), L(20)];
const rec = (extra: Partial<GameRecord> = {}): GameRecord =>
  ({ id: 'g', date: 1, pgn: '1. e4 e5 2. Nf3 Nc6 3. Nxe5 Nxe5', side: 'w', opp: 1, result: 'b', attempts: [], evals: EVALS, ...extra });
const withGames = (...games: GameRecord[]): AppState => { const s = fresh(); s.games = games; return s; };

describe('lastWeakness', () => {
  test('null with no games', () => {
    expect(lastWeakness(fresh())).toBeNull();
  });
  test('null for a friend game', () => {
    expect(lastWeakness(withGames(rec({ side: null, opp: 'friend' })))).toBeNull();
  });
  test('null for a game without full evals', () => {
    expect(lastWeakness(withGames(rec({ evals: EVALS.slice(0, 4) })))).toBeNull();
    expect(lastWeakness(withGames(rec({ evals: undefined })))).toBeNull();
  });
  test('the weakness and its theme of a fully analysed coach game', () => {
    expect(lastWeakness(withGames(rec()))).toEqual({ id: 'hangs', theme: 'hangingPiece' });
  });
  test('only the newest finished coach game counts, not an older analysed one', () => {
    expect(lastWeakness(withGames(rec({ id: 'new', evals: undefined }), rec({ id: 'old' })))).toBeNull();
    expect(lastWeakness(withGames(rec({ id: 'f', side: null, opp: 'friend', evals: undefined }), rec({ id: 'old' })))).toEqual({ id: 'hangs', theme: 'hangingPiece' });
  });
});
