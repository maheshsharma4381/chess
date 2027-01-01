// The envelope at the end of today's class, and the learner's days (spec 2026-12-30 daily journey).
// Every envelope holds something to play. It is earned by finishing the class, never bought, never drawn by luck, and it waits until opened.
import { Chess } from 'chess.js';
import type { AppState, PuzzleStats } from './types.ts';
import type { Options, Puzzle } from '../play/session.ts';
import FAMOUS_GAMES from '../content/famous.json' with { type: 'json' };
import { LESSONS, LESSON_THEME } from './lessons.ts';
import { LEVELS } from './levels.ts';
import { today } from './srs.ts';
import { gameOpen, starKey, starOpen } from './fun/progress.ts';
import { STAR_LEVELS, type Hero } from './fun/stars.ts';

/** The famous games, easiest finish first. */
export const FAMOUS: string[] = FAMOUS_GAMES.map(f => f.id);

/** A famous game's finish as a puzzle: the loser's last mistake or only move, then the learner mates. */
export function famousPuzzle(id: string): Puzzle {
  const f = FAMOUS_GAMES.find(x => x.id === id)!, g = new Chess(), san = f.san.split(' ');
  for (const m of san.slice(0, f.from - 1)) g.move(m);
  const fen = g.fen();
  return { id: 'famous:' + id, fen, moves: san.slice(f.from - 1).map(m => g.move(m).lan), rating: 0, theme: 'famous' };
}

/** The star-hunt piece after a piece's own lesson; the king has no star hunt, so the queen just learnt comes back. */
const HERO: Record<string, Hero> = { rook: 'r', bishop: 'b', knight: 'n', queen: 'q', king: 'q' };

/** A whole game needs every piece, check and mate. */
const BEFORE_GAME = [...LEVELS[0]!, 'check', 'checkmate'];

/**
 * The class's game for a beginner who does not know every piece, check and mate yet: a small one with the piece just learnt,
 * in the envelope's words ('stars:r'). Null once a whole game makes sense.
 */
export function smallGame(s: AppState, lesson: string): string | null {
  if (s.start > 0 || BEFORE_GAME.every(id => s.done[id] || (id === 'checkmate' && lesson === id))) return null;
  return HERO[lesson] ? 'stars:' + HERO[lesson] : lesson === 'pawn' ? 'pawns' : lesson === 'check' ? 'king' : 'stars:r';
}

/** What the envelope after a class about `lesson` holds: 'famous:<id>', 'challenge:<theme>', 'stars:<piece>', 'pawns', 'king' or 'capture'. */
export function giftFor(s: AppState, lesson: string): string {
  if (HERO[lesson]) return 'stars:' + HERO[lesson];
  if (lesson === 'pawn' || lesson === 'enpassant') return 'pawns';
  if (lesson === 'check' && gameOpen(s, 'king')) return 'king';
  // A famous mate means nothing to someone who has not met checkmate.
  if (!s.start && !s.done.checkmate) return 'stars:r';
  const given = s.gifts ?? [], n = given.length;
  if (n % 3 === 0) {
    const next = FAMOUS.find(id => !given.includes('famous:' + id) && !(id === 'opera' && s.done.opera));
    if (next) return 'famous:' + next;
  }
  if (n % 3 === 2) {
    const games = ['capture', 'pawns', ...(gameOpen(s, 'king') ? ['king'] : [])];
    return games[Math.floor(n / 3) % games.length]!;
  }
  return 'challenge:' + (LESSON_THEME[lesson] ?? (s.puzzles.rating < 1000 ? 'mateIn1' : 'mateIn2'));
}

/** The class is finished: its envelope. One not opened yet stays. */
export function giveGift(s: AppState, lesson: string, d: number): void {
  if (s.gift && !s.gift.open) return;
  s.gift = { id: giftFor(s, lesson), d };
}

export function openGift(s: AppState, d: number): void {
  const g = s.gift;
  if (!g || g.open) return;
  g.open = true; g.d = d;
  (s.gifts ??= []).push(g.id);
}

/** Waiting to be opened or played, or played today. */
export const giftShown = (s: AppState, d: number): boolean => !!s.gift && (!s.gift.done || s.gift.d === d);

/** The star-hunt level to open: the first without stars, or the last. */
export function starTarget(s: AppState, piece: Hero): number {
  for (let n = 1; n <= STAR_LEVELS; n++) if (starOpen(s, piece, n) && !s.fun?.stars[starKey(piece, n)]) return n;
  return STAR_LEVELS;
}

/** The game on the board for 'stars:<piece>', 'pawns' or 'king'; undefined for anything else. */
export function miniOf(s: AppState, id: string): Options['mini'] {
  const [kind, x] = id.split(':');
  if (kind === 'stars') return { game: 'stars', piece: x as Hero, n: starTarget(s, x as Hero) };
  if (kind === 'pawns') return { game: 'pawns', level: Math.min(3, (s.fun?.pawns ?? 0) + 1) as 1 | 2 | 3 };
  if (kind === 'king') return { game: 'king', seed: Math.floor(Math.random() * 1e9) };
  return undefined;
}

/** The coach's challenge: an unseen puzzle a little above the learner's rating, or the one nearest to that. */
export function challengePuzzle(list: Puzzle[], st: PuzzleStats, rnd: () => number = Math.random): Puzzle | null {
  const seen = new Set(st.seen), fresh = list.filter(p => !seen.has(p.id));
  const up = fresh.filter(p => p.rating >= st.rating + 50 && p.rating <= st.rating + 250);
  if (up.length) return up[Math.floor(rnd() * up.length)]!;
  return (fresh.length ? fresh : list).reduce<Puzzle | null>((a, p) => !a || Math.abs(p.rating - st.rating - 150) < Math.abs(a.rating - st.rating - 150) ? p : a, null);
}

/** The lessons learnt, by the day each was last finished, newest day first. Lessons from before the time was kept are left out. */
export function learntDays(s: AppState, max = 7): { d: number; ids: string[] }[] {
  const days = new Map<number, string[]>();
  Object.entries(s.tally?.lessonAt ?? {}).filter(([id]) => s.done[id] && LESSONS[id]).sort((a, b) => b[1] - a[1])
    .forEach(([id, at]) => { const d = today(new Date(at)); days.set(d, [...(days.get(d) ?? []), id]); });
  return [...days].map(([d, ids]) => ({ d, ids })).slice(0, max);
}

/** The seven days, Monday to Sunday, of the week that day d is in. */
export const weekOf = (d: number): number[] => Array.from({ length: 7 }, (_, i) => d - (d + 3) % 7 + i);
