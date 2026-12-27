// The coach's line for what a student is doing now (spec 2026-12-27 login and coach, section 6).
// The student's phone sends a short code ("game:14", "puzzles:8", "lesson:rook", "fun", "fix", "friend", "app"); the coach's phone words it.
import type { Lang } from './types.ts';
import type { LiveState } from '../cloud/Cloud.ts';
import { LESSONS } from './lessons.ts';

/** In the app but off the board: only that, never a board. */
export const OFF_BOARD: Omit<LiveState, 'profileId'> = { activity: 'app', fen: null, last: null, slips: 0, side: null, friend: false };

/** Live and doing something on the board (a game, puzzles, a lesson…), not only in the app. */
export const busy = (s: LiveState | null | undefined): boolean => !!s && s.activity !== OFF_BOARD.activity;

type Tr = (p: string, v?: Record<string, string | number | undefined>) => string;

export function activityText(s: LiveState, tr: Tr, lang: Lang): string {
  if (s.friend) return tr('ui.live.friend');
  const [kind, arg = ''] = s.activity.split(':');
  if (kind === 'game') return tr('ui.live.game', { n: arg });
  if (kind === 'puzzles') return tr('ui.live.puzzles', { n: arg });
  if (kind === 'lesson') return tr('ui.live.lesson', { title: LESSONS[arg]?.text[lang].title ?? arg });
  if (kind === 'fun') return tr('ui.live.fun');
  if (kind === 'fix') return tr('ui.live.fix');
  if (kind === 'app') return tr('ui.live.app');
  return tr('ui.live.play');
}
