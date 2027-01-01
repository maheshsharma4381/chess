// Puzzles from the Lichess puzzle database (CC0), one file per theme in public/puzzles/ (PRD 10.2).
// Built by scripts/build-puzzles.ts. Each row: [id, fen, moves (UCI, space separated), rating].
import type { PuzzleStats } from '../core/types.ts';
import type { Puzzle } from '../play/session.ts';

/** The themes of the first stages; Puzzle Rush draws from these. */
export const BASE_THEMES = ['mateIn1', 'mateIn2', 'fork', 'pin', 'skewer', 'hangingPiece', 'backRankMate', 'discoveredAttack', 'pawnEndgame', 'rookEndgame'] as const;
/** Harder ideas, for the later stages and strong players. */
export const DEEP_THEMES = ['mateIn3', 'deflection', 'attraction', 'quietMove', 'intermezzo', 'clearance', 'interference', 'trappedPiece', 'xRayAttack', 'doubleCheck', 'defensiveMove', 'underPromotion', 'zugzwang', 'bishopEndgame', 'knightEndgame', 'queenEndgame'] as const;
export const THEMES = [...BASE_THEMES, ...DEEP_THEMES] as const;
export type Theme = (typeof THEMES)[number];
type Row = [id: string, fen: string, moves: string, rating: number];

const cache = new Map<string, Promise<Puzzle[]>>();

export function loadTheme(theme: string, fetcher: typeof fetch = fetch): Promise<Puzzle[]> {
  let p = cache.get(theme);
  if (!p) {
    p = fetcher(new URL(`puzzles/${theme}.json`, document.baseURI).href)
      .then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<Row[]>; })
      .then(rows => rows.map(([id, fen, moves, rating]) => ({ id, fen, moves: moves.split(' '), rating, theme })));
    p.catch(() => cache.delete(theme));
    cache.set(theme, p);
  }
  return p;
}

/** An unseen puzzle close to the learner's rating; picks among the closest few so it does not feel fixed. */
export function choosePuzzle(list: Puzzle[], st: PuzzleStats, rnd: () => number = Math.random): Puzzle | null {
  if (!list.length) return null;
  const seen = new Set(st.seen);
  const pool = list.filter(p => !seen.has(p.id));
  const from = pool.length ? pool : list;
  const near = [...from].sort((a, b) => Math.abs(a.rating - st.rating) - Math.abs(b.rating - st.rating)).slice(0, 8);
  return near[Math.floor(rnd() * near.length)] ?? null;
}
