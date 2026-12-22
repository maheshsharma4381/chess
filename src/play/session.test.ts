import { describe, test, expect, vi, beforeEach } from 'vitest';
import { Chess } from 'chess.js';
import { Session, type Result, type Deps } from './session.ts';
import { fresh } from '../core/srs.ts';
import type { Engine } from '../engine/engine.ts';
import type { AppState, Line } from '../core/types.ts';

/** Fake engine: scripted answers by FEN prefix, otherwise the first legal move at 0. */
function fakeEngine(script: Record<string, Line[]> = {}): Engine & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    async analyse(fen) {
      calls.push(fen);
      const key = Object.keys(script).find(k => fen.startsWith(k));
      if (key) return script[key]!;
      const g = new Chess(fen);
      const ms = g.moves({ verbose: true });
      return ms.length ? [{ cp: 0, pv: [ms[0]!.lan] }] : [];
    },
    stop() {}
  };
}

function setup(state: AppState = { ...fresh(), ready: true, greeted: true }, engine = fakeEngine(), extra: Partial<Deps> = {}) {
  const said: string[] = [], results: Result[] = [];
  let left = 0;
  const deps: Deps = {
    engine, state, save: () => {}, changed: () => {},
    speak: async t => { said.push(t); }, stopSpeech: () => {},
    done: r => { results.push(r); }, leave: () => { left++; },
    wait: async () => {}, now: () => 0, random: () => 0, setTimer: () => () => {}, ...extra
  };
  const s = new Session(deps);
  return { s, said, results, state, engine, left: () => left };
}
const flush = () => new Promise(r => setTimeout(r, 0));

beforeEach(() => { vi.restoreAllMocks(); });

describe('basic lessons (collect)', () => {
  test('the rook lesson: capture every pawn, three stars, no engine needed', async () => {
    const { s, results, state, said, engine } = setup();
    await s.begin({ mode: 'learn', id: 'rook' });
    expect(said[0]).toMatch(/रूक/);
    for (const [a, b] of [['a1', 'a7'], ['a7', 'd7'], ['d7', 'd3'], ['d3', 'h3'], ['h3', 'h7']]) await s.play(a!, b!);
    await flush();
    expect(results[0]).toMatchObject({ kind: 'lesson', id: 'rook', stars: 3 });
    expect(state.done.rook).toBe(3);
    expect(engine.calls.length).toBe(0);
  });
});

describe('opening lines', () => {
  test('a wrong move gets an arrow to the book move and counts one slip', async () => {
    const { s, said } = setup();
    await s.begin({ mode: 'learn', id: 'italian' });
    expect(s.arrow).toEqual(['e2', 'e4']);
    await s.play('d2', 'd4');
    expect(s.arrow).toEqual(['e2', 'e4']);
    expect(said.at(-1)).toMatch(/e4/);
    await s.play('e2', 'e4');
    await flush();
    expect(s.fen).toContain('4p3/4P3');
  });
  test('the whole Italian line finishes the lesson; recall has no arrows', async () => {
    const { s, results } = setup();
    const moves = [['e2', 'e4'], ['g1', 'f3'], ['f1', 'c4'], ['c2', 'c3'], ['d2', 'd3'], ['e1', 'g1']];
    await s.begin({ mode: 'learn', id: 'italian', recall: true });
    expect(s.arrow).toBeNull();
    for (const [a, b] of moves) { await s.play(a!, b!); await flush(); }
    expect(results[0]).toMatchObject({ kind: 'lesson', id: 'italian', stars: 3, recall: true });
  });
});

describe('free game: slips (PRD 8.1)', () => {
  // After 1.e4 e5 2.Nf3 Nc6, Nxe5 loses the knight to Nxe5.
  const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3';
  const engine = () => fakeEngine({
    [fen.split(' ')[0]!]: [{ cp: 40, pv: ['f1b5'] }, { cp: 30, pv: ['d2d4'] }],
    'r1bqkbnr/pppp1ppp/2n5/4N3/4P3': [{ cp: 250, pv: ['c6e5'] }]
  });
  test('first slip: take back and ask a question; second: name the piece; third: arrow', async () => {
    const st = { ...fresh(), ready: true, greeted: true };
    const { s, said } = setup(st, engine());
    await s.begin({ mode: 'free', fen, side: 'w' });
    await s.play('f3', 'e5');
    expect(s.fen).toBe(fen);
    expect(said.at(-1)).toMatch(/\?$/);
    expect(st.slips.length).toBe(1);
    expect(st.slips[0]).toMatchObject({ played: ['f3', 'e5'], best: ['f1', 'b5'] });
    await s.play('f3', 'e5');
    expect(said.at(-1)).toMatch(/b5|f1/);
    expect(s.arrow).toBeNull();
    await s.play('f3', 'e5');
    expect(s.arrow).toEqual(['f1', 'b5']);
    expect(st.slips.length).toBe(1);
    expect(st.skill.opening).toEqual({ moves: 1, slips: 1 });
  });
  test('asking "why" explains the last slip from its facts', async () => {
    const { s, said } = setup({ ...fresh(), ready: true, greeted: true, lang: 'en' }, engine());
    await s.begin({ mode: 'free', fen, side: 'w' });
    await s.play('f3', 'e5');
    await s.hear('why is this move wrong');
    expect(said.at(-1)).toMatch(/knight on e5/);
  });
  test('the game is saved after every move', async () => {
    const st = { ...fresh(), ready: true, greeted: true };
    const { s } = setup(st);
    await s.begin({ mode: 'free' });
    await s.play('e2', 'e4'); await flush();
    expect(st.game?.pgn).toContain('1. e4');
  });
});

describe('my mistakes', () => {
  test('a right answer is graded and the drill ends', async () => {
    const fen = '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1';
    const st = { ...fresh(), ready: true, greeted: true, slips: [{ fen, played: ['h2', 'h3'] as [string, string], best: ['d1', 'd8'] as [string, string], box: 0, due: 0 }] };
    const { s, results } = setup(st, fakeEngine({ '6k1/5ppp': [{ mate: 1, pv: ['d1d8'] }] }));
    await s.begin({ mode: 'fix', fen });
    await s.play('d1', 'd8'); await flush();
    expect(st.slips[0]!.box).toBe(1);
    expect(results.at(-1)).toEqual({ kind: 'fix', fixed: 1 });
  });
});

describe('puzzles', () => {
  const puzzle = { id: 'p1', fen: '6k1/5ppp/8/8/8/8/5PPP/r2R2K1 b - - 0 1', moves: ['a1a2', 'd1d8'], rating: 900, theme: 'mateIn1' };
  test('the opponent moves first, then the learner solves it', async () => {
    const st = { ...fresh(), ready: true, greeted: true };
    const { s, results } = setup(st);
    await s.begin({ mode: 'puzzle', puzzle });
    expect(s.side).toBe('w');
    await s.play('d1', 'd8'); await flush();
    expect(results[0]).toMatchObject({ kind: 'puzzle', solved: true });
    expect(st.puzzles.rating).toBeGreaterThan(800);
    expect(st.puzzles.solved).toBe(1);
  });
  test('two wrong answers show the move and count as not solved', async () => {
    const st = { ...fresh(), ready: true, greeted: true };
    const { s, results } = setup(st);
    await s.begin({ mode: 'puzzle', puzzle });
    await s.play('h2', 'h3'); await s.play('h2', 'h3');
    expect(s.arrow).toEqual(['d1', 'd8']);
    await s.play('d1', 'd8'); await flush();
    expect(results[0]).toMatchObject({ kind: 'puzzle', solved: false });
    expect(st.puzzles.rating).toBeLessThan(800);
  });
});

describe('spoken doubts', () => {
  test('glossary, commands and the computer question', async () => {
    const { s, said, left } = setup({ ...fresh(), ready: true, greeted: true, lang: 'en' });
    await s.begin({ mode: 'free' });
    await s.hear('what is a fork');
    expect(said.at(-1)).toMatch(/one piece attacking two/);
    await s.hear('are you a human');
    expect(said.at(-1)).toMatch(/computer program/);
    await s.hear('go home');
    expect(left()).toBe(1);
  });
  test('a child in distress gets the fixed safety message and the lesson stops', async () => {
    const { s, results, said } = setup({ ...fresh(), ready: true, greeted: true, lang: 'en' });
    await s.begin({ mode: 'free' });
    await s.hear('my dad hits me');
    expect(said.join(' ')).toMatch(/1098/);
    expect(results[0]).toMatchObject({ kind: 'safety' });
    expect(s.active).toBe(false);
  });
  test('the first start says the coach is a computer program', async () => {
    const st = { ...fresh(), ready: true, lang: 'en' as const };
    const { s, said } = setup(st);
    await s.begin({ mode: 'free' });
    expect(said[0]).toMatch(/computer program/);
    expect(st.greeted).toBe(true);
  });
});

describe('privacy while coaching', () => {
  test('no network call, and nothing about manner is saved', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const st = { ...fresh(), ready: true, greeted: true };
    const { s } = setup(st);
    await s.begin({ mode: 'free' });
    for (const [a, b] of [['e2', 'e4'], ['d2', 'd4'], ['g1', 'f3']]) { await s.play(a!, b!); await flush(); }
    await s.hear('who is winning');
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(JSON.stringify(st)).not.toMatch(/manner|slow_down|encourage|stretch/);
  });
});

describe('naming the opening (PRD 6.7)', () => {
  test('a free game names the opening family once, and not when the coach talks less', async () => {
    const name = () => 'Italian Game: Giuoco Piano';
    const { s, said } = setup(undefined, fakeEngine(), { openingName: name });
    await s.begin({ mode: 'free' });
    await s.play('e2', 'e4'); await flush();
    await s.play('d2', 'd3'); await flush();
    expect(said.filter(x => x.includes('Italian Game')).length).toBe(1);
    expect(said.some(x => x.includes('Giuoco'))).toBe(false);

    const quiet = setup({ ...fresh(), ready: true, greeted: true, talk: 'less' }, fakeEngine(), { openingName: name });
    await quiet.s.begin({ mode: 'free' });
    await quiet.s.play('e2', 'e4'); await flush();
    expect(quiet.said.some(x => x.includes('Italian'))).toBe(false);
  });
});
