// The quiet drawbacks of a move that lost nothing at once (spec 2027-01-01 coach deeper): each is true of the move itself
// and computed from the position before and after it. Pure logic.
import type { Chess, Move, PieceSymbol } from 'chess.js';
import { flip, isPassed, load, pieces, START, VALUE, type Fact } from './facts.ts';
import type { Color } from './types.ts';

const other = (c: Color): Color => (c === 'w' ? 'b' : 'w');
const file = (s: string) => s.charCodeAt(0) - 97;
const pawns = (g: Chess, c: Color) => pieces(g, c).filter(p => p.type === 'p').map(p => p.sq);
const rights = (fen: string, c: Color) => (fen.split(' ')[2]!.match(c === 'w' ? /[KQ]/g : /[kq]/g) ?? []).length;
const lonely = (g: Chess, c: Color) => { const all = pawns(g, c); return all.filter(s => !all.some(t => Math.abs(file(t) - file(s)) === 1)); };
const dear = (a: { type: PieceSymbol }, b: { type: PieceSymbol }) => VALUE[b.type] - VALUE[a.type];

export interface Quiet { id: string; vars: Fact['vars'] }

/** What the move `m` gave up, the most telling first. `late`: the endgame, where the king need not hide. */
export function quiet(m: Move, late: boolean): Quiet[] {
  const out: Quiet[] = [];
  const add = (id: string, vars: Fact['vars'] = {}) => { out.push({ id, vars }); };
  const me = m.color, them = other(me), g0 = load(m.before), g = load(m.after);
  const mine = pieces(g, me).filter(p => p.sq !== m.to && p.type !== 'k' && g0.get(p.sq));

  // A piece that only the moved one guarded.
  const left = mine.filter(p => p.type !== 'p' && !g.attackers(p.sq, me).length && g0.attackers(p.sq, me).includes(m.from)).sort(dear)[0];
  if (left) add('leaves', { target: left.type, sq: left.sq });
  const passed = pawns(g, them).find(s => isPassed(g, s) && !(g0.get(s)?.color === them && isPassed(g0, s)));
  if (passed) add('givesPassed', { sq: passed });
  if (!late && !m.san.startsWith('O') && (m.piece === 'k' || m.piece === 'r') && rights(m.after, me) < rights(m.before, me))
    add(rights(m.after, me) ? 'losesSide' : 'losesCastling');
  const king = pieces(g, me).find(p => p.type === 'k')?.sq;
  // The wall in front of a king at home; the two middle pawns have to move in any opening.
  if (!late && m.piece === 'p' && king && king[1] === (me === 'w' ? '1' : '8') && Math.abs(file(king) - file(m.from)) <= 1 && !'de'.includes(m.from[0]!)
    && Math.abs(Number(m.from[1]) - Number(king[1])) <= 2) add('opensKing');
  if (!g0.inCheck() && !g.inCheck() && !g.isGameOver()) {
    const now = flip(m.after), room = (x: Chess, s: string) => x.moves({ square: s as Move['to'] }).length;
    const shut = mine.filter(p => 'brq'.includes(p.type) && room(now, p.sq) <= room(g0, p.sq) - 2 && !m.captured).sort(dear)[0];
    if (shut) add('blocks', { target: shut.type });
    if (m.piece !== 'p' && m.piece !== 'k' && !m.captured) {
      if (START[me + m.piece]?.includes(m.to)) add('goesHome', { piece: m.piece });
      else if (room(now, m.to) < room(g0, m.from)) add(m.piece === 'n' && 'ah'.includes(m.to[0]!) ? 'rim' : 'lessRoom', { piece: m.piece });
    }
  }
  if (m.piece === 'p') {
    if (m.captured && pawns(g, me).filter(s => s[0] === m.to[0]).length > pawns(g0, me).filter(s => s[0] === m.to[0]).length && pawns(g0, me).some(s => s[0] === m.to[0])) add('doubles', { file: m.to[0]! });
    const alone = lonely(g, me).find(s => s !== m.to && !lonely(g0, me).includes(s)) ?? (lonely(g, me).includes(m.to) && !lonely(g0, me).includes(m.from) ? m.to : undefined);
    if (alone) add('isolates', { sq: alone });
  }
  return out;
}
