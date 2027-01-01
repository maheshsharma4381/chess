import { describe, test, expect } from 'vitest';
import * as S from './srs.ts';
import { LESSONS, lessonsIn, STAGES } from './lessons.ts';
import type { AppState as S_AppState } from './types.ts';

describe('lessons', () => {
  test('18 or more lessons over four stages, each with Hindi and English', () => {
    expect(Object.keys(LESSONS).length).toBeGreaterThanOrEqual(18);
    for (const s of STAGES) expect(lessonsIn(s).length).toBeGreaterThan(0);
    for (const L of Object.values(LESSONS)) {
      expect(L.text.hi.title, L.id).toBeTruthy();
      expect(L.text.en.steps.length, L.id).toBe(L.text.hi.steps.length);
    }
  });
});

describe('lesson order and stars', () => {
  test('a new learner starts with the rook; who knows the moves starts with check', () => {
    const s = S.fresh();
    expect(S.nextLesson(s)).toBe('rook');
    s.start = 1;
    expect(S.nextLesson(s)).toBe('check');
  });
  test('stars: 3 for no slips, 2 for one or two, 1 for more; best star is kept', () => {
    const s = S.fresh(); s.start = 1;
    expect(S.finishLesson(s, 'check', 1, 100)).toBe(2);
    expect(S.nextLesson(s)).toBe('checkmate');
    expect(S.finishLesson(s, 'london', 0, 100)).toBe(3);
    expect(S.finishLesson(s, 'london', 5, 100)).toBe(1);
    expect(s.done.london).toBe(3);
    expect(s.log[100]!.lessons).toBe(3);
  });
});

describe('mistakes return after 1, 3, 7 and 21 days (PRD 5)', () => {
  const slip = { fen: 'x', played: ['a1', 'a2'] as [string, string], best: ['b1', 'b2'] as [string, string] };
  test('a slip is due today, once, and moves on with correct answers', () => {
    const s = S.fresh();
    S.addSlip(s, slip, 100); S.addSlip(s, slip, 100);
    expect(s.slips.length).toBe(1);
    expect(S.due(s, 100).length).toBe(1);
    S.grade(s, 'x', true, 100);
    expect(S.due(s, 100).length).toBe(0);
    expect(S.due(s, 101).length).toBe(1);
    S.grade(s, 'x', true, 101);
    expect(S.due(s, 103).length).toBe(0);
    expect(S.due(s, 104).length).toBe(1);
    S.grade(s, 'x', false, 104);
    expect(s.slips[0]!.box).toBe(0);
    expect(s.slips[0]!.due).toBe(105);
  });
  test('five correct answers retire it', () => {
    const s = S.fresh(); S.addSlip(s, slip, 0);
    let d = 0;
    for (const gap of [1, 3, 7, 21]) { S.grade(s, 'x', true, d); d += gap; expect(s.slips[0]!.due).toBe(d); }
    S.grade(s, 'x', true, d);
    expect(s.slips.length).toBe(0);
  });
  test('keeps at most 60 slips', () => {
    const s = S.fresh();
    for (let i = 0; i < 70; i++) S.addSlip(s, { ...slip, fen: 'f' + i }, 0);
    expect(s.slips.length).toBe(60);
    expect(s.slips[0]!.fen).toBe('f10');
  });
});

describe('streak, week and strength', () => {
  test('streak counts days in a row up to today or yesterday', () => {
    const s = S.fresh();
    S.countMove(s, 'opening', false, 101); S.countMove(s, 'opening', false, 102);
    expect(S.streak(s, 102)).toBe(2);
    expect(S.streak(s, 103)).toBe(2);
    expect(S.streak(s, 105)).toBe(0);
    expect(S.week(s, 102).active).toBe(2);
  });
  test('strength shows only after 5 moves', () => {
    const s = S.fresh();
    expect(S.strength(s, 'opening')).toBeNull();
    for (let i = 0; i < 10; i++) S.countMove(s, 'opening', i < 2, 100);
    expect(S.strength(s, 'opening')).toBe(80);
  });
  test('finishing a game clears the saved game and counts it', () => {
    const s = S.fresh(); s.game = { pgn: '1. e4', side: 'w' };
    S.finishGame(s, 7);
    expect(s.game).toBeNull();
    expect(S.week(s, 7).games).toBe(1);
  });
  test('today is a local day number', () => {
    expect(S.today(new Date(2026, 0, 2, 12))).toBe(S.today(new Date(2026, 0, 1, 12)) + 1);
  });
});

describe('merge keeps unknown saved fields safe', () => {
  test('restore fills defaults for new fields', () => {
    const s = S.restore({ lang: 'en', done: { rook: 3 } });
    expect(s.lang).toBe('en');
    expect(s.done.rook).toBe(3);
    expect(s.puzzles.rating).toBe(800);
    expect(S.restore('nonsense' as unknown).lang).toBe('hi');
  });
  test('restore deep-merges the game rating and fills win counts and new settings', () => {
    const s = S.restore({ ready: true, rating: { value: 700 } });
    expect(s.rating).toEqual({ value: 700, games: 0, history: [] });
    expect(s.wins).toEqual([0, 0, 0, 0]);
    expect(s.board3d).toBe(true);
  });
});

describe('board look (matte pieces on the green board)', () => {
  test('a new profile gets matte pieces on the green board', () => {
    const s = S.fresh();
    expect(s.set).toBe('matte');
    expect(s.wood).toBe('green');
  });
  test('a profile still on the old untouched look moves to matte on green once', () => {
    const old = { ...S.fresh(), set: 'chessnut', wood: 'walnut' } as Record<string, unknown>;
    delete old.look;
    const s = S.restore(old);
    expect(s.set).toBe('matte');
    expect(s.wood).toBe('green');
    // Saved again after the move, choosing the old look by hand sticks.
    const again = S.restore({ ...s, set: 'chessnut', wood: 'walnut' });
    expect(again.set).toBe('chessnut');
    expect(again.wood).toBe('walnut');
  });
  test('an old profile that picked its own look keeps it', () => {
    const old = { ...S.fresh(), set: 'fantasy', wood: 'walnut' } as Record<string, unknown>;
    delete old.look;
    expect(S.restore(old).set).toBe('fantasy');
    expect(S.restore(old).wood).toBe('walnut');
  });
});

describe('day counts and tips', () => {
  test('countPuzzle counts tries, and solved ones apart', () => {
    const s = S.fresh();
    S.countPuzzle(s, 50, true); S.countPuzzle(s, 50, false); S.countPuzzle(s, 50);
    expect(s.log[50]).toMatchObject({ puzzles: 3, solved: 1 });
  });
  test('countPlayed counts the learner\'s game moves for the day', () => {
    const s = S.fresh();
    S.countPlayed(s, 50); S.countPlayed(s, 50);
    expect(s.log[50]!.played).toBe(2);
  });
  test('a new or old profile has no tips seen yet', () => {
    expect(S.fresh().tips).toEqual([]);
    expect(S.restore({}).tips).toEqual([]);
    expect(S.restore({ ready: true, lang: 'en' }).tips).toEqual([]);
  });
});

test('retiring a mistake counts it as kept', () => {
  const s = S.fresh();
  S.addSlip(s, { fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', played: ['d1', 'd2'], best: ['d1', 'd8'] }, 0);
  for (let i = 0; i < 5; i++) S.grade(s, '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', true, 0);
  expect(s.slips.length).toBe(0);
  expect(s.kept).toBe(1);
});

describe('replaceState (another child, or erase, must not keep the last one\'s progress)', () => {
  test('drops optional fields the new state does not have, and keeps the same object', () => {
    const into = { ...S.fresh(), fun: { stars: { 'n:1': 3 }, pawns: 2, capture: 9, king: 3, boss: { basics: 5 } }, hw: { kind: 'x' }, kept: 4 } as unknown as S_AppState;
    const same = into;
    S.replaceState(into, S.fresh());
    expect(into).toBe(same);
    expect('fun' in into).toBe(false);
    expect('hw' in into).toBe(false);
    expect('kept' in into).toBe(false);
    expect(into).toEqual(S.fresh());
  });
  test('erased() starts again but keeps the coach-card id, so the coach does not see a second student', () => {
    const s = { ...S.fresh(), xp: 90, cardId: 'abc', fun: { stars: {}, pawns: 1, capture: 0, king: 0, boss: {} } } as S_AppState;
    expect(S.erased(s)).toEqual({ ...S.fresh(), cardId: 'abc' });
    expect(S.erased(S.fresh())).toEqual(S.fresh());
  });
});
