// What the bubble under the board says: the coach's last words, or else whose move it is.
import type { Mood } from '../play/session.ts';

export type LineState = { caption: string; mood: Mood; busy: boolean; over: boolean; friend: boolean; turn: 'w' | 'b' };

export function coachLine(x: LineState): { key: string } | { text: string } {
  if (x.caption) return { text: x.caption };
  if (x.over) return { text: '' };
  if (x.mood === 'think') return { key: 'ui.coach.thinking' };
  if (x.friend) return { key: x.turn === 'w' ? 'ui.coach.whiteMove' : 'ui.coach.blackMove' };
  return { key: x.busy ? 'ui.coach.thinking' : 'ui.coach.yourMove' };
}
