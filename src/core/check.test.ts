import { describe, expect, test } from 'vitest';
import type { AppState, GameRecord } from './types.ts';
import type { Result } from '../play/session.ts';
import { checking, endCheck, leaveCheck, startCheck, startFrom, takeGame } from './check.ts';
import { fresh } from './srs.ts';
import { routeOf } from './route.ts';

let n = 0;
/** Play one game at the state's present strength. */
function play(s: AppState, won: boolean | null, x: object = {}) {
  const id = 'g' + n++;
  s.games.unshift({ id, date: 1, pgn: '', side: 'w', opp: s.level, result: 'w', attempts: [] } as GameRecord);
  takeGame(s, { kind: 'game', won, slips: [], fen: '', side: 'w', gameId: id, ...x } as Result);
}
const begun = () => { const s = fresh(); startCheck(s); return s; };

describe('the first games', () => {
  test('are played without help, from a medium coach, stronger after a win and easier after a loss', () => {
    const s = begun();
    expect([s.ready, s.noHelp, s.level, checking(s)]).toEqual([true, true, 1, true]);
    play(s, true); expect(s.level).toBe(2);
    play(s, null); expect(s.level).toBe(2);
    play(s, false); expect(s.level).toBe(1);
    // A fourth game changes nothing.
    play(s, true);
    expect(s.check!.games).toHaveLength(3);
    expect(s.level).toBe(1);
  });
  test('the coach stays within its four strengths', () => {
    const s = begun();
    play(s, false); play(s, false); play(s, false);
    expect(s.level).toBe(0);
  });
  test('only full games against the coach count', () => {
    const s = begun();
    play(s, true, { id: 'fork' }); play(s, true, { ladder: {} }); play(s, true, { trial: true }); play(s, true, { gameId: undefined });
    expect(s.check!.games).toEqual([]);
  });
  test('losing all starts at the rules, winning all well up the path, and better results never start lower', () => {
    const run = (...w: (boolean | null)[]) => { const s = begun(); w.forEach(x => play(s, x)); return startFrom(s.check!.games); };
    expect(run(false, false, false)).toBe(1);
    expect(run(false, true, false)).toBe(2);
    expect(run(true, false, true)).toBe(3);
    expect(run(true, true, true)).toBe(4);
    for (const a of [true, false]) for (const b of [true, false]) expect(run(a, b, true)).toBeGreaterThanOrEqual(run(a, b, false));
  });
  test('the plan sets the level and gives help back', () => {
    const s = begun();
    play(s, true); play(s, true); play(s, true);
    endCheck(s, 5);
    expect([s.start, s.noHelp, checking(s), s.check!.end]).toEqual([4, false, false, 5]);
    expect(routeOf(s)).toMatchObject({ goal: 5, next: 'deflection' });
  });
  test('no plan without a game; going back asks again', () => {
    const s = begun();
    endCheck(s); expect(checking(s)).toBe(true);
    leaveCheck(s);
    expect([s.ready, s.noHelp, s.check]).toEqual([false, false, undefined]);
  });
});
