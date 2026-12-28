// How often each move is played, by level, from the Lichess open database (CC0), built by scripts/build-explorer.ts
// (spec 2026-12-29 opening explorer). Lazy-loaded: only the openings page and an opening practice game fetch it.
import type { Line } from '../core/types.ts';

export type Level = 'beginner' | 'club' | 'strong';
export const LEVELS: Level[] = ['beginner', 'club', 'strong'];
/** Games that reached a line, and the replies played there (left out at a leaf). */
export type Tree = [games: number, replies?: Record<string, Tree>];
export interface Reply { san: string; games: number; share: number }

/** Lichess-like ratings: under 1400, 1400 to 1799, 1800 and up. */
export const levelFor = (rating: number): Level => rating < 1400 ? 'beginner' : rating < 1800 ? 'club' : 'strong';

const files: Record<Level, () => Promise<{ default: unknown }>> = {
  beginner: () => import('./explorer/beginner.json'),
  club: () => import('./explorer/club.json'),
  strong: () => import('./explorer/strong.json'),
};
const loaded: Partial<Record<Level, Promise<Tree>>> = {};
export function loadExplorer(level: Level): Promise<Tree> {
  const p = loaded[level] ??= files[level]().then(m => m.default as Tree);
  // A failed load (offline on the first visit) is tried again next time.
  p.catch(() => { if (loaded[level] === p) delete loaded[level]; });
  return p;
}

/** The moves played after `sans`, each with its share of the games that reached that line; empty past the data. */
export function replies(tree: Tree, sans: string[]): Reply[] {
  let n: Tree | undefined = tree;
  for (const s of sans) { n = n[1]?.[s]; if (!n) return []; }
  if (!n[1]) return [];
  const total = n[0];
  return Object.entries(n[1]).map(([san, x]) => ({ san, games: x[0], share: Math.round(100 * x[0] / total) }))
    .sort((a, b) => b.games - a.games);
}

/** One reply, drawn with the chance of its games; `rnd` gives [0, 1). */
export function drawReply(list: Reply[], rnd: () => number): Reply | null {
  const sum = list.reduce((a, r) => a + r.games, 0);
  if (!sum) return null;
  let x = rnd() * sum;
  for (const r of list) { x -= r.games; if (x < 0) return r; }
  return list.at(-1)!;
}

/** Games that reached this line; 0 past the data. */
export function gamesAt(tree: Tree, sans: string[]): number {
  let n: Tree | undefined = tree;
  for (const s of sans) { n = n[1]?.[s]; if (!n) return 0; }
  return n[0];
}

export type Verdict = 'good' | 'ok' | 'weak';
const cpOf = (l: Line) => l.mate != null ? (l.mate > 0 ? 10_000 : -10_000) : l.cp ?? 0;
/**
 * How good a reply is, from the engine: `best` is the mover's best line at the position, `after` the other side's
 * best line once the reply is on the board. The score given away: up to 30 good, up to 90 ok, more is weak.
 */
export function verdict(best: Line | undefined, after: Line | undefined): Verdict | null {
  if (!best || !after) return null;
  const lost = cpOf(best) + cpOf(after);
  return lost <= 30 ? 'good' : lost <= 90 ? 'ok' : 'weak';
}
