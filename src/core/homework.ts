import type { AppState, HwBase, Tally } from './types.ts';
import { LESSONS } from './lessons.ts';
import { THEMES } from '../content/puzzles.ts';

export type { HwBase, Tally } from './types.ts';

/** Homework a coach gives a class or one student (spec 2026-12-27 login and coach). */
export type HwKind = 'lesson' | 'puzzles' | 'game';
/** The target of a game against the coach: there is no level (Task 9), but the server needs 1 to 64 characters. */
export const GAME_TARGET = 'coach';

export interface CoachHw {
  id: string;
  classId: string;
  /** One student, or null for the whole class. */
  profileId: string | null;
  kind: HwKind;
  /** A lesson id, a puzzle theme, or GAME_TARGET for a game with the coach. */
  target: string;
  count: number;
  /** Day number it is due. */
  due: number;
  /** When it was given (ms). */
  given: number;
}

export function tally(s: AppState): Tally {
  return (s.tally ??= { theme: {}, lessonAt: {}, coachGames: 0 });
}

/** Where this homework counts from. Taken the first time the phone sees it and never reset. */
export function baseline(s: AppState, hw: CoachHw, now: number): HwBase {
  const all = (s.hwBase ??= {});
  const t = s.tally;
  return (all[hw.id] ??= { at: now, solved: t?.theme[hw.target] ?? 0, games: t?.coachGames ?? 0 });
}

export function hwProgress(s: AppState, hw: CoachHw): { done: number; total: number; complete: boolean } {
  const base = s.hwBase?.[hw.id];
  const t = s.tally;
  const total = hw.kind === 'puzzles' ? hw.count : 1;
  let done = 0;
  if (base && t) {
    if (hw.kind === 'lesson') done = (t.lessonAt[hw.target] ?? 0) > base.at ? 1 : 0;
    else if (hw.kind === 'game') done = t.coachGames > base.games ? 1 : 0;
    else done = Math.max(0, Math.min(hw.count, (t.theme[hw.target] ?? 0) - base.solved));
  }
  return { done, total, complete: done >= total };
}

const weekday = (d: number) => (d + 4) % 7; // 0 is Sunday; day 0 was a Thursday

export function dueDay(choice: 'tomorrow' | 'friday' | 'week', d: number): number {
  if (choice === 'tomorrow') return d + 1;
  if (choice === 'week') return d + 7;
  return d + ((5 - weekday(d) + 7) % 7 || 7);
}

export type DueLabel = { key: 'today' | 'tomorrow' | 'day'; day?: number } | { key: 'late'; n: number };

export function dueLabel(due: number, d: number): DueLabel {
  if (due < d) return { key: 'late', n: d - due };
  if (due === d) return { key: 'today' };
  if (due === d + 1) return { key: 'tomorrow' };
  return { key: 'day', day: due };
}

/** Homework the app can open: a lesson it has, a puzzle theme it has, or a game with the coach. Anything else never reaches the child. */
export function knownTarget(hw: CoachHw): boolean {
  if (hw.kind === 'lesson') return Object.hasOwn(LESSONS, hw.target);
  if (hw.kind === 'puzzles') return (THEMES as readonly string[]).includes(hw.target);
  return hw.target === GAME_TARGET;
}

/** The homework a coach's reminder is about, only when the app knows it (so a reminder never shows a made-up target). */
export function nudged(list: CoachHw[], hwId: string): CoachHw | undefined {
  return list.find(x => x.id === hwId && knownTarget(x));
}

/** On the student's Home: open homework, and finished homework until its due day; nothing a week after it was due. */
export function visibleToStudent(hw: CoachHw, s: AppState, d: number): boolean {
  if (!knownTarget(hw) || d > hw.due + 7) return false;
  return !hwProgress(s, hw).complete || d <= hw.due;
}
