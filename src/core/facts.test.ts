// Each fact: a position where it is true, one where it is false, and a tricky one (PRD 8.2).
// Engine lines are written by hand so the tests are fast and exact; the facts must follow from them.
import { describe, test, expect } from 'vitest';
import { Chess } from 'chess.js';
import { facts, goodFacts, PRIORITY, worstPiece, standing, pinBy, forkTargets, between, isPassed, inOpposition, load, type FactId } from './facts.ts';
import type { Line } from './types.ts';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const L = (pv: string[], s: { cp?: number; mate?: number } = { cp: 0 }): Line[] => [{ ...s, pv }];
function ids(fen: string, move: string, before: Line[], after: Line[] | null, ply?: number) {
  return facts({ fen, move, before, after, ply }).map(f => f.id);
}
function get(fen: string, move: string, before: Line[], after: Line[] | null, id: FactId, ply?: number) {
  return facts({ fen, move, before, after, ply }).find(f => f.id === id);
}

type Case = [name: string, fen: string, move: string, before: Line[], after: Line[] | null, expected: boolean, ply?: number];
const table: Record<string, Case[]> = {
  hangs: [
    ['rook left where the queen takes it', '4k3/8/8/3q4/8/8/8/R3K3 w - - 0 1', 'a1a5', L(['a1a8']), L(['d5a5'], { cp: 900 }), true],
    ['defended rook, queen would lose out', '4k3/8/8/3q4/1P6/8/8/R3K3 w - - 0 1', 'a1a5', L(['a1a8']), L(['d5a5'], { cp: 0 }), false],
    ['defended knight taken by a cheaper pawn', '4k3/8/4p3/8/4P3/2N5/8/4K3 w - - 0 1', 'c3d5', L(['e1e2']), L(['e6d5'], { cp: 300 }), true]
  ],
  allowsMate: [
    ['mate in 2 next', '6k1/8/3b4/8/7q/8/5PP1/6K1 w - - 0 1', 'f2f3', L(['g2g3']), L(['h4h2', 'g1f1', 'h2h1'], { mate: 2 }), true],
    ['no mate', '6k1/8/3b4/8/7q/8/5PP1/6K1 w - - 0 1', 'g2g3', L(['g2g3']), L(['h4h3'], { cp: 50 }), false],
    ['being mated by the learner is not allowing mate', '6k1/8/3b4/8/7q/8/5PP1/6K1 w - - 0 1', 'f2f3', L(['g2g3']), L(['h4h2'], { mate: -3 }), false]
  ],
  backRankWeak: [
    ['rook leaves the back rank', '3r2k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', 'a1a7', L(['a1a8']), L(['d8d1'], { mate: 1 }), true],
    ['mate on the second rank is not back rank', '6k1/8/3b4/8/7q/8/5PP1/6K1 w - - 0 1', 'f2f3', L(['g2g3']), L(['h4h2', 'g1f1', 'h2h1'], { mate: 2 }), false],
    ['king off the back rank', '3r4/5pk1/8/8/8/6K1/5PPP/R7 w - - 0 1', 'a1a7', L(['a1a8']), L(['d8d1'], { mate: 3 }), false]
  ],
  missesMate: [
    ['mate in one missed', '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', 'h2h3', L(['d1d8'], { mate: 1 }), L(['g8f8'], { cp: -700 }), true],
    ['mate found', '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', 'd1d8', L(['d1d8'], { mate: 1 }), null, false],
    ['a different mate is fine', '6k1/5ppp/8/8/8/8/5PPP/3RR1K1 w - - 0 1', 'e1e8', L(['d1d8'], { mate: 1 }), L([], { mate: 0 }), false]
  ],
  stalemateRisk: [
    ['queen takes the last squares', 'k7/8/8/2Q5/8/8/8/K7 w - - 0 1', 'c5b6', L(['c5c6']), null, true],
    ['check leaves a move', 'k7/8/8/2Q5/8/8/8/K7 w - - 0 1', 'c5c6', L(['c5c6']), null, false],
    ['checkmate is not stalemate', 'k7/8/1K6/8/8/8/8/2Q5 w - - 0 1', 'c1c8', L(['c1c8'], { mate: 1 }), null, false]
  ],
  allowsFork: [
    ['knight forks king and rook', '4k3/8/8/1R6/5n2/8/8/4K3 w - - 0 1', 'b5b2', L(['b5b8']), L(['f4d3'], { cp: 400 }), true],
    ['knight move that hits nothing', '4k3/8/8/1R6/5n2/8/8/4K3 w - - 0 1', 'b5b2', L(['b5b8']), L(['f4h3'], { cp: 0 }), false],
    ['two defended pawns are not a fork', '4k3/8/8/1n6/8/8/P3P3/R3K3 w - - 0 1', 'e1f1', L(['e1d2']), L(['b5c3'], { cp: 0 }), false]
  ],
  missesFork: [
    ['knight fork on c7', 'r3k2r/ppp2ppp/2n5/3N4/8/8/PPP2PPP/R3K2R w KQkq - 0 1', 'a2a3', L(['d5c7'], { cp: 500 }), L(['e8c8'], { cp: 0 }), true],
    ['fork played', 'r3k2r/ppp2ppp/2n5/3N4/8/8/PPP2PPP/R3K2R w KQkq - 0 1', 'd5c7', L(['d5c7'], { cp: 500 }), null, false],
    ['a check that hits only the king', '2k5/1p6/p7/8/2N5/8/8/4K3 w - - 0 1', 'e1e2', L(['c4b6'], { cp: 100 }), L(['c8c7']), false]
  ],
  missesPin: [
    ['bishop pins knight to king', '4k3/8/2n5/8/8/8/8/4KB2 w - - 0 1', 'e1e2', L(['f1b5'], { cp: 200 }), L(['e8e7']), true],
    ['pin played', '4k3/8/2n5/8/8/8/8/4KB2 w - - 0 1', 'f1b5', L(['f1b5']), null, false],
    ['cheaper piece behind is not a pin', '4k3/3n4/2r5/8/8/8/8/4KB2 w - - 0 1', 'e1e2', L(['f1b5'], { cp: 100 }), L(['e8e7']), false]
  ],
  breaksPin: [
    ['pinned knight moves, queen falls', '4k3/8/1b6/8/3N4/8/5Q2/4K3 w - - 0 1', 'd4f5', L(['e1d1']), L(['b6f2'], { cp: 600 }), true],
    ['bishop moves along the line', '4k3/8/1b6/8/3B4/8/5Q2/4K3 w - - 0 1', 'd4c5', L(['e1d1']), L(['b6c5'], { cp: 300 }), false],
    ['threat is not a capture', '4k3/8/1b6/8/3N4/8/5Q2/4K3 w - - 0 1', 'd4f5', L(['e1d1']), L(['b6c7'], { cp: 0 }), false]
  ],
  losesExchange: [
    ['defended rook taken by a knight', '4k3/8/8/4n3/8/8/2P5/3RK3 w - - 0 1', 'd1d3', L(['e1e2']), L(['e5d3'], { cp: 200 }), true],
    ['undefended rook simply hangs', '4k3/8/8/4n3/8/8/8/3RK3 w - - 0 1', 'd1d3', L(['e1e2']), L(['e5d3'], { cp: 500 }), false],
    ['a queen for a knight is hanging, not an exchange', '4k3/8/8/4n3/8/8/2P5/3QK3 w - - 0 1', 'd1d3', L(['e1e2']), L(['e5d3'], { cp: 600 }), false]
  ],
  earlyQueen: [
    ['queen out on move two', 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'd1h5', L(['g1f3']), L(['b8c6']), true, 2],
    ['queen moves after development', 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 6 5', 'd1e2', L(['e1g1']), L(['e8g8']), false, 8],
    ['queen in an endgame', '4k3/8/8/8/8/8/8/3QK3 w - - 0 40', 'd1d5', L(['d1d7']), L(['e8f8']), false]
  ],
  movedTwiceInOpening: [
    ['knight moves again', 'rnbqkbnr/pppp1ppp/8/4p3/8/5N2/PPPPPPPP/RNBQKB1R w KQkq - 0 2', 'f3g5', L(['e2e4']), L(['d8g5']), true, 2],
    ['first knight move', START, 'g1f3', L(['e2e4']), L(['e7e5']), false, 0],
    ['moving again once developed is fine', 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 6 5', 'f3g5', L(['e1g1']), L(['e8g8']), false, 8]
  ],
  undevelopedPieces: [
    ['flank pawn with pieces at home', 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 5', 'h2h3', L(['g1f3']), L(['g8f6']), true, 8],
    ['too early to say', 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'h2h3', L(['g1f3']), L(['g8f6']), false, 2],
    ['a central pawn move', 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 5', 'd2d4', L(['g1f3']), L(['e5d4']), false, 8]
  ],
  givesUpCentre: [
    ['edge pawn instead of the centre', START, 'a2a3', L(['e2e4']), L(['e7e5']), true, 0],
    ['a developing move', START, 'g1f3', L(['e2e4']), L(['d7d5']), false, 0],
    ['best was also on the edge', START, 'a2a3', L(['h2h3']), L(['e7e5']), false, 0]
  ],
  openFileForRook: [
    ['rook to the open d file', '4k3/pp4pp/8/8/8/8/PP4PP/3RK3 w - - 0 1', 'a2a3', L(['d1d7'], { cp: 200 }), L(['e8f8']), true],
    ['the learner moved a rook too', '4k3/pp4pp/8/8/8/8/PP4PP/3RK3 w - - 0 1', 'd1d2', L(['d1d7'], { cp: 200 }), L(['e8f8']), false],
    ['file has an own pawn', '4k3/pp4pp/8/8/8/8/PPP3PP/R3K3 w - - 0 1', 'a2a3', L(['a1c1'], { cp: 50 }), L(['e8f8']), false]
  ],
  passedPawn: [
    ['passed pawn should run', '8/8/4k3/8/1P6/8/8/4K3 w - - 0 1', 'e1d2', L(['b4b5'], { cp: 500 }), L(['e6d6']), true],
    ['pawn is not passed', '8/8/p3k3/8/1P6/8/8/4K3 w - - 0 1', 'e1d2', L(['b4b5'], { cp: 50 }), L(['e6d6']), false],
    ['not an endgame yet', 'r1bqk2r/8/8/1P6/8/8/8/R1BQK2R w - - 0 20', 'e1f1', L(['b5b6'], { cp: 50 }), L(['e8f8']), false, 38]
  ],
  kingInactiveInEndgame: [
    ['king stays in the corner', '7k/8/8/8/4p3/8/7P/K7 w - - 0 1', 'h2h3', L(['a1b2'], { cp: 0 }), L(['h8g7']), true],
    ['the learner moved the king', '7k/8/8/8/4p3/8/7P/K7 w - - 0 1', 'a1a2', L(['a1b2'], { cp: 0 }), L(['h8g7']), false],
    ['king already central', '7k/8/8/8/3Kp3/8/7P/8 w - - 0 1', 'h2h3', L(['d4e5'], { cp: 0 }), L(['h8g7']), false]
  ],
  losesOpposition: [
    ['king steps aside', '8/4k3/8/3K4/8/4P3/8/8 w - - 0 1', 'd5c5', L(['d5e5'], { cp: 580 }), L(['e7d7'], { cp: 0 }), true],
    ['pieces on the board', '8/4k3/8/3K4/8/4P3/8/R7 w - - 0 1', 'd5c5', L(['d5e5'], { cp: 900 }), L(['e7d7'], { cp: -900 }), false],
    ['a pawn move also gives it up', '8/4k3/8/3K4/8/4P3/8/8 w - - 0 1', 'e3e4', L(['d5e5'], { cp: 580 }), L(['e7d7'], { cp: 0 }), true]
  ],
  kingStuckInCentre: [
    ['king walks instead of castling', 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'e1e2', L(['g1f3']), L(['g8f6']), true, 2],
    ['castling', 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 6 5', 'e1g1', L(['e1g1']), null, false, 8],
    ['king walks in an endgame', '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1', 'e1d2', L(['e1d2']), null, false]
  ]
};

describe('each fact: true, false and tricky (PRD 8.2)', () => {
  for (const [id, cases] of Object.entries(table)) {
    describe(id, () => {
      for (const [name, fen, move, before, after, expected, ply] of cases)
        test(`${expected ? 'fires' : 'does not fire'}: ${name}`, () => {
          expect(ids(fen, move, before, after, ply).includes(id as FactId)).toBe(expected);
        });
    });
  }
});

describe('facts carry the right details', () => {
  test('hangs names the piece and square', () => {
    expect(get('4k3/8/8/3q4/8/8/8/R3K3 w - - 0 1', 'a1a5', L(['a1a8']), L(['d5a5'], { cp: 900 }), 'hangs')?.vars).toEqual({ piece: 'r', sq: 'a5' });
  });
  test('bestMove and threat are always given when they exist', () => {
    const f = facts({ fen: '4k3/8/8/3q4/8/8/8/R3K3 w - - 0 1', move: 'a1a5', before: L(['a1a8']), after: L(['d5a5'], { cp: 900 }) });
    expect(f.find(x => x.id === 'bestMove')?.vars.san).toBe('Ra8+');
    expect(f.find(x => x.id === 'threat')?.vars).toMatchObject({ san: 'Qxa5+', captured: 'r' });
  });
  test('the best move itself produces no bestMove fact', () => {
    expect(ids(START, 'e2e4', L(['e2e4']), null)).not.toContain('bestMove');
  });
  test('facts are sorted by priority', () => {
    const f = facts({ fen: '3r2k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', move: 'a1a7', before: L(['a1a8']), after: L(['d8d1'], { mate: 1 }) });
    expect(f.map(x => x.id).slice(0, 2)).toEqual(['allowsMate', 'backRankWeak']);
    for (let i = 1; i < f.length; i++) expect(f[i - 1]!.priority).toBeGreaterThanOrEqual(f[i]!.priority);
  });
  test('an illegal move gives no facts', () => {
    expect(facts({ fen: START, move: 'e2e5', before: L(['e2e4']), after: null })).toEqual([]);
  });
});

describe('helpers', () => {
  test('worstPiece is the least active piece', () => {
    expect(worstPiece('4k3/8/8/8/8/8/5PPP/4K1NR w - - 0 1', 'w')).toEqual({ piece: 'r', sq: 'h1' });
    expect(worstPiece('4k3/8/8/8/8/8/8/4K3 w - - 0 1', 'w')).toBeNull();
    expect(worstPiece('4k3/8/8/8/8/8/5PPP/4K1NR b - - 0 1', 'w')).toEqual({ piece: 'r', sq: 'h1' });
  });
  test('standing in words', () => {
    expect(standing({ cp: 0, pv: [] })).toBe('equal');
    expect(standing({ cp: 300, pv: [] })).toBe('better');
    expect(standing({ mate: 2, pv: [] })).toBe('winning');
    expect(standing({ cp: -900, pv: [] })).toBe('losing');
    expect(standing(undefined)).toBe('equal');
  });
  test('geometry', () => {
    expect(between('b6', 'f2')).toEqual(['c5', 'd4', 'e3']);
    expect(between('a1', 'b3')).toBeNull();
    expect(pinBy(load('4k3/8/2n5/1B6/8/8/8/4K3 b - - 0 1'), 'b5')).toEqual(['c6', 'e8']);
    expect(forkTargets(load('r3k2r/ppN2ppp/2n5/8/8/8/PPP2PPP/R3K2R b KQkq - 0 1'), 'c7').sort()).toEqual(['a8', 'e8']);
    expect(isPassed(load('8/8/4k3/8/1P6/8/8/4K3 w - - 0 1'), 'b4')).toBe(true);
    expect(inOpposition(load('8/4k3/8/4K3/8/4P3/8/8 b - - 0 1'))).toBe(true);
  });
});

describe('goodFacts: what a good move did', () => {
  const good = (fen: string, move: string) => goodFacts({ fen, move, before: [], after: null });
  const found = (fen: string, move: string) => good(fen, move).map(f => f.id);
  // A knight attacked by a pawn.
  const ATTACKED = '4k3/8/8/8/3p4/2N5/8/4K3 w - - 0 1';

  test('winsMaterial: an undefended piece is taken', () => {
    expect(good('4k3/8/8/3n4/8/8/8/3RK3 w - - 0 1', 'd1d5')).toEqual([{ id: 'winsMaterial', priority: PRIORITY.winsMaterial, vars: { piece: 'n', sq: 'd5' } }]);
  });
  test('winsMaterial: a defended piece worth more than its captor, but not an even trade', () => {
    expect(found('4k3/8/4p3/3n4/4P3/8/8/4K3 w - - 0 1', 'e4d5')).toContain('winsMaterial');
    expect(found('3rk3/8/8/3r4/8/8/8/3RK3 w - - 0 1', 'd1d5')).not.toContain('winsMaterial');
  });
  test('winsMaterial: en passant names the square of the pawn taken', () => {
    expect(good('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', 'e5d6')[0]?.vars).toEqual({ piece: 'p', sq: 'd5' });
  });
  test('makesFork: a knight forks king and rook', () => {
    expect(good('r3k3/8/8/3N4/8/8/8/4K3 w q - 0 1', 'd5c7')).toEqual([{ id: 'makesFork', priority: PRIORITY.makesFork, vars: { piece: 'n', to: 'c7' } }]);
  });
  test('makesFork: a promotion names the new piece, not the pawn', () => {
    expect(good('8/2q1P1k1/8/8/8/8/8/4K3 w - - 0 1', 'e7e8n')).toEqual([{ id: 'makesFork', priority: PRIORITY.makesFork, vars: { piece: 'n', to: 'e8' } }]);
  });
  /** Material facts for White's b2xc3, after Black's bishop took what stood on c3. */
  const recapture = (onC3: string) => {
    const start = `4k3/8/8/8/1b6/2${onC3}5/1P6/6K1 b - - 0 1`;
    const after = new Chess(start).move('Bxc3').after;
    return goodFacts({ fen: after, move: 'b2c3', before: [], after: null, prev: { fen: start, move: 'b4c3' } }).map(f => f.id);
  };
  test('winsMaterial: not for taking back after an even trade, or after losing more', () => {
    expect(recapture('N')).not.toContain('winsMaterial');
    expect(recapture('R')).not.toContain('winsMaterial');
  });
  test('winsMaterial: taking back counts when the two moves gain', () => {
    expect(recapture('P')).toContain('winsMaterial');
  });
  test('winsMaterial: the gain counts the piece that can be taken back in turn', () => {
    // A rook took the knight; the bishop that takes the rook can be taken by a pawn: 5 - 3 - 3.
    const start = '2r1k3/8/8/8/3p4/2N5/3B4/6K1 b - - 0 1';
    const fen = new Chess(start).move('Rxc3').after;
    const x = { fen, move: 'd2c3', before: [], after: null };
    expect(goodFacts(x).map(f => f.id)).toContain('winsMaterial');
    expect(goodFacts({ ...x, prev: { fen: start, move: 'c8c3' } }).map(f => f.id)).not.toContain('winsMaterial');
  });
  test('givesMate: a mating move', () => {
    expect(good('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', 'd1d8')).toEqual([{ id: 'givesMate', priority: PRIORITY.givesMate, vars: { piece: 'r', to: 'd8' } }]);
  });
  test('makesFork: not a move that hits nothing, nor a check that hits only the king', () => {
    expect(found('r3k3/8/8/3N4/8/8/8/4K3 w q - 0 1', 'd5e3')).toEqual([]);
    expect(found('2k5/1p6/p7/8/2N5/8/8/4K3 w - - 0 1', 'c4b6')).toEqual([]);
  });
  test('givesMate: not a check with a way out, nor stalemate', () => {
    expect(found('6k1/5pp1/7p/8/8/8/5PPP/3R2K1 w - - 0 1', 'd1d8')).not.toContain('givesMate');
    expect(found('k7/8/8/2Q5/8/8/8/K7 w - - 0 1', 'c5b6')).not.toContain('givesMate');
  });
  test('stopsThreat: the attacked piece moves to safety', () => {
    expect(good(ATTACKED, 'c3e4')).toEqual([{ id: 'stopsThreat', priority: PRIORITY.stopsThreat, vars: { piece: 'n', sq: 'c3' } }]);
  });
  test('stopsThreat: not when the piece can still be taken', () => {
    expect(found(ATTACKED, 'e1e2')).toEqual([]);
    expect(found('4k3/8/8/r7/8/8/8/R3K3 w - - 0 1', 'a1a2')).toEqual([]);
  });
  test('stopsThreat: not when a bigger piece is left to be taken', () => {
    expect(found('4k3/8/8/8/1p1p4/2N1Q3/8/4K3 w - - 0 1', 'c3e4')).toEqual([]);
  });
  test('stopsThreat: not when a check only puts the capture off', () => {
    expect(found('4k3/8/8/8/3p4/2N5/8/4K2R w - - 0 1', 'h1h8')).toEqual([]);
  });
  test('several facts come sorted by priority; taking the attacker also stops the threat', () => {
    expect(found('4k3/8/8/r7/8/8/8/R3K3 w - - 0 1', 'a1a5')).toEqual(['winsMaterial', 'stopsThreat']);
  });
  test('works for Black', () => {
    expect(found('3rk3/8/8/3N4/8/8/8/4K3 b - - 0 1', 'd8d5')).toContain('winsMaterial');
  });
  test('a quiet developing move, or an illegal one, gives nothing', () => {
    expect(found(START, 'g1f3')).toEqual([]);
    expect(found(START, 'e2e5')).toEqual([]);
  });
  test('the praise facts rank below missesFork', () => {
    for (const id of ['winsMaterial', 'makesFork', 'givesMate', 'stopsThreat'] as const) expect(PRIORITY[id]).toBeLessThan(PRIORITY.missesFork);
  });
});
