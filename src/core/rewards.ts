// XP, levels and badges. Badges are worked out from the saved state, so each is earned once.
import type { AppState } from './types.ts';
import { streak, today } from './srs.ts';
import { STAGES, lessonsIn } from './lessons.ts';

export const XP = { star: 10, puzzle: 5, game: 10, win: 20, fixed: 5, rush: 2, funStar: 5, pawnWin: 10, capture: 2, king: 1, boss: 50, bossAgain: 10 };

/** Level L starts at 25·L·(L−1) XP; `from` and `to` are where this level and the next one start. */
export function levelOf(xp: number): { level: number; from: number; to: number } {
  let level = 1;
  while (xp >= 25 * level * (level + 1)) level++;
  return { level, from: 25 * level * (level - 1), to: 25 * level * (level + 1) };
}

/** Wins against coach strength `from` or stronger. */
const wins = (s: AppState, from: number) => s.wins.slice(from).reduce((a, n) => a + n, 0);

const RULES: Record<string, (s: AppState, d: number) => boolean> = {
  firstLesson: s => Object.keys(s.done).length > 0,
  ...Object.fromEntries(STAGES.map(st => [st, (s: AppState) => lessonsIn(st).every(id => s.done[id])])),
  firstWin: s => wins(s, 0) >= 1,
  beatMedium: s => wins(s, 1) >= 1,
  beatHard: s => wins(s, 2) >= 1,
  beatFull: s => wins(s, 3) >= 1,
  puzzles10: s => s.puzzles.solved >= 10,
  puzzles100: s => s.puzzles.solved >= 100,
  streak7: (s, d) => streak(s, d) >= 7,
  fixed10: s => Object.values(s.log).reduce((a, l) => a + l.fixed, 0) >= 10,
  rush10: s => s.rush.best >= 10,
  rush20: s => s.rush.best >= 20,
  ...Object.fromEntries(STAGES.map(st => ['boss_' + st, (s: AppState) => !!s.fun?.boss[st]]))
};

export const BADGE_IDS: string[] = Object.keys(RULES);

/** Record every newly earned badge with the day, and return their ids. */
export function newBadges(s: AppState, d = today()): string[] {
  const got = BADGE_IDS.filter(id => !(id in s.badges) && RULES[id]!(s, d));
  for (const id of got) s.badges[id] = d;
  return got;
}
