// The coach's line for what a student is doing now (spec 2026-12-27 login and coach, section 6).
// The student's phone sends a short code ("game:14", "puzzles:8", "lesson:rook", "fun", "fix", "friend"); the coach's phone words it.
import type { Lang } from './types.ts';
import type { LiveState } from '../cloud/Cloud.ts';
import { LESSONS } from './lessons.ts';

type Tr = (p: string, v?: Record<string, string | number | undefined>) => string;

export function activityText(s: LiveState, tr: Tr, lang: Lang): string {
  if (s.friend) return tr('ui.live.friend');
  const [kind, arg = ''] = s.activity.split(':');
  if (kind === 'game') return tr('ui.live.game', { n: arg });
  if (kind === 'puzzles') return tr('ui.live.puzzles', { n: arg });
  if (kind === 'lesson') return tr('ui.live.lesson', { title: LESSONS[arg]?.text[lang].title ?? arg });
  if (kind === 'fun') return tr('ui.live.fun');
  if (kind === 'fix') return tr('ui.live.fix');
  return tr('ui.live.play');
}
