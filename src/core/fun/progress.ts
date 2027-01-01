// खेल का मैदान progress (spec 2026-12-27 fun games, sections 9 and 10): best results, what is open, XP, day credit and the cards.
import type { AppState, FunState, Stage } from '../types.ts';
import { countFun, today } from '../srs.ts';
import { STAGES, LESSON_IDS, coreIn, lessonsIn } from '../lessons.ts';
import { XP } from '../rewards.ts';
import { HEROES, STAR_LEVELS, type Hero } from './stars.ts';
import { captureStars } from './capture.ts';

export type GameId = 'stars' | 'pawns' | 'capture' | 'king';
export const GAMES: GameId[] = ['stars', 'pawns', 'capture', 'king'];

/** The saved results, made on first use so that old profiles load unchanged. */
export function fun(s: AppState): FunState {
  return (s.fun ??= { stars: {}, pawns: 0, capture: 0, king: 0, boss: {} });
}

export const starKey = (piece: Hero, n: number): string => `stars:${piece}:${n}`;

/** Level 1 is always open; each next level opens when the one before has any stars. */
export const starOpen = (s: AppState, piece: Hero, n: number): boolean => n === 1 || (s.fun?.stars[starKey(piece, n - 1)] ?? 0) > 0;

export function starTotal(s: AppState): { got: number; max: number } {
  return { got: Object.values(s.fun?.stars ?? {}).reduce((a, n) => a + n, 0), max: HEROES.length * STAR_LEVELS * 3 };
}

/** Save the king needs the check lesson; the other games are always open. */
export const gameOpen = (s: AppState, g: GameId): boolean => g !== 'king' || !!s.done.check;

export function bossOpen(s: AppState, st: Stage): { open: boolean; done: number; total: number } {
  const ids = coreIn(st), done = ids.filter(id => s.done[id]).length;
  return { open: done === ids.length, done, total: ids.length };
}

/** A finished star-hunt level: 5 XP for each star better than before; the party is for the first three stars. */
export function recordStars(s: AppState, piece: Hero, n: number, stars: number, d = today()): { xp: number; party: boolean } {
  const f = fun(s), k = starKey(piece, n), old = f.stars[k] ?? 0;
  f.stars[k] = Math.max(old, stars);
  return gain(s, XP.funStar * Math.max(0, stars - old), stars === 3 && old < 3, d);
}

/** A finished pawn race: a win gives 10 XP; the party is for the first win at level 3. */
export function recordPawns(s: AppState, level: number, won: boolean, d = today()): { xp: number; party: boolean } {
  const f = fun(s), old = f.pawns;
  if (won) f.pawns = Math.max(old, level);
  return gain(s, won ? XP.pawnWin : 0, won && level === 3 && old < 3, d);
}

/** A finished capture round: 2 XP per right answer; the best score is kept. */
export function recordCapture(s: AppState, score: number, d = today()): { xp: number; best: number; newBest: boolean; party: boolean } {
  const f = fun(s), old = f.capture;
  f.capture = Math.max(old, score);
  const r = gain(s, XP.capture * score, captureStars(score) === 3 && captureStars(old) < 3, d);
  return { xp: r.xp, best: f.capture, newBest: score > old, party: r.party };
}

/** A finished save-the-king round: 1 XP per right answer; the best stars are kept. */
export function recordKing(s: AppState, stars: number, right: number, d = today()): { xp: number; party: boolean } {
  const f = fun(s), old = f.king;
  f.king = Math.max(old, stars);
  return gain(s, XP.king * right, stars === 3 && old < 3, d);
}

/** A boss attempt: 50 XP and the party on the first win, 10 XP on later wins, nothing for a loss. */
export function recordBoss(s: AppState, st: Stage, won: boolean, d = today()): { xp: number; party: boolean } {
  const f = fun(s), first = won && !f.boss[st];
  if (first) f.boss[st] = d;
  return gain(s, !won ? 0 : first ? XP.boss : XP.bossAgain, first, d);
}

function gain(s: AppState, xp: number, party: boolean, d: number) {
  s.xp += xp;
  countFun(s, d);
  return { xp, party };
}

/** Every card in the collection: one per lesson (path order), one per game, one per boss. */
export const CARD_IDS: string[] = [
  ...STAGES.flatMap(st => lessonsIn(st)).map(id => 'lesson:' + id),
  ...GAMES.map(g => 'game:' + g),
  ...STAGES.map(st => 'boss:' + st)
];

/** The cards earned, worked out from the saved state: a lesson with any stars, a game finished with at least a star, a boss won. */
export function cardsOf(s: AppState): string[] {
  const f = s.fun, has: Record<string, boolean> = {
    'game:stars': Object.values(f?.stars ?? {}).some(n => n > 0),
    'game:pawns': (f?.pawns ?? 0) > 0,
    'game:capture': captureStars(f?.capture ?? 0) > 0,
    'game:king': (f?.king ?? 0) > 0
  };
  return CARD_IDS.filter(c => {
    const [kind, id] = c.split(':') as [string, string];
    if (kind === 'lesson') return !!s.done[id];
    if (kind === 'boss') return !!f?.boss[id as Stage];
    return has[c];
  });
}

// Every lesson has a card: a lesson missing from the path would be a card nobody can see.
if (LESSON_IDS.length !== CARD_IDS.filter(c => c.startsWith('lesson:')).length) throw new Error('a lesson is missing from the stages');
