import { describe, expect, test } from 'vitest';
import type { GameRecord, Line, Thought } from './types.ts';
import { asksAt, habitOf, replyTo } from './think.ts';
import { buildReview } from './review.ts';
import { fresh } from './srs.ts';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const rec = (x: Partial<GameRecord> = {}): GameRecord => ({ id: 'g', date: 1, pgn: '1. f3 e5 2. g4 Qh4#', side: 'w', opp: 1, result: 'b', attempts: [], ...x });
const L = (cp: number, ...pv: string[]): Line[] => [{ cp, pv }];
const EVALS: (Line[] | null)[] = [L(20, 'e2e4'), L(200, 'e7e5'), L(-200, 'e2e3'), [{ mate: 1, pv: ['d8h4'] }], null];

describe('replyTo says only what the position shows', () => {
  test.each<[string, string, Thought, string, Record<string, string>]>([
    [START, 'e2e4', 'attack', 'attackNo', {}],
    // The bishop comes to b5 and looks at the knight on c6.
    ['r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', 'f1b5', 'attack', 'attackYes', { target: 'n' }],
    ['rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'd1h5', 'attack', 'attackYes', { target: 'p' }],
    ['rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'e4d5', 'attack', 'attackTake', {}],
    ['4k3/8/8/8/8/8/8/R3K3 w - - 0 1', 'a1a8', 'attack', 'attackCheck', {}],
    [START, 'e2e4', 'defend', 'defendNone', {}],
    // The rook on d8 takes the knight on d4 for nothing: a king move leaves it there, a knight move saves it.
    ['3rk3/8/8/8/3N4/8/8/4K3 w - - 0 1', 'e1f1', 'defend', 'defendStill', { sq: 'd4' }],
    ['3rk3/8/8/8/3N4/8/8/4K3 w - - 0 1', 'd4f3', 'defend', 'defendDone', { sq: 'f3' }],
    ['4k3/8/8/8/8/8/8/r3K3 w - - 0 1', 'e1e2', 'defend', 'defendCheck', {}],
    [START, 'g1f3', 'place', 'placeYes', {}],
    ['4k3/8/8/8/3N4/8/8/4K3 w - - 0 1', 'd4b3', 'place', 'placeNo', {}],
    [START, 'e2e4', 'hurry', 'hurry', {}], [START, 'e2e4', 'missed', 'missed', {}]
  ])('%s %s %s', (fen, uci, a, id, vars) => expect(replyTo(fen, uci, a)).toEqual({ id, vars }));
});

describe('asksAt', () => {
  test("only the learner's own costly key moments, in a fully analysed game", () => {
    const r = rec({ evals: EVALS }), at = asksAt(r, buildReview(r));
    expect(at).toContain(2);
    expect(at.every(p => p % 2 === 0)).toBe(true);
    expect(asksAt(rec({ evals: EVALS.slice(0, 3) }), buildReview(rec({ evals: EVALS.slice(0, 3) })))).toEqual([]);
    const friend = rec({ evals: EVALS, side: null, opp: 'friend' });
    expect(asksAt(friend, buildReview(friend))).toEqual([]);
  });
});

describe('habitOf', () => {
  const at = (...games: Thought[][]) => { const s = fresh(); s.games = games.map((ts, i) => rec({ id: 'g' + i, thoughts: Object.fromEntries(ts.map((x, j) => [j * 2, x])) })); return s; };
  test('needs four answers and one of them in at least half', () => {
    expect(habitOf(fresh())).toBeNull();
    expect(habitOf(at(['hurry', 'hurry', 'hurry']))).toBeNull();
    expect(habitOf(at(['hurry', 'hurry'], ['attack', 'place']))).toEqual({ thought: 'hurry', n: 2, of: 4 });
    expect(habitOf(at(['hurry', 'missed', 'attack', 'place']))).toBeNull();
  });
  test('the newest twelve count, so an old habit goes away', () => {
    expect(habitOf(at(Array(12).fill('missed'), Array(20).fill('hurry')))).toEqual({ thought: 'missed', n: 12, of: 12 });
  });
});
