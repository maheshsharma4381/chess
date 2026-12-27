// Star hunt ("तारे बटोरो", spec 2026-12-27 fun games, section 2): one piece collects every star in as few moves as it can.
// Pure rules only: the moves, the fewest moves (par), the hint, the levels and the stars. The board run lives in play/session.ts.

export type Hero = 'r' | 'b' | 'n' | 'q';
export const HEROES: Hero[] = ['r', 'b', 'n', 'q'];
export const STAR_LEVELS = 10;

export interface StarLevel { piece: Hero; n: number; from: string; stars: string[]; rocks: string[]; par: number }

const FILES = 'abcdefgh';
const idx = (sq: string) => FILES.indexOf(sq[0]!) + 8 * (Number(sq[1]) - 1);
const name = (i: number) => FILES[i % 8]! + (Math.floor(i / 8) + 1);
const KNIGHT = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const ROOK = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const BISHOP = [[1, 1], [1, -1], [-1, 1], [-1, -1]];

function targets(piece: Hero, from: number, rock: (i: number) => boolean): number[] {
  const f = from % 8, r = Math.floor(from / 8), out: number[] = [];
  const on = (x: number, y: number) => x >= 0 && x < 8 && y >= 0 && y < 8;
  if (piece === 'n') {
    for (const [dx, dy] of KNIGHT) { const x = f + dx!, y = r + dy!; if (on(x, y) && !rock(x + 8 * y)) out.push(x + 8 * y); }
    return out;
  }
  const dirs = piece === 'r' ? ROOK : piece === 'b' ? BISHOP : [...ROOK, ...BISHOP];
  for (const [dx, dy] of dirs) {
    for (let x = f + dx!, y = r + dy!; on(x, y) && !rock(x + 8 * y); x += dx!, y += dy!) out.push(x + 8 * y);
  }
  return out;
}

/** Squares the piece can move to: as in chess, rocks block sliding pieces and cannot be landed on; a knight jumps over them. */
export function heroTargets(piece: Hero, from: string, rocks: ReadonlySet<string>): string[] {
  return targets(piece, idx(from), i => rocks.has(name(i))).map(name);
}

/**
 * Breadth-first search over (square, stars left). A star is collected when the piece lands on it.
 * Returns the fewest moves and the first square of one shortest route (null when already done or impossible).
 */
function search(piece: Hero, from: string, stars: string[], rocks: string[]): { par: number; first: string | null } {
  const rock = new Set(rocks.map(idx)), st = stars.map(idx), full = (1 << st.length) - 1;
  const after = (sq: number, mask: number) => { const k = st.indexOf(sq); return k >= 0 ? mask & ~(1 << k) : mask; };
  const start = idx(from), m0 = after(start, full);
  if (m0 === 0) return { par: 0, first: null };
  const seen = new Map<number, number>(); // state -> first move square
  let layer: number[] = [start * 64 + m0];
  seen.set(layer[0]!, -1);
  for (let depth = 1; layer.length; depth++) {
    const next: number[] = [];
    for (const s of layer) {
      const sq = Math.floor(s / 64), mask = s % 64, first = seen.get(s)!;
      for (const to of targets(piece, sq, i => rock.has(i))) {
        const m = after(to, mask), key = to * 64 + m;
        if (seen.has(key)) continue;
        const f = first < 0 ? to : first;
        if (m === 0) return { par: depth, first: name(f) };
        seen.set(key, f); next.push(key);
      }
    }
    layer = next;
  }
  return { par: Infinity, first: null };
}

/** The fewest moves that collect every star; Infinity when some star cannot be reached. */
export const starPar = (piece: Hero, from: string, stars: string[], rocks: string[]): number => search(piece, from, stars, rocks).par;

/** Where the piece should go next on one shortest route, for the hint. */
export const starNext = (piece: Hero, from: string, stars: string[], rocks: string[]): string | null => search(piece, from, stars, rocks).first;

/** Three stars at par, two within two more moves, else one. */
export const starScore = (moves: number, par: number): 1 | 2 | 3 => (moves <= par ? 3 : moves <= par + 2 ? 2 : 1);

/** A small seeded random generator (mulberry32), so a level is the same on every phone. */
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

const TRIES = 200;
const made: Partial<Record<Hero, StarLevel[]>> = {};

function candidate(piece: Hero, n: number, seed: number): StarLevel {
  const rnd = rng(seed), stars = 2 + Math.floor(((n - 1) * 4) / 9), rocks = Math.floor(((n - 1) * 2) / 3);
  const free = Array.from({ length: 64 }, (_, i) => i);
  const take = (ok: (i: number) => boolean) => {
    const pool = free.filter(ok);
    const i = pool[Math.floor(rnd() * pool.length)]!;
    free.splice(free.indexOf(i), 1);
    return i;
  };
  const from = take(() => true), colour = (i: number) => ((i % 8) + Math.floor(i / 8)) % 2;
  const st = Array.from({ length: stars }, () => take(i => piece !== 'b' || colour(i) === colour(from)));
  const rk = Array.from({ length: rocks }, () => take(() => true));
  const L = { piece, n, from: name(from), stars: st.map(name), rocks: rk.map(name), par: 0 };
  L.par = starPar(piece, L.from, L.stars, L.rocks);
  return L;
}

/** Level n (1..10) of a piece: more stars and rocks as n rises, par close to 2 at level 1 and close to 9 at level 10, never falling. */
export function starLevel(piece: Hero, n: number): StarLevel {
  const list = (made[piece] ??= []);
  for (let k = list.length + 1; k <= n; k++) {
    const prev = list[k - 2]?.par ?? 0, target = Math.round(2 + ((k - 1) * 7) / 9);
    let best: StarLevel | null = null;
    for (let t = 0; t < TRIES; t++) {
      const c = candidate(piece, k, (HEROES.indexOf(piece) + 1) * 100_003 + k * 1009 + t);
      if (!Number.isFinite(c.par) || c.par < prev) continue;
      if (!best || Math.abs(c.par - target) < Math.abs(best.par - target)) best = c;
      if (c.par === target) break;
    }
    if (!best) throw new Error(`no star hunt level ${piece}${k}`);
    list.push(best);
  }
  const L = list[n - 1]!;
  return { ...L, stars: [...L.stars], rocks: [...L.rocks] };
}
