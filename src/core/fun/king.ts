// Save the king ("राजा बचाओ", spec 2026-12-27 fun games, section 5): the king is in check; get out of it the way the coach asks.
// Pure rules only: the kinds of a move, and a seeded round of ten positions.
import { Chess, type Square } from 'chess.js';
import { uciMove } from '../judge.ts';

export type Way = 'move' | 'block' | 'capture';
export const WAYS: Way[] = ['move', 'block', 'capture'];
export interface KingTask { fen: string; way: Way }

/** The squares of the pieces giving check to the side to move. */
function checkers(g: Chess): string[] {
  const k = g.findPiece({ type: 'k', color: g.turn() })[0];
  return k ? g.attackers(k, g.turn() === 'w' ? 'b' : 'w') : [];
}

/** The kinds a legal move belongs to: a king step is "move"; taking the checking piece is "capture" (both, for the king); anything else blocks. */
export function wayOf(fen: string, uci: string): Way[] {
  const g = new Chess(fen), from = checkers(g);
  let m;
  try { m = g.move(uciMove(uci)); } catch { return []; }
  const takes = from.includes(m.to);
  if (m.piece === 'k') return takes ? ['move', 'capture'] : ['move'];
  return takes ? ['capture'] : ['block'];
}

/** The ways that have at least one legal move in this position. */
export function kingWays(fen: string): Way[] {
  const g = new Chess(fen), got = new Set<Way>();
  for (const m of g.moves({ verbose: true })) for (const w of wayOf(fen, m.lan)) got.add(w);
  return WAYS.filter(w => got.has(w));
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FILES = 'abcdefgh';
const sq = (f: number, r: number) => (FILES[f]! + (r + 1)) as Square;

/** One random check position in which `way` is possible: a white king, one or two helpers, a checking rook, bishop or queen, a black king. */
function position(rnd: () => number, way: Way): string {
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)]!;
  for (let t = 0; t < 20_000; t++) {
    const g = new Chess(); g.clear();
    const kf = Math.floor(rnd() * 8), kr = Math.floor(rnd() * 8);
    g.put({ type: 'k', color: 'w' }, sq(kf, kr));
    // The checker stands on a line from the king, one to four squares away.
    const type = pick(['r', 'b', 'q'] as const);
    const dirs = type === 'r' ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : type === 'b' ? [[1, 1], [1, -1], [-1, 1], [-1, -1]] : [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    const [dx, dy] = pick(dirs), n = 1 + Math.floor(rnd() * 4), cf = kf + dx! * n, cr = kr + dy! * n;
    if (cf < 0 || cf > 7 || cr < 0 || cr > 7) continue;
    g.put({ type, color: 'b' }, sq(cf, cr));
    const empty = () => { for (;;) { const s = sq(Math.floor(rnd() * 8), Math.floor(rnd() * 8)); if (!g.get(s)) return s; } };
    for (let h = 1 + Math.floor(rnd() * 2); h > 0; h--) g.put({ type: pick(['n', 'b', 'r', 'q'] as const), color: 'w' }, empty());
    const bk = empty();
    if (Math.abs(FILES.indexOf(bk[0]!) - kf) <= 1 && Math.abs(Number(bk[1]) - 1 - kr) <= 1) continue;
    g.put({ type: 'k', color: 'b' }, bk);
    const fen = g.fen().replace(/ [wb] .*$/, ' w - - 0 1');
    let w: Chess;
    try { w = new Chess(fen); } catch { continue; }
    if (!w.inCheck() || w.isCheckmate()) continue;
    // The black king must not be in check too, or the position could not happen.
    if (new Chess(fen.replace(' w ', ' b '), { skipValidation: true }).inCheck()) continue;
    if (kingWays(fen).includes(way)) return fen;
  }
  throw new Error('no save-the-king position for ' + way);
}

/** Ten positions; each way is asked at least twice, in a shuffled order. The same seed gives the same round. */
export function kingRound(seed: number): KingTask[] {
  const rnd = rng(seed);
  const ways: Way[] = [...WAYS, ...WAYS, ...Array.from({ length: 4 }, () => WAYS[Math.floor(rnd() * 3)]!)];
  for (let i = ways.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [ways[i], ways[j]] = [ways[j]!, ways[i]!]; }
  return ways.map(way => ({ fen: position(rnd, way), way }));
}
