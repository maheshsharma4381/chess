import { describe, test, expect } from 'vitest';
import { Chess } from 'chess.js';
import { win, judge, pickReply, phase, toSan, uciMove } from './judge.ts';

describe('win chance (PRD 8.1)', () => {
  test('equal is 50, mate is 100 or 0', () => {
    expect(win({ cp: 0, pv: [] })).toBe(50);
    expect(win({ mate: 3, pv: [] })).toBe(100);
    expect(win({ mate: -2, pv: [] })).toBe(0);
  });
  test('follows the logistic formula', () => {
    expect(win({ cp: 100, pv: [] })).toBeCloseTo(100 / (1 + Math.exp(-0.368208)), 6);
  });
});

describe('judge', () => {
  const before = [{ cp: 50, pv: ['e2e4'] }, { cp: 30, pv: ['d2d4'] }];
  test('best move is ok, not great, when the second is close', () => {
    expect(judge(before, 'e2e4', null).kind).toBe('ok');
  });
  test('only good move earns praise', () => {
    const b = [{ cp: 300, pv: ['f3e5'] }, { cp: -100, pv: ['h2h3'] }];
    expect(judge(b, 'f3e5', null).kind).toBe('great');
  });
  test('a loss of 12 or more leaving the learner below 55 is danger', () => {
    // after: opponent's view, +600 for them
    const j = judge(before, 'a2a3', [{ cp: 600, pv: ['x'] }]);
    expect(j.kind).toBe('danger');
    expect(j.loss).toBeGreaterThanOrEqual(12);
  });
  test('a big loss while still winning is a missed chance', () => {
    const b = [{ mate: 2, pv: ['d1d8'] }];
    const j = judge(b, 'a2a3', [{ cp: -500, pv: ['x'] }]);
    expect(j.kind).toBe('missed');
  });
  test('a small loss is ok', () => {
    expect(judge(before, 'd2d4', [{ cp: -20, pv: ['x'] }]).kind).toBe('ok');
  });
});

describe('pickReply (PRD 8.6)', () => {
  const lines = [{ cp: 50, pv: ['a'] }, { cp: -900, pv: ['b'] }];
  test('never picks a move far below the best', () => {
    expect(pickReply(lines, 0, () => 0.99)).toBe('a');
  });
  test('level 4 (index 3) always plays the best move', () => {
    const close = [{ cp: 50, pv: ['a'] }, { cp: 49, pv: ['b'] }, { cp: 48, pv: ['c'] }];
    for (const r of [0, 0.5, 0.99]) expect(pickReply(close, 3, () => r)).toBe('a');
  });
  test('low levels choose among good-enough moves', () => {
    const close = [{ cp: 50, pv: ['a'] }, { cp: -20, pv: ['b'] }, { cp: -400, pv: ['c'] }];
    expect(pickReply(close, 0, () => 0.99)).toBe('b');
    expect(pickReply(close, 2, () => 0.99)).toBe('a');
  });
  test('allowed loss is 25, 12, 5, 0 points of win chance', () => {
    // 50 -> 25 points below: about -275cp from +0
    const l = [{ cp: 0, pv: ['a'] }, { cp: -270, pv: ['b'] }];
    expect(pickReply(l, 0, () => 0.99)).toBe('b');
    expect(pickReply(l, 1, () => 0.99)).toBe('a');
  });
  test('never misses a mate in 1 above level 1', () => {
    const l = [{ mate: 1, pv: ['m'] }, { cp: 2000, pv: ['b'] }];
    for (const lvl of [1, 2, 3]) expect(pickReply(l, lvl, () => 0.99)).toBe('m');
  });
  test('only considers up to 8 lines', () => {
    const l = Array.from({ length: 12 }, (_, i) => ({ cp: 0, pv: ['m' + i] }));
    expect(pickReply(l, 0, () => 0.999)).toBe('m7');
  });
});

describe('phase', () => {
  test('opening, middlegame, endgame', () => {
    expect(phase(new Chess().fen(), 0)).toBe('opening');
    expect(phase('8/8/4k3/8/4K3/8/4P3/8 w - - 0 1', 0)).toBe('endgame');
    expect(phase(new Chess().fen(), 20)).toBe('middlegame');
  });
});

describe('toSan and uciMove', () => {
  test('converts a pv to SAN, stopping at an illegal move', () => {
    const fen = new Chess().fen();
    expect(toSan(fen, ['e2e4', 'e7e5', 'g1f3'])).toEqual(['e4', 'e5', 'Nf3']);
    expect(toSan(fen, ['e2e4', 'e2e4'])).toEqual(['e4']);
  });
  test('uciMove handles promotion', () => {
    expect(uciMove('a7a8q')).toEqual({ from: 'a7', to: 'a8', promotion: 'q' });
    expect(uciMove('e2e4')).toEqual({ from: 'e2', to: 'e4', promotion: undefined });
  });
});
