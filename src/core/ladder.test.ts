import { describe, expect, test } from 'vitest';
import { COACHES, COACH_LESSON, OPEN, coachMove, coachState, ladderFor, linesFor, nextSide, recordLadder, resignLadder } from './ladder.ts';
import { LESSONS } from './lessons.ts';
import { fresh, restore } from './srs.ts';
import type { Line, Worst } from './types.ts';

const L = (cp: number, u: string): Line => ({ cp, pv: [u] });
const lines = [L(100, 'good'), L(60, 'fair'), L(-500, 'awful')];
/** How often each move comes, over evenly spread draws. */
const share = (stray: number, u: string) => Array.from({ length: 1000 }, (_, i) => coachMove(lines, { depth: 1, stray }, () => (i + 0.5) / 1000)).filter(x => x === u).length / 1000;

describe('coachMove', () => {
  test('stray 0 is always the best move', () => { expect(share(0, 'good')).toBe(1); });
  test('the better the move, the more often it comes, and a stricter coach strays less', () => {
    for (const s of [60, 20, 7, 1]) { expect(share(s, 'good')).toBeGreaterThan(share(s, 'fair')); expect(share(s, 'fair')).toBeGreaterThanOrEqual(share(s, 'awful')); }
    expect(share(60, 'awful')).toBeGreaterThan(0.1);
    expect(share(1, 'awful')).toBe(0);
    expect(share(1, 'good')).toBeGreaterThan(share(20, 'good'));
  });
  test('a missed mate counts as a big loss', () => {
    expect(coachMove([{ mate: 1, pv: ['mate'] }, L(0, 'other')], { depth: 1, stray: 1 }, () => 0.999)).toBe('mate');
  });
  test('no lines is an error, a draw at the very end still gives a move', () => {
    expect(() => coachMove([], COACHES[0]!)).toThrow();
    expect(['good', 'fair', 'awful']).toContain(coachMove(lines, COACHES[0]!, () => 1));
  });
});

describe('COACHES', () => {
  test('eight, each looking at least as far as the one before and straying no more', () => {
    expect(COACHES).toHaveLength(8);
    COACHES.slice(1).forEach((c, i) => { const p = COACHES[i]!; expect(c.depth).toBeGreaterThanOrEqual(p.depth); expect(c.stray).toBeLessThanOrEqual(p.stray); });
    expect(new Set(COACHES.map(c => `${c.depth}:${c.stray}`)).size).toBe(8);
  });
  test('only the ones that look a little ahead weigh every move', () => {
    expect(COACHES.map(linesFor)).toEqual([60, 60, 60, 60, 60, 60, 8, 8]);
    expect(linesFor({ depth: 9, stray: 0 })).toBe(1);
  });
});

describe('climbing', () => {
  const W: Worst = { fen: 'x', played: ['a1', 'a2'], best: ['a1', 'a3'], move: 4, loss: 30 };
  const play = (s: ReturnType<typeof fresh>, n: number, rs: string) => [...rs].map(r => recordLadder(s, n, r === 'd' ? null : r === 'w', undefined, 100)).at(-1)!;

  test('at the start only the first coach can be played, and the ones above the open five are coming', () => {
    const s = fresh();
    expect(COACHES.map((_, i) => coachState(s, i))).toEqual(['now', 'later', 'later', 'later', 'later', 'soon', 'soon', 'soon']);
    expect(s.ladder).toBeUndefined();
  });
  test('three wins in the last five open the next coach, and the count starts again', () => {
    const s = fresh();
    expect(play(s, 0, 'wlw')).toMatchObject({ counted: true, passed: false, last: 'wlw' });
    expect(play(s, 0, 'w')).toMatchObject({ passed: true, last: 'wlww' });
    expect(s.ladder).toMatchObject({ won: [100], last: '', n: 4 });
    expect(coachState(s, 0)).toBe('won'); expect(coachState(s, 1)).toBe('now');
  });
  test('only the last five count, and a draw is a game without a win', () => {
    const s = fresh();
    expect(play(s, 0, 'wwllldw')).toMatchObject({ passed: false, last: 'llldw' });
    expect(play(s, 0, 'ww')).toMatchObject({ passed: true, last: 'ldwww' });
  });
  test('a game against a coach already beaten, or not open yet, changes no count', () => {
    const s = fresh(); play(s, 0, 'www');
    expect(play(s, 0, 'w')).toMatchObject({ counted: false, passed: false });
    expect(play(s, 3, 'www')).toMatchObject({ counted: false, passed: false });
    expect(s.ladder).toMatchObject({ won: [100], last: '' });
  });
  test('beating the last open coach opens nothing yet', () => {
    const s = fresh();
    for (let i = 0; i < OPEN; i++) play(s, i, 'www');
    expect(s.ladder!.won).toHaveLength(OPEN);
    expect(coachState(s, OPEN)).toBe('soon');
    expect(play(s, OPEN, 'www')).toMatchObject({ counted: false });
  });
  test('the colours take turns, white first', () => {
    const s = fresh(); expect(nextSide(s)).toBe('w');
    play(s, 0, 'l'); expect(nextSide(s)).toBe('b');
    play(s, 0, 'l'); expect(nextSide(s)).toBe('w');
  });
  test('the mistake of a lost game stays until the next win', () => {
    const s = fresh();
    recordLadder(s, 0, false, W); expect(s.ladder!.lost).toEqual(W);
    recordLadder(s, 0, null); expect(s.ladder!.lost).toEqual(W);
    recordLadder(s, 0, true); expect(s.ladder!.lost).toBeUndefined();
  });
  test('giving up is a loss, is kept for review, and leaves a class or free game alone', () => {
    const s = fresh(); s.game = { pgn: '1. d4', side: 'w' };
    ladderFor(s).game = { pgn: '1. e4 e5', side: 'b', ladder: 0, worst: W };
    expect(resignLadder(s, 100)).toMatchObject({ n: 0, counted: true, last: 'l', worst: W });
    expect(s.games[0]).toMatchObject({ pgn: '1. e4 e5', side: 'b', opp: 'ladder', ladder: 0, result: 'w' });
    expect(s.ladder!.game).toBeUndefined(); expect(s.game).not.toBeNull(); expect(s.log[100]!.games).toBe(1);
    expect(resignLadder(s, 100)).toBeNull();
    expect(s.games).toHaveLength(1);
  });
  test('it survives saving, and each open coach has a real lesson', () => {
    const s = fresh(); play(s, 0, 'www');
    expect(restore(JSON.parse(JSON.stringify(s))).ladder).toEqual(s.ladder);
    expect(COACH_LESSON).toHaveLength(OPEN);
    for (const id of COACH_LESSON) expect(LESSONS[id]).toBeDefined();
  });
});
