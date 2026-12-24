import { describe, test, expect } from 'vitest';
import { Chess } from 'chess.js';
import { accuracyGain, accuracyOf, buildReview, markOf, moveAccuracy, positionsToAnalyse, themeFor, whyText } from './review.ts';
import { PRIORITY } from './facts.ts';
import { judge } from './judge.ts';
import { words } from './explain.ts';
import { fill, raw } from '../content/i18n/index.ts';
import type { GameRecord, Lang, Line } from './types.ts';

/** Engine lines with the given win chance for the side to move; `best` is the first move. */
const line = (w: number, best = 'a1a1'): Line => ({ cp: -Math.log(100 / w - 1) / 0.00368208, pv: [best] });
const L = (w: number, best?: string): Line[] => [line(w, best)];
/** Evals from White's win chance for each position. */
const fromWhite = (ws: number[]): Line[][] => ws.map((w, i) => L(i % 2 ? 100 - w : w));

const rec = (pgn: string, extra: Partial<GameRecord> = {}): GameRecord =>
  ({ id: 'g', date: 1, pgn, side: 'w', opp: 1, result: 'draw', attempts: [], ...extra });

const ITALIAN = '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5';

describe('markOf and moveAccuracy', () => {
  test('markOf thresholds', () => {
    expect(markOf(0, true)).toBe('great');
    expect(markOf(2.9, false)).toBe('good');
    expect(markOf(3, false)).toBe('ok');
    expect(markOf(7, false)).toBe('inaccuracy');
    expect(markOf(11.9, false)).toBe('inaccuracy');
    expect(markOf(12, false)).toBe('mistake');
    expect(markOf(24.9, false)).toBe('mistake');
    expect(markOf(25, false)).toBe('blunder');
    expect(markOf(12, true)).toBe('mistake');
  });
  test('moveAccuracy', () => {
    expect(moveAccuracy(0)).toBe(100);
    expect(moveAccuracy(25)).toBe(37);
    expect(moveAccuracy(12)).toBe(62);
    expect(moveAccuracy(1000)).toBe(0);
  });
});

describe('positionsToAnalyse', () => {
  test('lists every position and every attempt after-position', () => {
    const r = rec(ITALIAN, { attempts: [{ ply: 4, uci: 'f3g5', san: 'Ng5' }] });
    const list = positionsToAnalyse(r);
    expect(list.map(p => p.key)).toEqual(['p0', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'a4']);
    expect(list[0]!.fen).toBe(new Chess().fen());
    const g = new Chess();
    for (const m of ['e4', 'e5', 'Nf3', 'Nc6', 'Ng5']) g.move(m);
    expect(list[7]!.fen).toBe(g.fen());
  });
});

describe('buildReview', () => {
  test('loss and great come from judge', () => {
    const evals: Line[][] = [
      [line(55, 'e2e4'), line(30, 'd2d4')], L(45, 'c7c5'), L(65, 'g1f3'), L(40, 'b8c6'), L(60, 'f1b5'), L(42, 'g8f6'), L(58)
    ];
    const r = buildReview(rec(ITALIAN, { evals }));
    r.moves.forEach((m, i) => expect(m.loss).toBeCloseTo(judge(evals[i]!, m.uci, evals[i + 1]!).loss, 8));
    expect(r.moves[0]!.mark).toBe('great');
    expect(r.moves[2]!.mark).toBe('good');
    expect(r.moves[1]!.san).toBe('e5');
    expect(r.moves[1]!.color).toBe('b');
    expect(r.moves[1]!.best).toEqual({ uci: 'c7c5', san: 'c5' });
    expect([r.done, r.total]).toEqual([7, 7]);
    expect(r.fens).toHaveLength(7);
  });

  test('players: only the child in a coach game, both in a friend game', () => {
    const evals = fromWhite([50, 50, 50, 50, 50, 50, 50]);
    expect(Object.keys(buildReview(rec(ITALIAN, { evals, side: 'b' })).players)).toEqual(['b']);
    expect(Object.keys(buildReview(rec(ITALIAN, { evals, side: null, opp: 'friend' })).players)).toEqual(['w', 'b']);
  });

  test('final checkmate is not a loss', () => {
    const evals = [L(50), L(50), L(50), L(99, 'd8h4'), null];
    const r = buildReview(rec('1. f3 e5 2. g4 Qh4#', { side: 'b', evals }));
    expect(r.moves[3]!.loss).toBe(0);
    expect(r.moves[3]!.mark).toBe('good');
    expect(r.done).toBe(5);
  });

  test('a move into stalemate from a winning position is a loss', () => {
    const start = '7k/8/6K1/8/8/8/5Q2/8 w - - 0 1';
    const r = buildReview(rec('1. Qf7', { start, evals: [L(90, 'f2f8'), null] }));
    expect(r.moves[0]!.loss).toBeCloseTo(40, 8);
    expect(r.moves[0]!.mark).toBe('blunder');
  });

  test('start FEN is used, with or without PGN headers', () => {
    const start = '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1';
    const g = new Chess(start);
    g.move('e4');
    for (const pgn of [g.pgn(), '1. e4']) {
      const r = buildReview(rec(pgn, { start }));
      expect(r.fens).toEqual([start, g.fen()]);
      expect(r.moves[0]!.san).toBe('e4');
    }
  });

  test('attempt replaces the move for accuracy and moments, not in the list', () => {
    const evals = fromWhite([50, 50, 50, 50, 50, 50, 50]);
    // The opponent wins 80 after Ng5, so White dropped from 50 to 20.
    const r = buildReview(rec(ITALIAN, { evals, attempts: [{ ply: 4, uci: 'f3g5', san: 'Ng5', after: L(80) }] }));
    const m = r.moves[4]!;
    expect(m.san).toBe('Bc4');
    expect(m.mark).toBe('good');
    expect(m.attempt).toMatchObject({ san: 'Ng5', uci: 'f3g5', mark: 'blunder' });
    expect(m.attempt!.loss).toBeCloseTo(30, 8);
    expect(r.players.w!.accuracy).toBe(Math.round((100 + 100 + moveAccuracy(30)) / 3));
    expect(r.players.w!.moments).toContain(4);
    expect([r.done, r.total]).toEqual([8, 8]);
  });

  test('an attempt that is not analysed yet leaves that move out of accuracy', () => {
    const evals = fromWhite([50, 50, 50, 50, 50, 50, 50]);
    const r = buildReview(rec(ITALIAN, { evals, attempts: [{ ply: 4, uci: 'f3g5', san: 'Ng5' }] }));
    expect(r.moves[4]!.attempt).toMatchObject({ mark: null, loss: null });
    expect(r.players.w!.accuracy).toBe(100);
    expect(r.done).toBeLessThan(r.total);
  });

  test('phases need 3 moves', () => {
    const four = buildReview(rec('1. e4 e5 2. Nf3 Nc6', { evals: fromWhite([50, 50, 50, 50, 50]) }));
    expect(four.players.w!.phases).toEqual({});
    const six = buildReview(rec(ITALIAN, { evals: fromWhite([50, 50, 50, 50, 50, 50, 50]) }));
    expect(six.players.w!.phases).toEqual({ opening: 100 });
  });

  const EIGHT = '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6';

  test('moments: worst, turning point and a great move, in game order', () => {
    // White: ply 2 crosses below 50 (loss 15), ply 4 is the only good move, ply 6 is the worst (loss 30).
    const evals = fromWhite([55, 55, 55, 40, 40, 40, 40, 10, 10]);
    evals[4] = [line(40, 'f1c4'), line(10, 'd2d4')];
    const p = buildReview(rec(EIGHT, { evals })).players.w!;
    expect(p.moments).toEqual([2, 4, 6]);
  });

  test('moments: no turning point when the player recovered, or it is the worst move', () => {
    const back = buildReview(rec(EIGHT, { evals: fromWhite([55, 55, 55, 45, 45, 60, 60, 60, 60]) }));
    expect(back.players.w!.moments).toEqual([2]);
    const same = buildReview(rec(EIGHT, { evals: fromWhite([55, 55, 55, 20, 20, 20, 20, 20, 20]) }));
    // Ply 2 is both the worst and the turning point; ply 4 is the good move found while behind.
    expect(same.players.w!.moments).toEqual([2, 4]);
  });

  test('moments: a move that lost nothing is not the turning point, though the win chance crossed 50', () => {
    const evals = fromWhite([51, 51, 51, 49, 49, 49, 49, 49, 49]);
    evals[2] = L(51, 'g1f3');
    const r = buildReview(rec(EIGHT, { evals }));
    expect(r.moves[2]!.loss).toBe(0);
    expect(r.players.w!.moments).toEqual([]);
  });

  test('moments: a taken-back move is not the turning point', () => {
    // Without the attempt, ply 2 is the turning point and ply 6 the worst. The attempt at ply 2 loses 10.
    const evals = fromWhite([55, 55, 55, 40, 40, 40, 40, 10, 10]);
    const r = buildReview(rec(EIGHT, { evals, attempts: [{ ply: 2, uci: 'd2d4', san: 'd4', after: L(55) }] }));
    expect(r.moves[2]!.attempt!.loss).toBeCloseTo(10, 8);
    expect(r.players.w!.moments).toEqual([6]);
  });

  test("moments from Black's side", () => {
    // Black: ply 1 crosses below 50 (loss 10), ply 5 is the worst (loss 32), ply 7 is a good move while far behind.
    const r = buildReview(rec(EIGHT, { side: 'b', evals: fromWhite([48, 48, 58, 58, 58, 58, 90, 90, 90]) }));
    expect(r.players.b!.moments).toEqual([1, 5, 7]);
  });

  test('moments: a good move in a hard position, only below 40', () => {
    const hard = buildReview(rec(EIGHT, { evals: fromWhite([45, 45, 35, 35, 30, 30, 38, 38, 38]) }));
    expect(hard.players.w!.moments).toEqual([4]);
    const easy = buildReview(rec(EIGHT, { evals: fromWhite([50, 50, 50, 50, 50, 50, 50, 50, 50]) }));
    expect(easy.players.w!.moments).toEqual([]);
  });

  test('weakness: a tie goes to the higher priority, and gives a theme', () => {
    // 3. Nxe5 leaves the knight to Nxe5: "hangs" and "moved twice" once each.
    const evals = [L(50), L(50), L(50), L(50), L(55, 'd2d4'), L(80, 'c6e5'), L(20)];
    const p = buildReview(rec('1. e4 e5 2. Nf3 Nc6 3. Nxe5 Nxe5', { evals })).players.w!;
    expect(p.weakness).toBe('hangs');
    expect(p.theme).toBe('hangingPiece');
  });

  test('weakness: the most frequent fact wins over priority', () => {
    const evals = [L(50), L(50), L(60, 'd2d4'), L(60, 'a7a6'), L(60, 'd2d4'), L(60, 'a6a5'), L(60, 'd2d4'), L(80, 'f8c5'), L(20)];
    const p = buildReview(rec('1. Nf3 e6 2. Ng5 a6 3. Ne4 a5 4. Nc5 Bxc5', { evals })).players.w!;
    expect(p.weakness).toBe('movedTwiceInOpening');
    expect(p.theme).toBeNull();
  });

  test('themeFor', () => {
    expect(themeFor('hangs')).toBe('hangingPiece');
    expect(themeFor('allowsFork')).toBe('fork');
    expect(themeFor('missesFork')).toBe('fork');
    expect(themeFor('missesPin')).toBe('pin');
    expect(themeFor('breaksPin')).toBe('pin');
    expect(themeFor('allowsMate')).toBe('mateIn1');
    expect(themeFor('missesMate')).toBe('mateIn2');
    expect(themeFor('backRankWeak')).toBe('backRankMate');
    expect(themeFor('kingInactiveInEndgame')).toBe('pawnEndgame');
    expect(themeFor('losesOpposition')).toBe('pawnEndgame');
    expect(themeFor('passedPawn')).toBe('pawnEndgame');
    expect(themeFor('earlyQueen')).toBeNull();
  });

  test('themeFor: endgame facts depend on a rook being on the board', () => {
    const rook = '4k3/r7/8/8/8/8/7P/K7 w - - 0 1', pawns = '4k3/8/8/8/8/8/7P/K7 w - - 0 1';
    for (const id of ['kingInactiveInEndgame', 'losesOpposition', 'passedPawn'] as const) {
      expect(themeFor(id, rook)).toBe('rookEndgame');
      expect(themeFor(id, pawns)).toBe('pawnEndgame');
      expect(themeFor(id)).toBe('pawnEndgame');
    }
    expect(themeFor('hangs', rook)).toBe('hangingPiece');
  });

  test('theme: a mistake in a rook ending is practised with rook endings', () => {
    // The king should have come to b2; h3 left it in the corner.
    const evals = [L(60, 'a1b2'), L(80, 'e8d7')];
    const summary = (start: string) => buildReview(rec('1. h3', { start, evals })).players.w!;
    const rook = summary('4k3/2r5/8/8/8/8/7P/K6R w - - 0 1');
    expect([rook.weakness, rook.theme]).toEqual(['kingInactiveInEndgame', 'rookEndgame']);
    const pawns = summary('4k3/8/8/8/8/8/7P/K7 w - - 0 1');
    expect([pawns.weakness, pawns.theme]).toEqual(['kingInactiveInEndgame', 'pawnEndgame']);
  });

  test('partial evals', () => {
    const r = buildReview(rec(ITALIAN, { evals: [L(50), L(50), L(50)] }));
    expect(r.moves.map(m => m.mark)).toEqual(['good', 'good', null, null, null, null]);
    expect(r.moves[2]!.loss).toBeNull();
    expect(r.moves[3]!.best).toBeNull();
    expect(r.players.w!.accuracy).toBe(100);
    expect([r.done, r.total]).toEqual([3, 7]);
    const none = buildReview(rec(ITALIAN));
    expect(none.players.w).toEqual({ accuracy: null, phases: {}, moments: [], weakness: null, theme: null });
  });
});

test('a partly analysed game has no moments or weakness yet', () => {
  const full: Line[][] = [L(50, 'e2e4'), L(95, 'e7e5'), L(50, 'd2d4'), L(95, 'd8h4'), L(5, 'a2a3')];
  const whole = buildReview(rec('1. f3 e5 2. g4 a6', { evals: full })).players.w!;
  expect(whole.moments.length).toBeGreaterThan(0);
  expect(whole.weakness).not.toBeNull();
  const part = buildReview(rec('1. f3 e5 2. g4 a6', { evals: full.slice(0, 4) })).players.w!;
  expect([part.moments, part.weakness, part.theme]).toEqual([[], null, null]);
  expect(part.accuracy).not.toBeNull();
});

test('a stored accuracy is used as it is; an old record has it worked out and kept', () => {
  expect(accuracyOf(rec(ITALIAN, { accuracy: { w: 42 } }))).toEqual({ w: 42 });
  const old = rec(ITALIAN, { evals: fromWhite([50, 50, 50, 50, 50, 50, 50]) });
  expect(accuracyOf(old)).toEqual({ w: 100 });
  expect(old.accuracy).toEqual({ w: 100 });
  const half = rec(ITALIAN, { evals: fromWhite([50, 50]) });
  expect(accuracyOf(half)).toBeNull();
  expect(half.accuracy).toBeUndefined();
});

describe('accuracyGain', () => {
  const good = fromWhite([50, 50, 50, 50, 50, 50, 50]);
  const bad = fromWhite([50, 50, 50, 50, 50, 20, 20]);
  const game = (id: string, evals: Line[][], extra: Partial<GameRecord> = {}) => rec(ITALIAN, { id, evals, ...extra });

  test('compares with the previous fully analysed game the child played', () => {
    const games = [game('now', good), game('friend', good, { side: null, opp: 'friend' }), game('half', good.slice(0, 3)), game('old', bad)];
    const acc = (g: GameRecord) => buildReview(g).players.w!.accuracy!;
    expect(accuracyGain(games, 'now')).toBe(acc(games[0]!) - acc(games[3]!));
    expect(accuracyGain(games, 'now')).toBeGreaterThan(0);
  });
  test('null when there is nothing earlier, no gain, or this game is not ready', () => {
    expect(accuracyGain([game('now', good)], 'now')).toBeNull();
    expect(accuracyGain([game('now', bad), game('old', good)], 'now')).toBeNull();
    expect(accuracyGain([game('now', good), game('old', good)], 'now')).toBeNull();
    expect(accuracyGain([game('now', good.slice(0, 3)), game('old', bad)], 'now')).toBeNull();
    expect(accuracyGain([game('now', good)], 'gone')).toBeNull();
  });
});

describe('whyText', () => {
  const why = (r: GameRecord, ply: number, lang: Lang = 'en', attempt?: boolean) => whyText(r, buildReview(r), ply, lang, attempt);
  /** Every wording of a fact: the one picked is random. */
  const wordings = (id: string, vars: Record<string, string>, lang: Lang = 'en') =>
    raw<string[]>(lang, `facts.${id}.say`).map(s => fill(s, words(vars, lang)));
  const sentences = (s: string) => s.split(/[.?!।](?:\s|$)/).filter(Boolean).length;

  // 1. Ra5 leaves the rook to the queen.
  const HANG = rec('1. Ra5', { start: '4k3/8/8/3q4/8/8/8/R3K3 w - - 0 1', evals: [L(50, 'a1a8'), L(95, 'd5a5')] });
  // 1. Nc3 where e4 was much better: nothing to say about why.
  const vague = (after: number) => rec('1. Nc3', { evals: [L(80, 'e2e4'), L(after, 'e7e5')] });

  test('a blunder with a computed fact uses that fact', () => {
    expect(buildReview(HANG).moves[0]!.mark).toBe('blunder');
    for (const lang of ['en', 'hi'] as const) {
      const text = why(HANG, 0, lang);
      expect(wordings('hangs', { piece: 'r', sq: 'a5' }, lang)).toContain(text);
      expect(sentences(text)).toBeLessThanOrEqual(2);
    }
  });

  test('a mistake with no fact says so and names the better move', () => {
    expect(buildReview(vague(35)).moves[0]!.mark).toBe('mistake');
    expect(why(vague(35), 0)).toBe('I found no clear reason. Better was pawn to e4.');
    expect(why(vague(35), 0, 'hi')).toBe('कोई साफ़ कारण नहीं मिला। बेहतर था प्यादा e4 पर।');
  });

  test('an inaccuracy is explained like a mistake, never as a good move', () => {
    expect(buildReview(vague(30)).moves[0]!.mark).toBe('inaccuracy');
    expect(why(vague(30), 0)).toBe('I found no clear reason. Better was pawn to e4.');
  });

  test("the engine's reply alone is not a reason", () => {
    expect(why(vague(70), 0)).toBe('I found no clear reason. Better was pawn to e4.');
  });

  test('a good move with a praise fact gives that fact', () => {
    const r = rec('1. Rd8#', { start: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', evals: [L(99, 'd1d8'), null] });
    for (const lang of ['en', 'hi'] as const) {
      const text = why(r, 0, lang);
      expect(wordings('givesMate', { piece: 'r', to: 'd8' }, lang)).toContain(text);
      expect(sentences(text)).toBeLessThanOrEqual(2);
    }
  });

  test('a good move with no praise fact is just a good move', () => {
    const r = rec(ITALIAN, { evals: fromWhite([50, 50, 50, 50, 50, 50, 50]) });
    expect(why(r, 0)).toBe('That was a good move.');
    expect(why(r, 0, 'hi')).toBe('यह अच्छी चाल थी।');
  });

  test('a great move is never explained as a slip, whatever it lost', () => {
    const rv = buildReview(vague(35));
    rv.moves[0]!.mark = 'great';
    expect(whyText(vague(35), rv, 0, 'en')).toBe('That was a good move.');
  });

  /** The neutral wording of a fault, for a move that is not the child's own. */
  const side = (id: string, vars: Record<string, string>, lang: Lang) => fill(raw<string>(lang, `review.side.${id}`), words(vars, lang));
  // Black leaves the rook to White's queen; White does the same to Black's.
  const blackHangs = (extra: Partial<GameRecord>) => rec('1... Ra4', { start: 'r3k3/8/8/8/3Q4/8/8/4K3 b - - 0 1', evals: [L(50, 'a8a1'), L(95, 'd4a4')], ...extra });

  test("the opponent's good move is praised from the opponent's side", () => {
    const evals = fromWhite([50, 50, 50, 50, 50]);
    for (const extra of [{ side: 'w' }, { side: null, opp: 'friend' }] as const) {
      const r = rec('1. e4 d5 2. h3 dxe4', { evals, ...extra });
      expect(wordings('winsMaterial', { piece: 'p', sq: 'e4' })).toContain(why(r, 3));
    }
  });

  test("the coach's blunder is told in the third person", () => {
    for (const lang of ['en', 'hi'] as const)
      expect(why(blackHangs({ side: 'w' }), 0, lang)).toBe(side('hangs', { piece: 'r', sq: 'a4' }, lang));
    expect(why(blackHangs({ side: 'w' }), 0)).toBe('After this move, the rook on a4 can be taken.');
  });

  test('a friend game is told in the third person for White and Black', () => {
    const friend = { side: null, opp: 'friend' } as const;
    for (const lang of ['en', 'hi'] as const) {
      expect(why({ ...HANG, ...friend }, 0, lang)).toBe(side('hangs', { piece: 'r', sq: 'a5' }, lang));
      expect(why(blackHangs(friend), 0, lang)).toBe(side('hangs', { piece: 'r', sq: 'a4' }, lang));
    }
  });

  test('every fault fact has a one-sentence neutral wording', () => {
    const notFaults = ['threat', 'bestMove', 'worstPiece', 'winsMaterial', 'makesFork', 'givesMate', 'stopsThreat'];
    for (const lang of ['en', 'hi'] as const) {
      const all = raw<Record<string, string>>(lang, 'review.side') ?? {};
      expect(Object.keys(all).sort()).toEqual(Object.keys(PRIORITY).filter(id => !notFaults.includes(id)).sort());
      for (const s of Object.values(all)) expect(sentences(s), s).toBe(1);
    }
  });

  test('taking back after an even trade is not praised as winning material', () => {
    const r = rec('1... Bxc3 2. bxc3', { start: '4k3/8/8/8/1b6/2N5/1P6/K7 b - - 0 1', evals: [L(50), L(50), L(50)] });
    expect(why(r, 1)).toBe('That was a good move.');
  });

  test('attempt: the taken-back try is explained, not the corrected move', () => {
    const r = rec('1. Ra8+', {
      start: HANG.start, evals: [L(50, 'a1a8'), L(50, 'e8e7')],
      attempts: [{ ply: 0, uci: 'a1a5', san: 'Ra5', after: L(95, 'd5a5') }]
    });
    expect(why(r, 0)).toBe('That was a good move.');
    expect(wordings('hangs', { piece: 'r', sq: 'a5' })).toContain(why(r, 0, 'en', true));
  });

  test('attempt: without one at that ply it is the same as the move', () => {
    expect(why(HANG, 0, 'hi', true)).not.toBe('');
    expect(why(vague(35), 0, 'en', true)).toBe(why(vague(35), 0));
  });

  test('nothing is said about a move that is not analysed or not there', () => {
    expect(why(rec(ITALIAN), 0)).toBe('');
    expect(why(HANG, 5)).toBe('');
  });
});
