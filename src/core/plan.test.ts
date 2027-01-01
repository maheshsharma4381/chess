import { describe, test, expect } from 'vitest';
import { fresh } from './srs.ts';
import { coachLine, lastWeakness } from './plan.ts';
import { classFor, markStep, type ClassView } from './klass.ts';
import type { AppState, GameRecord, Line, StepKind } from './types.ts';

const D = 500;
const slip = (due: number) => ({ fen: '8/8/8/8/8/8/8/8 w - - 0 1', played: ['a1', 'a2'] as [string, string], best: ['a1', 'a3'] as [string, string], box: 0, due });

describe('coachLine', () => {
  // A fork class: learn, ask, practice, game, wrap (no warm-up: nothing is due).
  const forkClass = (done: StepKind[] = []): [AppState, ClassView] => {
    const s = fresh(); s.start = 2; s.cls = { id: 'fork', d: D, done };
    return [s, classFor(s, D)];
  };

  test('coach line counts the class minutes left', () => {
    const [s, v] = forkClass();
    expect(coachLine(s, D, null, v)).toEqual({ key: 'ready', m: 4 + 5 + 5 + 8 + 2 });
  });
  test('after the lesson the line says what comes now, not the same lesson again', () => {
    const [s, v] = forkClass(['learn']);
    expect(coachLine(s, D, null, v)).toEqual({ key: 'next', now: 'ask' });
  });

  test('due mistakes make the line', () => {
    const [s] = forkClass();
    s.slips = [slip(D - 1), slip(D), slip(D + 3)];
    expect(coachLine(s, D, null, classFor(s, D))).toEqual({ key: 'due', n: 2 });
  });

  test('a weakness whose theme is today\'s practice says so; another only says what happened', () => {
    const [s, v] = forkClass();
    expect(coachLine(s, D, { id: 'hangs', theme: 'fork' }, v)).toEqual({ key: 'weakPractice', weak: 'hangs' });
    expect(coachLine(s, D, { id: 'hangs', theme: 'hangingPiece' }, v)).toEqual({ key: 'weak', weak: 'hangs' });
    expect(coachLine(s, D, { id: 'movedTwiceInOpening', theme: null }, v)).toEqual({ key: 'weak', weak: 'movedTwiceInOpening' });
  });

  test('a weakness after practice is done is only "weak"', () => {
    const [s, v] = forkClass(['learn', 'ask', 'practice']);
    expect(coachLine(s, D, { id: 'hangs', theme: 'fork' }, v)).toEqual({ key: 'weak', weak: 'hangs' });
  });

  test('a finished class says done', () => {
    const [s] = forkClass();
    for (const k of ['learn', 'ask', 'practice', 'game', 'wrap'] as StepKind[]) markStep(s, k, D);
    expect(coachLine(s, D, null, classFor(s, D))).toEqual({ key: 'done' });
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
