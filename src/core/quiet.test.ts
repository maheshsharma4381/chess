import { Chess } from 'chess.js';
import { expect, test } from 'vitest';
import { quiet } from './quiet.ts';
import { raw } from '../content/i18n/index.ts';

const at = (fen: string, san: string, late = false) => quiet(new Chess(fen).move(san), late);
test.each<[string, string, string, Record<string, string>]>([
  // The knight on f3 alone guarded the rook's square.
  ['4k3/8/8/8/7B/5N2/8/K7 w - - 0 1', 'Ne1', 'leaves', { target: 'b', sq: 'h4' }],
  // Without the b-pawn nothing stands before Black's a-pawn.
  ['4k3/8/8/p1p5/1P6/8/8/4K3 w - - 0 1', 'bxc5', 'givesPassed', { sq: 'a5' }],
  ['r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', 'Rg1', 'losesSide', {}], ['r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', 'Kf1', 'losesCastling', {}],
  ['6k1/8/8/8/8/8/5PPP/6K1 w - - 0 1', 'g4', 'opensKing', {}],
  ['4k3/p7/8/8/8/5N2/P7/4K3 w - - 0 1', 'Ng1', 'goesHome', { piece: 'n' }], ['4k3/p7/8/8/8/5N2/P7/4K3 w - - 0 1', 'Nh4', 'rim', { piece: 'n' }]
])('%s %s → %s', (fen, san, id, vars) => expect(at(fen, san)).toContainEqual({ id, vars }));

test('nothing is said of a move that gave up nothing', () => {
  expect(at(new Chess().fen(), 'e4')).toEqual([]);
  expect(at('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', 'O-O').map(q => q.id)).not.toContain('losesCastling');
  expect(at('6k1/8/8/8/8/8/5PPP/6K1 w - - 0 1', 'g4', true).map(q => q.id)).not.toContain('opensKing');
});
test('every one has its sentence in both languages', () => {
  for (const id of ['leaves', 'givesPassed', 'losesSide', 'losesCastling', 'opensKing', 'blocks', 'goesHome', 'rim', 'lessRoom', 'doubles', 'isolates'])
    for (const l of ['hi', 'en'] as const) expect(raw(l, 'review.quiet.' + id), id).toBeTruthy();
});
