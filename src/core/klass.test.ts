import { test, expect } from 'vitest';
import { Chess } from 'chess.js';
import { fresh, nextLesson, addSlip } from './srs.ts';
import { LESSON_IDS, lesson } from './lessons.ts';
import { uciMove } from './judge.ts';
import { classFor, markStep, nextClass, markFromResult, homeworkFor, linePositions, askPositions, gameStartFen, LESSON_THEME, STEP_MIN } from './klass.ts';
import type { AppState } from './types.ts';
import type { Puzzle, Result } from '../play/session.ts';

const ready = (x: Partial<AppState> = {}): AppState => ({ ...fresh(), ready: true, greeted: true, ...x });
const kinds = (s: AppState, d = 100) => classFor(s, d).steps.map(x => x.kind);
const slip = (s: AppState, d: number) => addSlip(s, { fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', played: ['d1', 'd2'], best: ['d1', 'd8'] }, d);
const FORK_FEN = lesson('fork').fen!;
const fakePuzzle = (id: string, rating = 1000): Puzzle => {
  const g = new Chess(FORK_FEN), m = g.moves({ verbose: true })[0]!;
  return { id, fen: FORK_FEN, moves: [m.lan, 'a1a2'], rating, theme: 'fork' };
};

test('new class uses the next lesson', () => {
  const s = ready({ start: 2 });
  const want = nextLesson(s);
  expect(classFor(s, 100).id).toBe(want);
  expect(s.cls!.d).toBe(100);
});
test('fork class has all six kinds in order, warm only with due mistakes', () => {
  const s = ready({ start: 2 });
  slip(s, 100);
  expect(kinds(s)).toEqual(['warm', 'learn', 'ask', 'practice', 'game', 'wrap']);
  const t = ready({ start: 2 });
  expect(kinds(t)).toEqual(['learn', 'ask', 'practice', 'game', 'wrap']);
});
test('a piece lesson has no ask or practice', () => {
  const s = ready();
  expect(classFor(s, 100).id).toBe('rook');
  expect(kinds(s)).toEqual(['learn', 'game', 'wrap']);
});
test('an opening has ask but no practice', () => {
  const s = ready({ start: 2, cls: { id: 'italian', d: 100, done: ['learn'] } });
  const v = classFor(s, 100);
  expect(v.id).toBe('italian');
  expect(v.line).toBe(true);
  expect(kinds(s)).toEqual(['learn', 'ask', 'game', 'wrap']);
});
test('castling asks 3, each a legal opponent move then the next line move', () => {
  const L = lesson('castling'), ps = linePositions(L);
  expect(ps.length).toBe(3);
  for (const p of ps) {
    const g = new Chess(p.fen);
    const a = g.move(uciMove(p.moves[0]!));
    const b = g.move(uciMove(p.moves[1]!));
    expect(a && b).toBeTruthy();
    expect(L.line).toContain(b.san);
  }
});
test('a long line gives 4 positions, spread out', () => {
  const ps = linePositions(lesson('italian'));
  expect(ps.length).toBe(4);
  expect(new Set(ps.map(p => p.fen)).size).toBe(4);
});
test('now is the first not done', () => {
  const s = ready({ start: 2 });
  classFor(s, 100);
  markStep(s, 'learn', 100);
  expect(classFor(s, 100).now).toBe('ask');
});
test('class keeps its lesson when it is done elsewhere', () => {
  const s = ready({ start: 2 });
  const id = classFor(s, 100).id;
  s.done[id] = 3;
  const v = classFor(s, 101);
  expect(v.id).toBe(id);
  expect(v.steps.find(x => x.kind === 'learn')!.done).toBe(false);
});
test('carried class starts the day with its warm-up', () => {
  const s = ready({ start: 2 });
  slip(s, 100);
  classFor(s, 100);
  for (const k of ['warm', 'learn', 'ask'] as const) markStep(s, k, 100);
  slip(s, 101);
  const v = classFor(s, 101);
  expect(v.now).toBe('warm');
  expect(v.steps.find(x => x.kind === 'warm')!.done).toBe(false);
  expect(v.steps.find(x => x.kind === 'ask')!.done).toBe(true);
});
test('no due mistakes on a new day drops warm', () => {
  const s = ready({ start: 2 });
  slip(s, 100);
  classFor(s, 100);
  markStep(s, 'warm', 100);
  s.slips = [];
  expect(kinds(s, 101)).not.toContain('warm');
});
test('warm stays for the day after the due mistakes run out', () => {
  const s = ready({ start: 2 });
  slip(s, 100);
  classFor(s, 100);
  s.slips = [];
  expect(kinds(s, 100)).toContain('warm');
});
test('finishing sets end and homework; the next day starts the next lesson', () => {
  const s = ready({ start: 2 });
  const v = classFor(s, 100);
  for (const x of v.steps) markStep(s, x.kind, 100);
  expect(s.cls!.end).toBe(100);
  expect(classFor(s, 100).finished).toBe(true);
  expect(s.hw).toEqual(homeworkFor(v.id));
  s.done[v.id] = 3;
  const n = classFor(s, 101);
  expect(n.id).not.toBe(v.id);
  expect(n.finished).toBe(false);
});
test('marks carry the extras', () => {
  const s = ready({ start: 2 });
  classFor(s, 100);
  markStep(s, 'ask', 100, { ask: 3 });
  markStep(s, 'game', 100, { gameId: 'g1', moment: { fen: FORK_FEN, played: ['a2', 'a3'], best: ['c3', 'b5'] } });
  expect(s.cls).toMatchObject({ ask: 3, gameId: 'g1', moment: { played: ['a2', 'a3'] } });
});
test('game step resumes a saved game', () => {
  const s = ready({ start: 2, game: { pgn: '1. e4', side: 'w' } });
  expect(classFor(s, 100).resume).toBe(true);
  expect(classFor(ready(), 100).resume).toBe(false);
});
test('all lessons done picks the fewest stars', () => {
  const s = ready();
  for (const id of LESSON_IDS) s.done[id] = 3;
  s.done.pin = 1;
  expect(classFor(s, 100).id).toBe('pin');
});
test('theme table covers every lesson', () => {
  expect(LESSON_IDS.filter(id => !(id in LESSON_THEME))).toEqual([]);
  expect(LESSON_THEME.fork).toBe('fork');
  expect(LESSON_THEME.italian).toBeNull();
  expect(LESSON_THEME.opposition).toBe('pawnEndgame');
});
test('homework: puzzles for a theme lesson, the lesson again otherwise', () => {
  expect(homeworkFor('fork')).toEqual({ kind: 'puzzles', theme: 'fork', left: 3 });
  expect(homeworkFor('italian')).toEqual({ kind: 'lesson', id: 'italian' });
});
test('step minutes', () => {
  expect(STEP_MIN).toEqual({ warm: 3, learn: 4, ask: 5, practice: 5, game: 8, wrap: 2 });
});
test('askPositions: four different theme puzzles, or the line for an opening', () => {
  const list = Array.from({ length: 10 }, (_, i) => fakePuzzle('p' + i, 900 + i * 20));
  const ps = askPositions(lesson('fork'), list, { rating: 1000, solved: 0, tried: 0, seen: [] }, () => 0);
  expect(ps.length).toBe(4);
  expect(new Set(ps.map(p => p.id)).size).toBe(4);
  expect(askPositions(lesson('italian'), [], { rating: 1000, solved: 0, tried: 0, seen: [] }, () => 0).length).toBe(4);
});
test('gameStartFen: after the puzzle move for fork, normal start for mates, line end for openings', () => {
  const p = fakePuzzle('x');
  const g = new Chess(p.fen); g.move(uciMove(p.moves[0]!));
  expect(gameStartFen('fork', lesson('fork'), p)).toEqual({ fen: g.fen(), side: g.turn() });
  expect(gameStartFen('mateIn1', lesson('checkmate'), p)).toEqual({});
  const it = new Chess(); for (const m of lesson('italian').line!) it.move(m);
  expect(gameStartFen(null, lesson('italian'), null)).toEqual({ fen: it.fen(), side: 'w' });
  expect(gameStartFen(null, lesson('rook'), null)).toEqual({});
});

// Results of class-started sessions move the class on (spec: only those); other results leave it alone.
const forkCls = () => { const s = ready(); s.cls = { id: 'fork', d: 100, done: ['learn'] }; classFor(s, 100); return s; };
const setR = (step: 'ask' | 'practice', right: number, cls?: 'ask' | 'practice'): Result => ({ kind: 'set', step, right, total: 4, ...(cls ? { cls } : {}) });
const MOMENT = { fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', played: ['d1', 'd2'] as [string, string], best: ['d1', 'd8'] as [string, string] };
const gameR = (x: Partial<Extract<Result, { kind: 'game' }>> = {}): Result => ({ kind: 'game', won: true, slips: [MOMENT], fen: '', side: 'w', gameId: 'g1', cls: 'game', ...x });

test('a class set result marks its step, and ask keeps the first-try count', () => {
  const s = forkCls();
  markFromResult(s, setR('ask', 3, 'ask'), 100);
  expect(s.cls!.done).toEqual(['learn', 'ask']);
  expect(s.cls!.ask).toBe(3);
  markFromResult(s, setR('practice', 5, 'practice'), 100);
  expect(s.cls!.done).toEqual(['learn', 'ask', 'practice']);
  expect(s.cls!.ask).toBe(3);
});

test('results not started from the class leave it alone', () => {
  const s = forkCls();
  markFromResult(s, setR('ask', 3), 100);
  markFromResult(s, { kind: 'game', won: true, slips: [], fen: '', side: 'w', gameId: 'g' }, 100);
  markFromResult(s, { kind: 'lesson', id: 'fork', stars: 3, slips: 0, text: '', fen: '', side: 'w' }, 100);
  expect(s.cls!.done).toEqual(['learn']);
});

test('the class game keeps its first slip and its id; a lesson\'s game does not count', () => {
  const s = forkCls();
  markFromResult(s, gameR({ id: 'fork' }), 100);
  expect(s.cls!.done).not.toContain('game');
  markFromResult(s, gameR(), 100);
  expect(s.cls!.done).toContain('game');
  expect(s.cls!.moment).toEqual(MOMENT);
  expect(s.cls!.gameId).toBe('g1');
});

test('learn is marked only by this class\'s lesson', () => {
  const s = ready(); s.cls = { id: 'fork', d: 100, done: [] };
  markFromResult(s, { kind: 'lesson', id: 'pin', stars: 3, slips: 0, text: '', fen: '', side: 'w', cls: 'learn' }, 100);
  expect(s.cls.done).toEqual([]);
  markFromResult(s, { kind: 'lesson', id: 'fork', stars: 3, slips: 0, text: '', fen: '', side: 'w', cls: 'learn' }, 100);
  expect(s.cls.done).toEqual(['learn']);
});

test('the warm-up is marked by its fix result', () => {
  const s = ready(); slip(s, 90); s.cls = { id: 'fork', d: 100, done: ['learn'] }; classFor(s, 100);
  markFromResult(s, { kind: 'fix', fixed: 1, cls: 'warm' }, 100);
  expect(s.cls.done).toContain('warm');
});

test('homework puzzles count down, and a lesson homework is done by that lesson', () => {
  const s = forkCls();
  s.hw = { kind: 'puzzles', theme: 'fork', left: 3 };
  markFromResult(s, { kind: 'set', step: 'practice', right: 2, total: 3 }, 101);
  expect(s.hw).toEqual({ kind: 'puzzles', theme: 'fork', left: 0 });
  s.hw = { kind: 'lesson', id: 'italian' };
  markFromResult(s, { kind: 'lesson', id: 'castling', stars: 3, slips: 0, text: '', fen: '', side: 'w' }, 101);
  expect(s.hw.done).toBeUndefined();
  markFromResult(s, { kind: 'lesson', id: 'italian', stars: 3, slips: 0, text: '', fen: '', side: 'w', recall: true }, 101);
  expect(s.hw).toEqual({ kind: 'lesson', id: 'italian', done: true });
});

test('a replayed class game replaces the kept moment, even with no slip', () => {
  const s = forkCls();
  markFromResult(s, gameR(), 100);
  expect(s.cls!.moment).toEqual(MOMENT);
  markFromResult(s, gameR({ slips: [], gameId: 'g2' }), 100);
  expect(s.cls!.gameId).toBe('g2');
  expect(s.cls!.moment).toBeUndefined();
});

test('a beginner plays a small game with the piece just learnt; a whole one comes after the pieces, check and mate', () => {
  const s = ready({ game: { pgn: '1. e4', side: 'w' } }), seen: (string | null)[] = [];
  for (const id of ['rook', 'bishop', 'queen', 'king', 'knight', 'pawn', 'check', 'checkmate']) {
    s.cls = { id, d: 100, done: [] };
    const v = classFor(s, 100);
    seen.push(v.small);
    expect(v.resume).toBe(!v.small);
    s.done[id] = 3;
  }
  expect(seen).toEqual(['stars:r', 'stars:b', 'stars:q', 'stars:q', 'stars:n', 'pawns', 'king', null]);
  s.cls = { id: 'fork', d: 100, done: [] };
  expect(classFor(s, 100).small).toBeNull();
  expect(classFor(ready({ start: 1 }), 100).small).toBeNull();
});

test('the small game counts for its step, won or lost, and the next lesson can start the same day', () => {
  const s = ready();
  classFor(s, 100); s.done.rook = 3; markStep(s, 'learn', 100);
  const mini: Result = { kind: 'mini', game: 'stars', won: false, stars: 0, xp: 0, party: false };
  markFromResult(s, mini, 100);
  expect(s.cls!.done).toEqual(['learn']);
  markFromResult(s, { ...mini, cls: 'game' }, 100);
  expect(s.cls!.done).toEqual(['learn', 'game']);
  markStep(s, 'wrap', 100);
  expect(nextClass(s, 100)).toBe('bishop');
  expect(s.cls).toMatchObject({ id: 'bishop', d: 100, done: [] });
});
