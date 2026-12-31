// Facts: things about a move that can be computed and tested (PRD 8.2). The coach never states a reason that is not here.
// Inputs are the position before the learner's move, the move, and Stockfish lines before and after it.
import { Chess, type Move, type Square as Sq, type PieceSymbol } from 'chess.js';
import type { Color, Line } from './types.ts';
import { phase, uciMove, win } from './judge.ts';

export type FactId =
  | 'hangs' | 'allowsMate' | 'missesMate' | 'losesExchange' | 'allowsFork' | 'missesFork' | 'breaksPin' | 'missesPin'
  | 'backRankWeak' | 'kingStuckInCentre' | 'earlyQueen' | 'movedTwiceInOpening' | 'undevelopedPieces' | 'givesUpCentre'
  | 'openFileForRook' | 'passedPawn' | 'kingInactiveInEndgame' | 'losesOpposition' | 'stalemateRisk' | 'bestMove' | 'threat' | 'worstPiece'
  // Praise: what a good move did (goodFacts).
  | 'winsMaterial' | 'makesFork' | 'givesMate' | 'stopsThreat';

/** Vars hold piece types ('n'), squares ('e4'), SAN moves and numbers. Words are added by explain.ts. */
export interface Fact { id: FactId; priority: number; vars: Record<string, string | number> }

export const PRIORITY: Record<FactId, number> = {
  allowsMate: 100, backRankWeak: 98, missesMate: 95, breaksPin: 91, hangs: 90, stalemateRisk: 88, allowsFork: 85, losesExchange: 80,
  missesFork: 75, givesMate: 74, winsMaterial: 73, losesOpposition: 72, missesPin: 70, makesFork: 68, stopsThreat: 65, passedPawn: 62, kingInactiveInEndgame: 60, kingStuckInCentre: 58, earlyQueen: 55,
  movedTwiceInOpening: 50, undevelopedPieces: 45, givesUpCentre: 40, openFileForRook: 35, threat: 20, bestMove: 10, worstPiece: 5
};

export const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const FILES = 'abcdefgh';
const fileOf = (s: string) => FILES.indexOf(s[0]!);
const rankOf = (s: string) => Number(s[1]) - 1;
const sq = (f: number, r: number): Sq | null => (f >= 0 && f < 8 && r >= 0 && r < 8 ? ((FILES[f]! + (r + 1)) as Sq) : null);
const other = (c: Color): Color => (c === 'w' ? 'b' : 'w');
export const START: Record<string, Sq[]> = { wn: ['b1', 'g1'], wb: ['c1', 'f1'], bn: ['b8', 'g8'], bb: ['c8', 'f8'], wq: ['d1'], bq: ['d8'] };

export function load(fen: string): Chess {
  try { return new Chess(fen); } catch { return new Chess(fen, { skipValidation: true }); }
}

/** The same position with the other side to move (for looking at what a side attacks). */
export function flip(fen: string): Chess {
  const f = fen.split(' ');
  f[1] = f[1] === 'w' ? 'b' : 'w';
  f[3] = '-';
  return new Chess(f.join(' '), { skipValidation: true });
}

export function pieces(g: Chess, c: Color): { sq: Sq; type: PieceSymbol }[] {
  const out: { sq: Sq; type: PieceSymbol }[] = [];
  for (const row of g.board()) for (const p of row) if (p && p.color === c) out.push({ sq: p.square, type: p.type });
  return out;
}

const kingSq = (g: Chess, c: Color) => pieces(g, c).find(p => p.type === 'k')?.sq;

/** Enemy pieces attacked by the piece on `from` that are worth attacking: the king, anything worth more, or anything undefended. */
export function forkTargets(g: Chess, from: Sq): Sq[] {
  const me = g.get(from);
  if (!me) return [];
  const them = other(me.color);
  return pieces(g, them).filter(p => g.attackers(p.sq, me.color).includes(from)
    && (p.type === 'k' || VALUE[p.type] > VALUE[me.type] || g.attackers(p.sq, them).length === 0)).map(p => p.sq);
}

const DIRS: Record<string, [number, number][]> = {
  r: [[1, 0], [-1, 0], [0, 1], [0, -1]], b: [[1, 1], [1, -1], [-1, 1], [-1, -1]],
  q: [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]
};

/** A pin made by the slider on `from`: [pinned square, square behind it]. */
export function pinBy(g: Chess, from: Sq): [Sq, Sq] | null {
  const me = g.get(from);
  if (!me || !DIRS[me.type]) return null;
  for (const [df, dr] of DIRS[me.type]!) {
    let f = fileOf(from) + df, r = rankOf(from) + dr, first: Sq | null = null;
    for (let s = sq(f, r); s; f += df, r += dr, s = sq(f, r)) {
      const p = g.get(s);
      if (!p) continue;
      if (p.color === me.color) break;
      if (!first) { if (p.type === 'k') break; first = s; continue; }
      const a = g.get(first)!;
      if (p.type === 'k' || VALUE[p.type] > VALUE[a.type]) return [first, s];
      break;
    }
  }
  return null;
}

/** Squares strictly between two squares on a line, or null if they are not on one line. */
export function between(a: string, b: string): string[] | null {
  const df = Math.sign(fileOf(b) - fileOf(a)), dr = Math.sign(rankOf(b) - rankOf(a));
  const nf = Math.abs(fileOf(b) - fileOf(a)), nr = Math.abs(rankOf(b) - rankOf(a));
  if (!(nf === 0 || nr === 0 || nf === nr) || (nf === 0 && nr === 0)) return null;
  const out: string[] = [];
  for (let i = 1; i < Math.max(nf, nr); i++) out.push(sq(fileOf(a) + df * i, rankOf(a) + dr * i)!);
  return out;
}

export function isPassed(g: Chess, s: Sq): boolean {
  const p = g.get(s);
  if (!p || p.type !== 'p') return false;
  const dir = p.color === 'w' ? 1 : -1, f = fileOf(s);
  for (let r = rankOf(s) + dir; r >= 0 && r < 8; r += dir)
    for (const ff of [f - 1, f, f + 1]) { const t = sq(ff, r); const q = t && g.get(t); if (q && q.type === 'p' && q.color !== p.color) return false; }
  return true;
}

const onlyKingsAndPawns = (g: Chess) => g.board().every(r => r.every(p => !p || p.type === 'k' || p.type === 'p'));
export const centreDist = (s: string) => Math.max(Math.abs(fileOf(s) - 3.5), Math.abs(rankOf(s) - 3.5)) - 0.5;
const CENTRE = ['d4', 'e4', 'd5', 'e5'];
export const undeveloped = (g: Chess, c: Color) => [...START[c + 'n']!, ...START[c + 'b']!].filter(s => { const p = g.get(s); return p && p.color === c && (p.type === 'n' || p.type === 'b'); }).length;

/** Kings face each other two squares apart on a file or rank, with `toMove` to move. */
export function inOpposition(g: Chess): boolean {
  const a = kingSq(g, 'w'), b = kingSq(g, 'b');
  if (!a || !b) return false;
  const df = Math.abs(fileOf(a) - fileOf(b)), dr = Math.abs(rankOf(a) - rankOf(b));
  return (df === 0 && dr === 2) || (dr === 0 && df === 2);
}

export interface FactInput {
  fen: string;
  /** The learner's move, UCI. */
  move: string;
  /** Engine lines for `fen` (learner to move). */
  before: Line[];
  /** Engine lines after the move (opponent to move, opponent's view); null when the move was the engine's first choice. */
  after: Line[] | null;
  ply?: number;
  /** The position before the previous move, and that move; goodFacts reads it to tell a recapture from a gain. */
  prev?: { fen: string; move: string };
}

export function play(g: Chess, u: string) { try { return g.move(uciMove(u)); } catch { return null; } }

export function facts(x: FactInput): Fact[] {
  const out: Fact[] = [];
  const add = (id: FactId, vars: Fact['vars'] = {}) => { if (!out.some(f => f.id === id)) out.push({ id, priority: PRIORITY[id], vars }); };
  const g0 = load(x.fen), me = g0.turn() as Color, them = other(me);
  const ply = x.ply ?? (g0.moveNumber() - 1) * 2 + (me === 'b' ? 1 : 0);
  const ph = phase(x.fen, ply);
  const g1 = load(x.fen), m = play(g1, x.move);
  if (!m) return out;
  const bestU = x.before[0]?.pv[0];
  const isBest = bestU === x.move;
  const gb = load(x.fen), best = bestU && !isBest ? play(gb, bestU) : null;
  const threatU = x.after?.[0]?.pv[0];
  const gt = load(g1.fen()), threat = threatU ? play(gt, threatU) : null;
  const topBefore = x.before[0], topAfter = x.after?.[0];

  // Mates
  if (topAfter?.mate != null && topAfter.mate > 0) {
    const k = kingSq(g1, me), back = me === 'w' ? '1' : '8';
    if (threat && (threat.piece === 'r' || threat.piece === 'q') && threat.to[1] === back && k?.[1] === back && topAfter.mate <= 2) add('backRankWeak', { to: threat.to, n: topAfter.mate });
    add('allowsMate', { n: topAfter.mate, ...(threat ? { san: threat.san, to: threat.to, piece: threat.piece } : {}) });
  }
  if (!isBest && topBefore?.mate != null && topBefore.mate > 0 && !g1.isCheckmate()) add('missesMate', { n: topBefore.mate, ...(best ? { san: best.san } : {}) });
  if (g1.isStalemate()) add('stalemateRisk');

  // Material the opponent wins next move
  if (threat?.captured) {
    const cap = threat.captured, victimSq = threat.to;
    const defended = load(g1.fen()).attackers(victimSq as Sq, me).length > 0;
    const line = between(threat.from, threat.to);
    if (line && line.includes(m.from) && 'brq'.includes(threat.piece) && m.from !== threat.to) add('breaksPin', { piece: m.piece, sq: m.from, target: cap, to: victimSq });
    if (cap === 'r' && (threat.piece === 'n' || threat.piece === 'b') && defended) add('losesExchange', { piece: cap, sq: victimSq, by: threat.piece });
    else if (!defended || VALUE[threat.piece] < VALUE[cap]) add('hangs', { piece: cap, sq: victimSq });
  }
  if (threat && forkTargets(gt, threat.to as Sq).length >= 2) add('allowsFork', { piece: threat.piece, to: threat.to, targets: forkTargets(gt, threat.to as Sq).map(s => gt.get(s)!.type).join('') });

  // What the best move had
  if (best) {
    const targets = forkTargets(gb, best.to as Sq);
    if (targets.length >= 2) add('missesFork', { piece: best.piece, to: best.to, san: best.san });
    const pin = pinBy(gb, best.to as Sq);
    if (pin) add('missesPin', { piece: best.piece, to: best.to, pinned: gb.get(pin[0])!.type, behind: gb.get(pin[1])!.type, san: best.san });
    if (best.piece === 'r' && m.piece !== 'r' && !pieces(g0, me).some(p => p.type === 'p' && p.sq[0] === best.to[0])) add('openFileForRook', { file: best.to[0]!, san: best.san });
    if (ph === 'endgame') {
      if (best.piece === 'p' && isPassed(g0, best.from as Sq) && !(m.piece === 'p' && m.from === best.from)) add('passedPawn', { sq: best.from, san: best.san });
      const k = kingSq(g0, me);
      if (best.piece === 'k' && m.piece !== 'k' && k && centreDist(k) >= 2) add('kingInactiveInEndgame', { sq: k, san: best.san });
      if (onlyKingsAndPawns(g0) && best.piece === 'k' && inOpposition(gb) && !inOpposition(g1)) add('losesOpposition', { san: best.san });
    }
    if (ph === 'opening' && m.piece === 'p' && 'abgh'.includes(m.from[0]!) && (CENTRE.includes(best.to) || (best.piece === 'p' && 'de'.includes(best.from[0]!)))) add('givesUpCentre', { sq: best.to, san: best.san });
  }

  // Opening habits (only reported for slips, by explain)
  if (ph === 'opening') {
    const dev = undeveloped(g0, me);
    if (m.piece === 'q' && ply < 14 && dev >= 2) add('earlyQueen', { n: dev });
    if ((m.piece === 'n' || m.piece === 'b') && !START[me + m.piece]!.includes(m.from as Sq) && undeveloped(g1, me) >= 2) add('movedTwiceInOpening', { piece: m.piece, sq: m.from });
    if (ply >= 8 && dev >= 2 && ((m.piece === 'p' && 'abgh'.includes(m.from[0]!)) || m.piece === 'r' || (m.piece === 'k' && !m.san.startsWith('O')))) add('undevelopedPieces', { n: dev });
  }
  if (ph !== 'endgame' && m.piece === 'k' && !m.san.startsWith('O') && 'de'.includes(m.from[0]!) && m.from[1] === (me === 'w' ? '1' : '8')) add('kingStuckInCentre', { sq: m.to });

  if (best) add('bestMove', { san: best.san, piece: best.piece, from: best.from, to: best.to });
  if (threat) add('threat', { san: threat.san, piece: threat.piece, from: threat.from, to: threat.to, ...(threat.captured ? { captured: threat.captured } : {}) });
  const wp = worstPiece(g1.fen(), me);
  if (wp) add('worstPiece', wp);
  void them;
  return out.sort((a, b) => b.priority - a.priority);
}

/** Whether the other side can take back on the square the move `m` captured on. */
const canTakeBack = (m: Move): boolean => load(m.after).moves({ verbose: true }).some(r => r.to === m.to && r.captured);

/** A capture that wins material: the piece taken is worth more than its captor, or nothing can take back. */
export function winsBy(m: Move): boolean {
  if (!m.captured || m.captured === 'k') return false;
  return VALUE[m.captured] > VALUE[m.piece] || !canTakeBack(m);
}

/** winsBy, and when `m` takes back what just captured there, the two moves together must still gain. */
function gains(m: Move, prev: FactInput['prev']): boolean {
  if (!winsBy(m)) return false;
  const last = prev && play(load(prev.fen), prev.move);
  if (!last?.captured || last.to !== m.to) return true;
  return VALUE[m.captured!] - VALUE[last.captured] - (canTakeBack(m) ? VALUE[m.piece] : 0) > 0;
}

/** The square of the piece a capture takes (not the landing square for en passant). */
const takenOn = (m: Move): Sq => (m.isEnPassant() ? ((m.to[0]! + m.from[1]!) as Sq) : m.to);

/**
 * The opponent's threat to win material that the move `m` ended: the most valuable piece they could win before it.
 * Not ended while they can still win that piece, or any other worth as much, or when a check only puts it off.
 */
function stoppedThreat(fen: string, m: Move): { piece: PieceSymbol; sq: Sq } | null {
  const top = flip(fen).moves({ verbose: true }).filter(winsBy).sort((a, b) => VALUE[b.captured!] - VALUE[a.captured!])[0];
  const reply = load(m.after);
  if (!top || reply.inCheck()) return null;
  const left = reply.moves({ verbose: true }).some(r => winsBy(r) && VALUE[r.captured!] >= VALUE[top.captured!]);
  return left ? null : { piece: top.captured!, sq: takenOn(top) };
}

/** Praise facts: what the move itself achieved. The caller decides that the move was a good one. */
export function goodFacts(x: FactInput): Fact[] {
  const g = load(x.fen), m = play(g, x.move);
  if (!m) return [];
  const out: Fact[] = [];
  const add = (id: FactId, vars: Fact['vars']) => out.push({ id, priority: PRIORITY[id], vars });
  if (g.isCheckmate()) add('givesMate', { piece: m.piece, to: m.to });
  if (gains(m, x.prev)) add('winsMaterial', { piece: m.captured!, sq: takenOn(m) });
  if (!g.isCheckmate() && forkTargets(g, m.to).length >= 2) add('makesFork', { piece: m.promotion ?? m.piece, to: m.to });
  const stopped = stoppedThreat(x.fen, m);
  if (stopped) add('stopsThreat', stopped);
  return out.sort((a, b) => b.priority - a.priority);
}

/** The learner's least active piece (fewest moves), not counting king and pawns. */
export function worstPiece(fen: string, c: Color): { piece: PieceSymbol; sq: Sq } | null {
  const g = load(fen), view = g.turn() === c ? g : flip(fen);
  let worst: { piece: PieceSymbol; sq: Sq; n: number } | null = null;
  for (const p of pieces(view, c)) {
    if (p.type === 'k' || p.type === 'p') continue;
    const n = view.moves({ square: p.sq }).length;
    if (!worst || n < worst.n || (n === worst.n && VALUE[p.type] > VALUE[worst.piece])) worst = { piece: p.type, sq: p.sq, n };
  }
  return worst && { piece: worst.piece, sq: worst.sq };
}

/** Who is better, in words, never numbers (PRD 8.4). From the learner's view. */
export function standing(line: Line | undefined): 'winning' | 'better' | 'equal' | 'worse' | 'losing' {
  if (!line) return 'equal';
  const w = win(line);
  return w >= 80 ? 'winning' : w >= 60 ? 'better' : w > 40 ? 'equal' : w > 20 ? 'worse' : 'losing';
}
