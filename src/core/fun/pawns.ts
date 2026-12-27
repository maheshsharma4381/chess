// Pawn race ("प्यादों की दौड़", spec 2026-12-27 fun games, section 3): only pawns, first to the last rank wins.
// Pure rules and a small minimax opponent. Stockfish cannot play positions without kings, so the engine is not used here.
import { Chess, type Move } from 'chess.js';

/**
 * Level 1 searches two plies and picks at random among moves within `spread` centipawns of the best,
 * so it never hands over a race it could see (ledger ruling); levels 2 and 3 play their best.
 */
export const PAWN_LEVELS: { files: string; depth: number; spread: number }[] = [
  { files: 'cde', depth: 2, spread: 60 },
  { files: 'bcdef', depth: 3, spread: 0 },
  { files: 'abcdefgh', depth: 4, spread: 0 }
];

const WIN = 10_000;

/** White pawns on rank 2 and black pawns on rank 7 of the level's files, white to move. */
export function pawnStart(level: 1 | 2 | 3): string {
  const files = PAWN_LEVELS[level - 1]!.files;
  const row = (c: string) => {
    let out = '', gap = 0;
    for (const f of 'abcdefgh') { if (files.includes(f)) { if (gap) out += gap; gap = 0; out += c; } else gap++; }
    return out + (gap ? gap : '');
  };
  return `8/${row('p')}/8/8/8/8/${row('P')}/8 w - - 0 1`;
}

const load = (fen: string) => new Chess(fen, { skipValidation: true });
const queenOnly = (ms: Move[]) => ms.filter(m => !m.promotion || m.promotion === 'q');

/** Who has won: a promotion, every enemy pawn taken, or the side to move has no legal move. Null while the race is on. */
export function pawnWinner(fen: string): 'w' | 'b' | null { return pawnEnd(fen)?.winner ?? null; }

/** How a race ended: a pawn promoted, every enemy pawn was taken, or the side to move is stuck. Null while it goes on. */
export function pawnEnd(fen: string): { winner: 'w' | 'b'; how: 'promote' | 'taken' | 'stuck' } | null {
  const board = fen.split(' ')[0]!;
  if (/[QRBN]/.test(board)) return { winner: 'w', how: 'promote' };
  if (/[qrbn]/.test(board)) return { winner: 'b', how: 'promote' };
  if (!/p/.test(board)) return { winner: 'w', how: 'taken' };
  if (!/P/.test(board)) return { winner: 'b', how: 'taken' };
  const g = load(fen);
  if (!g.moves().length) return { winner: g.turn() === 'w' ? 'b' : 'w', how: 'stuck' };
  return null;
}

/** Moves a pawn of `c` on `rank` (1..8) still needs to promote. */
const dist = (c: 'w' | 'b', rank: number) => (c === 'w' ? 8 - rank : rank - 1);

/** Score from the side to move: material, how far pawns have come, passed pawns, and who wins a race of passed pawns. */
function evaluate(g: Chess): number {
  const pawns: Record<'w' | 'b', { f: number; r: number }[]> = { w: [], b: [] };
  g.board().forEach((row, i) => row.forEach((p, f) => { if (p && p.type === 'p') pawns[p.color].push({ f, r: 8 - i }); }));
  const score = { w: 0, b: 0 }, race = { w: 99, b: 99 };
  for (const c of ['w', 'b'] as const) {
    const them = pawns[c === 'w' ? 'b' : 'w'];
    for (const p of pawns[c]) {
      const d = dist(c, p.r);
      score[c] += 100 + (6 - d) * 10;
      const ahead = (r: number) => (c === 'w' ? r > p.r : r < p.r);
      const passed = !them.some(q => Math.abs(q.f - p.f) <= 1 && ahead(q.r));
      if (passed) { score[c] += 50 + (6 - d) * 30; race[c] = Math.min(race[c], d); }
    }
  }
  const me = g.turn(), you = me === 'w' ? 'b' : 'w';
  let s = score[me] - score[you];
  // A passed pawn cannot be stopped by pawns: the shorter run wins, and the side to move wins a tie.
  if (race[me] < 99 || race[you] < 99) s += race[me] <= race[you] ? 500 : -500;
  return s;
}

function order(ms: Move[]): Move[] {
  const rank = (m: Move) => (m.promotion ? 3 : 0) + (m.captured ? 2 : 0) + (m.color === 'w' ? Number(m.to[1]) : 9 - Number(m.to[1])) / 10;
  return [...ms].sort((a, b) => rank(b) - rank(a));
}

/** Negamax with alpha-beta, from the side to move. A side with no move loses; a promotion or the last enemy pawn taken wins. */
function search(g: Chess, depth: number, alpha: number, beta: number, left: Record<'w' | 'b', number>): number {
  const ms = queenOnly(g.moves({ verbose: true }));
  if (!ms.length) return -WIN - depth;
  if (depth === 0) return evaluate(g);
  let best = -Infinity;
  for (const m of order(ms)) {
    const you = m.color === 'w' ? 'b' : 'w';
    let v: number;
    if (m.promotion || (m.captured && left[you] === 1)) v = WIN + depth;
    else {
      g.move(m);
      if (m.captured) left[you]--;
      v = -search(g, depth - 1, -beta, -alpha, left);
      if (m.captured) left[you]++;
      g.undo();
    }
    if (v > best) best = v;
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  return best;
}

/** The coach's move (UCI). With `spread` above 0, a random pick among moves that score within `spread` of the best. */
export function pawnReply(fen: string, depth: number, spread: number, rnd: () => number): string {
  const g = load(fen), board = fen.split(' ')[0]!;
  const left = { w: (board.match(/P/g) || []).length, b: (board.match(/p/g) || []).length };
  const ms = order(queenOnly(g.moves({ verbose: true })));
  const scored: { m: Move; v: number }[] = [];
  let alpha = -Infinity;
  for (const m of ms) {
    const you = m.color === 'w' ? 'b' : 'w';
    let v: number;
    if (m.promotion || (m.captured && left[you] === 1)) v = WIN + depth;
    else {
      g.move(m);
      if (m.captured) left[you]--;
      // With a spread every move needs its true score; without one, alpha-beta may cut the rest.
      v = -search(g, depth - 1, -Infinity, spread > 0 ? Infinity : -alpha, left);
      if (m.captured) left[you]++;
      g.undo();
    }
    scored.push({ m, v });
    if (v > alpha) alpha = v;
  }
  const top = Math.max(...scored.map(x => x.v));
  // Without a spread, later moves may carry only a bound equal to the best: the first best is the true one.
  const near = spread > 0 ? scored.filter(x => x.v >= top - spread) : [scored.find(x => x.v === top)!];
  const pick = near[Math.min(near.length - 1, Math.floor(rnd() * near.length))]!.m;
  return pick.from + pick.to + (pick.promotion ? 'q' : '');
}
