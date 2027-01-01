// The test of a stage (spec 2027-01-01 good coach): six positions, one move each, once its lessons are done.
// Nothing is locked behind it. The ratings and the pass mark are our first guess until rated players have tried them.
import type { AppState } from './types.ts';
import type { Puzzle, Result } from '../play/session.ts';
import type { Theme } from '../content/puzzles.ts';
import { LESSON_THEME, lesson } from './lessons.ts';
import { LEVELS } from './levels.ts';
import { linePositions } from './klass.ts';
import { countPuzzle, today } from './srs.ts';

export const EXAM_N = 6, EXAM_PASS = 4;
/** The puzzle rating aimed at, by stage. */
const RATING = [450, 600, 800, 1000, 1200, 1400, 1600, 1750, 1900, 2050];
/** At most this many of the six come from the stage's move-by-move lessons. */
const LINES = 2, NEAR = 12;

const allDone = (s: AppState, n: number) => LEVELS[n - 1]!.every(id => s.done[id]);
export const passed = (s: AppState, n: number): boolean => (s.exams?.[n]?.best ?? 0) >= EXAM_PASS;
/** Whether the stage's test can be taken: its lessons are done. */
export const examOpen = allDone;

/** The test the coach asks for now: of the highest finished stage, unless it or a higher one is passed. */
export function examDue(s: AppState): number | null {
  for (let n = LEVELS.length; n > 0; n--) { if (passed(s, n)) return null; if (allDone(s, n)) return n; }
  return null;
}

/** The themes the stage's lessons teach. Stage 1 knows only how the pieces move, so it is asked to take what is free. */
export function examThemes(n: number): Theme[] {
  const out = [...new Set(LEVELS[n - 1]!.flatMap(id => LESSON_THEME[id] ?? []))];
  return out.length ? out : ['hangingPiece'];
}

export interface ExamItem { puzzle: Puzzle; lesson: string }

/** Six positions, the themes in turn, none seen before while others are left, easiest first. */
export function buildExam(s: AppState, n: number, pools: Partial<Record<Theme, Puzzle[]>>, rnd: () => number = Math.random): ExamItem[] {
  const ids = LEVELS[n - 1]!, seen = new Set(s.puzzles.seen), out: ExamItem[] = [];
  const any = <T,>(xs: T[]): T | undefined => xs[Math.floor(rnd() * xs.length)];
  // The lesson to go over after a wrong answer: of those with this theme, the one with the fewest stars.
  const teaches = (th: Theme) => ids.filter(id => LESSON_THEME[id] === th).sort((a, b) => (s.done[a] ?? 0) - (s.done[b] ?? 0))[0] ?? ids[0]!;
  const lines = ids.filter(id => linePositions(lesson(id)).length);
  while (lines.length && out.length < LINES) {
    const id = any(lines)!; lines.splice(lines.indexOf(id), 1);
    out.push({ puzzle: any(linePositions(lesson(id)))!, lesson: id });
  }
  const themes = examThemes(n).filter(th => pools[th]?.length);
  for (let i = 0; themes.length && out.length < EXAM_N && i < 4 * EXAM_N; i++) {
    const th = themes[i % themes.length]!, free = pools[th]!.filter(p => !out.some(x => x.puzzle.id === p.id)), fresh = free.filter(p => !seen.has(p.id));
    const near = [...(fresh.length ? fresh : free)].sort((a, b) => Math.abs(a.rating - RATING[n - 1]!) - Math.abs(b.rating - RATING[n - 1]!)).slice(0, NEAR);
    const p = any(near);
    if (p) out.push({ puzzle: p, lesson: teaches(th) });
  }
  return out.sort((a, b) => a.puzzle.rating - b.puzzle.rating);
}

/** A finished test: the best score is kept, and its positions do not come again soon. */
export function takeExam(s: AppState, r: Result, d = today()): void {
  if (r.kind !== 'test' || !r.exam) return;
  const { n, ids } = r.exam, right = r.right.filter(Boolean).length;
  (s.exams ??= {})[n] = { best: Math.max(s.exams[n]?.best ?? 0, right), at: Date.now() };
  const puzzles = ids.filter(id => !id.startsWith('line:'));
  s.puzzles.seen = [...s.puzzles.seen.filter(x => !puzzles.includes(x)), ...puzzles].slice(-500);
  for (const ok of r.right) countPuzzle(s, d, ok);
}

/** The lessons behind the wrong answers, each once. */
export const toRepeat = (right: boolean[], lessons: string[]): string[] => [...new Set(lessons.filter((_, i) => !right[i]))];
