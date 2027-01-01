import { describe, test, expect } from 'vitest';
import { buildReview } from './review.ts';
import { tell } from './why.ts';
import { PRIORITY } from './facts.ts';
import { raw } from '../content/i18n/index.ts';
import type { GameRecord, Lang, Line } from './types.ts';

/** Engine lines with the given win chance for the side to move. */
const L = (w: number, ...pv: string[]): Line[] => [{ cp: -Math.log(100 / w - 1) / 0.00368208, pv }];
const rec = (pgn: string, extra: Partial<GameRecord> = {}): GameRecord => ({ id: 'g', date: 1, pgn, side: 'w', opp: 1, result: 'draw', attempts: [], ...extra });
const told = (r: GameRecord, ply = 0, lang: Lang = 'en', attempt?: boolean) => tell(r, buildReview(r), ply, lang, attempt);
const say = (...a: Parameters<typeof told>) => told(...a).lines;
const sentences = (s: string) => s.split(/[.?!।](?:\s|$)/).filter(Boolean).length;

// 1. Ra5 leaves the rook to the queen; Ra8+ kept it.
const HANG = rec('1. Ra5', { start: '4k3/8/8/3q4/8/8/8/R3K3 w - - 0 1', evals: [L(50, 'a1a8', 'e8e7'), L(95, 'd5a5')] });
const friend = { side: null, opp: 'friend' } as const;

describe('a move that lost something', () => {
  test('says what went wrong, then the better move and what it does', () => {
    expect(say(HANG)).toEqual(['After this move I can win your rook on a5.', 'Better was rook to a8, and the rook is not lost.']);
    expect(say(HANG, 0, 'hi')).toEqual(['इस चाल के बाद मैं a5 पर आपका रूक जीत सकता हूँ।', 'बेहतर चाल थी रूक a8 पर, उससे रूक बच जाता।']);
  });

  test('is told without "I" and "you" to friends, for the opponent, and in a ladder game', () => {
    for (const extra of [friend, { side: 'b' }, { opp: 'ladder' }] as const)
      expect(say({ ...HANG, ...extra })[0]).toBe('After this move, the rook on a5 can be taken.');
  });

  test('a piece that could have been won is named, and the line shown is the better one', () => {
    const r = rec('1. Kf1', { start: '4k3/8/8/3n4/4P3/8/8/4K3 w - - 0 1', evals: [L(90, 'e4d5', 'e8d7', 'e1d2'), L(60, 'd5f6', 'f1f2')] });
    expect(say(r)).toEqual(['You could have won the knight on d5.', 'Better was pawn takes on d5.']);
    expect(say({ ...r, ...friend })[0]).toBe('The knight on d5 could have been won here.');
    expect(told(r).ahead).toEqual({ fen: r.start, moves: ['e4d5', 'e8d7', 'e1d2'], bad: false });
  });

  test('no piece is said to be won when the line only trades it', () => {
    // Knight takes knight, pawn takes back.
    const r = rec('1. Kf1', { start: '4k3/8/4p3/3n4/8/4N3/8/4K3 w - - 0 1', evals: [L(80, 'e3d5', 'e6d5', 'e1d2'), L(60, 'e8e7', 'f1f2')] });
    expect(say(r).join(' ')).not.toMatch(/won|cost/);
  });

  test('a piece lost only later in the line is named', () => {
    // The bishop is not taken at once: a check comes first.
    const r = rec('1. h3', { start: '3q1k2/8/8/8/8/8/1B5P/6K1 w - - 0 1', evals: [L(50, 'g1g2', 'f8f7', 'b2c3'), L(95, 'd8d1', 'g1g2', 'd1e2', 'g2g1', 'e2b2', 'g1f1')] });
    expect(say(r)[0]).toBe('A few moves later, this costs you your bishop.');
    expect(say({ ...r, ...friend })[0]).toBe('A few moves later, this move loses the bishop.');
    expect(told(r).ahead).toEqual({ fen: r.start, moves: ['h2h3', 'd8d1', 'g1g2', 'd1e2', 'g2g1', 'e2b2'], bad: true });
  });

  test('a fork says more than the pawn it takes', () => {
    // Knight takes the g2 pawn and hits the king on e1 and the rook on h4.
    const r = rec('1. a3', { start: '6k1/8/8/8/5n1R/8/P5P1/4K3 w - - 0 1', evals: [L(60, 'h4f4', 'g8g7', 'e1e2'), L(80, 'f4g2', 'e1f2', 'g2h4')] });
    expect(say(r)[0]).toBe('You could have won the knight on f4.');
    const s = { ...r, evals: [L(60, 'g2g3', 'f4d5', 'h4d4'), r.evals![1]!] };
    expect(say(s)[0]).toBe('Now my knight can jump to g2 and attack two of your pieces at once.');
  });

  test('with no weighty reason it names the strongest reply and what that does', () => {
    const vague = rec('1. Nc3', { evals: [L(80, 'e2e4'), L(35, 'e7e5')] });
    expect(say(vague)).toEqual(['The strongest reply now is pawn to e5, taking space in the centre.', 'Better was pawn to e4, taking space in the centre.']);
    expect(say(vague, 0, 'hi')).toEqual(['अब सबसे अच्छा जवाब है प्यादा e5 पर, उससे बीच में जगह मिलती है।', 'बेहतर चाल थी प्यादा e4 पर, उससे बीच में जगह मिलती।']);
  });

  test('a quiet drawback of the move itself comes before a harmless reply, and the better line is the one shown', () => {
    const r = rec('1. f3', { evals: [L(55, 'e2e4', 'e7e5', 'g1f3'), L(55, 'e7e5')] });
    expect(say(r)[0]).toBe('This pawn stood guard near the king, and now the king is more open.');
    expect(told(r).ahead?.bad).toBe(false);
  });

  test('where a mate was allowed, the better move is the one without it', () => {
    const r = rec('1. f3 e5 2. g4', { evals: [L(50, 'e2e4'), L(50, 'e7e5'), L(45, 'e2e3', 'd8h4'), [{ mate: 1, pv: ['d8h4'] }]] });
    expect(say(r, 2)[1]).toBe('Better was pawn to e3, and there is no checkmate.');
  });

  test('the taken-back try is explained, not the corrected move', () => {
    const r = rec('1. Ra8+', { start: HANG.start, evals: [L(50, 'a1a8'), L(50, 'e8e7')], attempts: [{ ply: 0, uci: 'a1a5', san: 'Ra5', after: L(95, 'd5a5') }] });
    expect(say(r, 0, 'en', true)[0]).toBe('After this move I can win your rook on a5.');
    expect(told(r, 0, 'en', true).ahead).toEqual({ fen: HANG.start, moves: ['a1a5', 'd5a5'], bad: true });
    expect(say(r)[0]).not.toContain('win your rook');
  });
});

describe('a good move', () => {
  const even = (pgn: string, start?: string) => rec(pgn, { start, evals: Array.from({ length: 8 }, () => L(50, 'a2a3')) });
  test('says what it did', () => {
    const italian = even('1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. O-O');
    expect(say(italian, 0)).toEqual(['This move takes space in the centre.']);
    expect(say(italian, 2)).toEqual(['This move attacks the pawn on e5.']);
    expect(say(italian, 4)).toEqual(['This move brings a new piece into the game.']);
    expect(say(italian, 6)).toEqual(['Castling brings the king to safety and the rook into the game.']);
    expect(say(rec('1. Rd8#', { start: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', evals: [L(99, 'd1d8'), null] }))).toEqual(['This rook move to d8 is checkmate.']);
  });
  test('taking back after an even trade is not called winning material', () => {
    expect(say(even('1... Bxc3 2. bxc3', '4k3/8/8/8/1b6/2N5/1P6/K7 b - - 0 1'), 1)).toEqual(['This move takes back on c3.']);
  });
  test('a threat of mate, and stopping one, say so', () => {
    // Scholar's mate: the queen and the bishop both look at f7.
    const r = even('1. e4 e5 2. Bc4 Nc6 3. Qh5 Qe7');
    expect(say(r, 4)).toEqual(['This move threatens checkmate next move.']);
    expect(say(r, 5)).toEqual(['This move stops a checkmate.']);
  });
  test('is only called safe when nothing can be won next move', () => {
    expect(say(even('1. Kf1', '4k3/8/8/3p4/8/8/3P4/4K3 w - - 0 1'))).toEqual(['A safe move, nothing can be won against it next turn.']);
    // The rook on a1 can be taken whatever the king does.
    expect(say(even('1. Kg1', '4k3/8/8/8/q7/8/8/R4K2 w - - 0 1'))).toEqual(['A good move, the position did not get worse.']);
  });
  test('has no line to play on', () => { expect(told(even('1. e4')).ahead).toBeNull(); });
});

test('nothing is said before the move is analysed, or at the start', () => {
  expect(told(rec('1. e4'))).toEqual({ lines: [], ahead: null });
  expect(told(HANG, -1)).toEqual({ lines: [], ahead: null });
});

test('every sentence is one sentence, and both languages have the same ones', () => {
  for (const group of ['side', 'missed', 'missedSide', 'would', 'did']) {
    const [en, hi] = (['en', 'hi'] as const).map(l => raw<Record<string, string>>(l, 'review.' + group));
    expect(Object.keys(hi!)).toEqual(Object.keys(en!));
    for (const s of [...Object.values(en!), ...Object.values(hi!)]) expect(sentences(s), s).toBe(1);
  }
  const notFaults = ['threat', 'bestMove', 'worstPiece', 'winsMaterial', 'makesFork', 'givesMate', 'stopsThreat'];
  expect(Object.keys(raw<object>('en', 'review.side')).sort()).toEqual(Object.keys(PRIORITY).filter(id => !notFaults.includes(id)).sort());
});
