// Today's class (spec 2026-12-27 coaching room): one lesson's idea, up to six steps in a fixed order, then homework.
// Pure: it reads and updates the state it is given; the caller saves.
import { Chess } from 'chess.js';
import type { AppState, ClassState, Color, Homework, Lesson, PuzzleStats, StepKind } from './types.ts';
import type { Puzzle, Result } from '../play/session.ts';
import type { Theme } from '../content/puzzles.ts';
import { choosePuzzle } from '../content/puzzles.ts';
import { LESSONS, LESSON_THEME, lesson as lessonOf } from './lessons.ts';
import { due, order } from './srs.ts';
import { begun, picks } from './picks.ts';
import { uciMove } from './judge.ts';
import { giveGift, smallGame } from './gift.ts';

export const ORDER: StepKind[] = ['warm', 'learn', 'ask', 'practice', 'game', 'wrap'];
export const STEP_MIN: Record<StepKind, number> = { warm: 3, learn: 4, ask: 5, practice: 5, game: 8, wrap: 2 };
/** Minutes for a beginner's small game in place of a whole one. */
const SMALL_MIN = 3;
/** Most "you tell me" positions in a class. */
export const ASK_N = 4;
export const PRACTICE_N = 6;
/** This share of the practice right first time makes the lesson firm: 4 of 6. */
const FIRM_SHARE = 2 / 3;

export { LESSON_THEME } from './lessons.ts';
/** Themes whose class game starts from one of their puzzles; a mate puzzle would end the game in a move or two. */
export const GAME_FROM_PUZZLE: Theme[] = ['fork', 'pin', 'skewer', 'discoveredAttack', 'hangingPiece', 'pawnEndgame', 'rookEndgame'];

export interface ClassView {
  id: string;
  theme: Theme | null;
  /** A line lesson (the openings and castling). */
  line: boolean;
  steps: { kind: StepKind; done: boolean; minutes: number }[];
  now: StepKind | null;
  finished: boolean;
  /** A coach game is saved: the game step resumes it. */
  resume: boolean;
  /** A beginner's game step: a small game instead of a whole one (core/gift.ts), or null. */
  small: string | null;
}

const isLine = (l: Lesson) => l.goal === 'line' && !!l.line?.length;

/** The coach's first pick; when every lesson is firm, the one with the fewest stars, first in path order on a tie. */
function pickLesson(s: AppState): string {
  const first = picks(s, 1)[0];
  if (first) return first.id;
  const ids = order(s);
  return ids.reduce((a, b) => ((s.done[b] ?? 0) < (s.done[a] ?? 0) ? b : a), ids[0]!);
}

/** The class for day d: started, rolled to a new lesson after a finished one, and its warm-up decided for the day. */
export function classFor(s: AppState, d: number): ClassView {
  let c = s.cls;
  if (!c || !LESSONS[c.id] || (c.end !== undefined && c.end < d)) c = s.cls = { id: pickLesson(s), d, done: [] };
  // Nothing learnt in it yet: a mistake the coach has found since goes first.
  if (!begun(c) && c.end === undefined) {
    const p = picks(s, 1)[0];
    if (p && (p.why.key === 'weak' || p.why.key === 'again')) c.id = p.id;
  }
  if (c.end === undefined && c.warmDay !== d) {
    c.warmDay = d;
    c.warm = due(s, d).length > 0;
    if (c.warm) c.done = c.done.filter(k => k !== 'warm');
  }
  const L = lessonOf(c.id), theme = LESSON_THEME[c.id] ?? null, line = isLine(L);
  const has: Record<StepKind, boolean> = {
    warm: !!c.warm, learn: true, ask: theme !== null || (line && linePositions(L).length >= 2), practice: theme !== null, game: true, wrap: true
  };
  const cls = c, small = smallGame(s, c.id);
  const steps = ORDER.filter(k => has[k]).map(kind => ({ kind, done: cls.done.includes(kind), minutes: kind === 'game' && small ? SMALL_MIN : STEP_MIN[kind] }));
  return { id: c.id, theme, line, steps, now: steps.find(x => !x.done)?.kind ?? null, finished: c.end !== undefined, resume: !!s.game && !small, small };
}

/** A beginner goes on at their own pace: the next class starts now, not tomorrow. Returns its lesson. */
export function nextClass(s: AppState, d: number): string {
  delete s.cls;
  return classFor(s, d).id;
}

/** The next class's lesson as things stand now, or null when no other lesson is left to pick. A game played before then can change it. */
export function tomorrow(s: AppState, view: ClassView, d: number): string | null {
  if (!view.finished) return picks(s).find(p => p.id !== view.id)?.id ?? null;
  // classFor writes the class it makes, so it works on a copy.
  return classFor({ ...s, cls: s.cls && { ...s.cls } }, d + 1).id;
}

/** A step of the class is done. The wrap step finishes the class and sets its homework. */
export function markStep(s: AppState, kind: StepKind, d: number, extra: { ask?: number; moment?: ClassState['moment']; gameId?: string } = {}): void {
  const c = s.cls;
  if (!c || c.end !== undefined) return;
  if (!c.done.includes(kind)) c.done.push(kind);
  if (extra.ask !== undefined) c.ask = extra.ask;
  // A class game brings its own moment, or none: a moment from an earlier class game must not stay beside it.
  if ('gameId' in extra || 'moment' in extra) { c.moment = extra.moment; c.gameId = extra.gameId; }
  if (kind === 'wrap') { c.end = d; s.hw = homeworkFor(c.id); giveGift(s, c.id, d); }
}

/**
 * A session's result moves the class on only when the class started it (`r.cls`), and only for its own step: the class's
 * lesson for learn, a set for ask and practice, a coach game for game. Homework counts results started outside the class.
 */
export function markFromResult(s: AppState, r: Result, d: number): void {
  if (r.gift) { if (s.gift?.id === r.gift) s.gift.done = true; return; }
  const c = s.cls;
  if (r.cls && c && c.end === undefined) {
    if (r.cls === 'warm' && r.kind === 'fix') markStep(s, 'warm', d);
    else if (r.cls === 'learn' && r.kind === 'lesson' && r.id === c.id) markStep(s, 'learn', d);
    else if (r.cls === 'practice' && r.kind === 'set' && r.step === 'practice') {
      if (r.total && r.right >= r.total * FIRM_SHARE) (s.proof ??= {})[c.id] = Date.now();
      markStep(s, 'practice', d);
    }
    else if (r.cls === 'ask' && r.kind === 'set' && r.step === 'ask') markStep(s, 'ask', d, { ask: r.right });
    else if (r.cls === 'game' && r.kind === 'mini') markStep(s, 'game', d, { gameId: undefined });
    else if (r.cls === 'game' && r.kind === 'game' && !r.id) markStep(s, 'game', d, { moment: r.slips[0] as ClassState['moment'], gameId: r.gameId });
    return;
  }
  const hw = s.hw;
  if (r.cls || !hw) return;
  if (hw.kind === 'puzzles' && r.kind === 'set' && r.step === 'practice') hw.left = Math.max(0, hw.left - r.total);
  else if (hw.kind === 'lesson' && r.kind === 'lesson' && r.id === hw.id) hw.done = true;
}

export function homeworkFor(id: string): Homework {
  const theme = LESSON_THEME[id] ?? null;
  return theme ? { kind: 'puzzles', theme, left: 3 } : { kind: 'lesson', id };
}

/**
 * "You tell me" positions from a line lesson: at the learner's line moves, the opponent's move before it, then the learner's.
 * A learner move with no opponent move before it is left out. At most four, spread over the line.
 */
export function linePositions(L: Lesson): Puzzle[] {
  if (!isLine(L)) return [];
  const line = L.line!, g = new Chess(L.fen), fens: string[] = [], lans: string[] = [];
  for (const san of line) { fens.push(g.fen()); lans.push(g.move(san).lan); }
  const first = new Chess(L.fen).turn() === L.side ? 0 : 1, mine = line.map((_, i) => i).filter(i => i >= 1 && i % 2 === first);
  const all = mine.map(i => ({ id: `line:${L.id}:${i}`, fen: fens[i - 1]!, moves: [lans[i - 1]!, lans[i]!], rating: 0, theme: 'line' }));
  if (all.length <= ASK_N) return all;
  return Array.from({ length: ASK_N }, (_, k) => all[Math.round(k * (all.length - 1) / (ASK_N - 1))]!);
}

/** The class's "you tell me" positions: four unseen theme puzzles near the learner's rating, or the line's positions. */
export function askPositions(L: Lesson, list: Puzzle[], st: PuzzleStats, rnd: () => number): Puzzle[] {
  if (isLine(L)) return linePositions(L);
  return pickSome(list, st, ASK_N, rnd);
}

/** n different puzzles, each chosen as `choosePuzzle` would, without repeats. */
export function pickSome(list: Puzzle[], st: PuzzleStats, n: number, rnd: () => number): Puzzle[] {
  const out: Puzzle[] = [], seen = [...st.seen];
  while (out.length < n) {
    const used = new Set(out.map(p => p.id));
    const p = choosePuzzle(list.filter(x => !used.has(x.id)), { ...st, seen }, rnd);
    if (!p) break;
    out.push(p); seen.push(p.id);
  }
  return out;
}

/** Where the class game starts: a theme puzzle's position after its first move, the line's end, or the normal start ({}). */
export function gameStartFen(theme: Theme | null, L: Lesson, puzzle: Puzzle | null): { fen?: string; side?: Color } {
  if (theme && GAME_FROM_PUZZLE.includes(theme) && puzzle) {
    const g = new Chess(puzzle.fen);
    g.move(uciMove(puzzle.moves[0]!));
    return { fen: g.fen(), side: g.turn() };
  }
  // A lesson that starts from a position is played out from there: its line may end in mate.
  if (isLine(L) && L.fen) return { fen: L.fen, side: L.side };
  if (isLine(L)) {
    const g = new Chess();
    for (const m of L.line!) g.move(m);
    return { fen: g.fen(), side: L.side };
  }
  return {};
}
