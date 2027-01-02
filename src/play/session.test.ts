import { describe, test, expect, vi, beforeEach } from 'vitest';
import { Chess } from 'chess.js';
import { Session, type Result, type Deps } from './session.ts';
import { fresh, today } from '../core/srs.ts';
import { raw, t } from '../content/i18n/index.ts';
import { LESSONS, lesson } from '../core/lessons.ts';
import { linePositions } from '../core/klass.ts';
import { facts } from '../core/facts.ts';
import { explain } from '../core/explain.ts';
import type { Engine } from '../engine/engine.ts';
import type { AppState, Line } from '../core/types.ts';
import { heroTargets, starLevel, starNext } from '../core/fun/stars.ts';
import { kingRound, wayOf } from '../core/fun/king.ts';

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

describe('lesson goal progress', () => {
  test('rook lesson counts the black pawns taken', async () => {
    const { s } = setup();
    await s.begin({ mode: 'learn', id: 'rook' });
    expect(s.goalProgress).toEqual({ kind: 'collect', done: 0, total: 3 });
    await s.play('a1', 'a7');
    expect(s.goalProgress).toEqual({ kind: 'collect', done: 0, total: 3 });
    await s.play('a7', 'd7');
    expect(s.goalProgress).toEqual({ kind: 'collect', done: 1, total: 3 });
  });
  test('pawn lesson: the pawns, then the queen goal, with one more for the promotion', async () => {
    const { s } = setup();
    await s.begin({ mode: 'learn', id: 'pawn' });
    expect(s.goalProgress).toEqual({ kind: 'collect', done: 0, total: 3 });
    await s.play('e2', 'd3');
    expect(s.goalProgress).toEqual({ kind: 'collect', done: 1, total: 3 });
    for (const [a, b] of [['d3', 'd4'], ['d4', 'd5'], ['d5', 'c6']]) await s.play(a!, b!);
    expect(s.goalProgress).toEqual({ kind: 'queen', done: 2, total: 3 });
  });
  test('castling line: the learner\'s own moves of the line', async () => {
    const { s } = setup();
    await s.begin({ mode: 'learn', id: 'castling' });
    expect(s.goalProgress).toEqual({ kind: 'line', done: 0, total: 4 });
    await s.play('e2', 'e4'); await flush();
    expect(s.goalProgress).toEqual({ kind: 'line', done: 1, total: 4 });
  });
  test('a recall start of a line lesson is the recall goal', async () => {
    const { s } = setup();
    await s.begin({ mode: 'learn', id: 'castling', recall: true });
    expect(s.goalProgress).toEqual({ kind: 'recall', done: 0, total: 4 });
  });
  test('best and mate lessons have one step; a free game has no goal', async () => {
    const best = Object.values(LESSONS).find(l => l.goal === 'best')!;
    const mate = Object.values(LESSONS).find(l => l.goal === 'mate')!;
    const { s } = setup();
    await s.begin({ mode: 'learn', id: best.id });
    expect(s.goalProgress).toEqual({ kind: 'best', done: 0, total: 1 });
    await s.begin({ mode: 'learn', id: mate.id });
    expect(s.goalProgress).toEqual({ kind: 'mate', done: 0, total: 1 });
    await s.begin({ mode: 'free' });
    expect(s.goalProgress).toBeNull();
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
    expect(st.log[today()]).toMatchObject({ puzzles: 1 });
    expect(st.log[today()]!.solved ?? 0).toBe(0);
  });
  test('a solved puzzle counts as solved for the day', async () => {
    const st = { ...fresh(), ready: true, greeted: true };
    const { s } = setup(st);
    await s.begin({ mode: 'puzzle', puzzle });
    await s.play('d1', 'd8'); await flush();
    expect(st.log[today()]).toMatchObject({ puzzles: 1, solved: 1 });
  });
});

describe('puzzle rush', () => {
  const fen = '6k1/5ppp/8/8/8/8/5PPP/r2R2K1 b - - 0 1';
  const pool = ['r1', 'r2', 'r3', 'r4', 'r5'].map((id, i) => ({ id, fen, moves: ['a1a2', 'd1d8'], rating: 500 + i * 10, theme: 'mateIn1' }));
  const after = new Chess(fen); after.move('Ra2');
  function rush(st = { ...fresh(), ready: true, greeted: true }) {
    const timers: { f: () => void; ms: number; off: boolean }[] = [];
    const r = setup(st, fakeEngine(), {
      now: () => 1000,
      setTimer: (f, ms) => { const t = { f, ms, off: false }; timers.push(t); return () => { t.off = true; }; }
    });
    const deadline = () => timers.find(t => t.ms === 180_000)!;
    return { ...r, timers, deadline };
  }
  test('a run starts with the first puzzle set up, three lives and three minutes, and no help buttons', async () => {
    const { s, said, deadline } = rush();
    await s.begin({ mode: 'rush', pool }); await flush();
    expect(s.fen).toBe(after.fen());
    expect(s.side).toBe('w');
    expect(s.rushInfo).toEqual({ score: 0, lives: 3, ends: 181_000 });
    expect(deadline()).toBeTruthy();
    expect(s.canHint).toBe(false);
    expect(s.canUndo).toBe(false);
    expect(said[0]).toBe(t('hi', 'coach.rushStart'));
    expect(s.caption).toBe(t('hi', 'coach.rushSide', { side: t('hi', 'coach.white') }));
  });
  test('a solved puzzle scores, counts for the day, gives 2 XP, leaves the puzzle rating alone, and the next one comes', async () => {
    const st = { ...fresh(), ready: true, greeted: true };
    const { s, results } = rush(st);
    await s.begin({ mode: 'rush', pool }); await flush();
    await s.play('d1', 'd8'); await flush();
    expect(s.rushInfo!.score).toBe(1);
    expect(results).toEqual([]);
    expect(st.log[today()]).toMatchObject({ puzzles: 1, solved: 1 });
    expect(st.xp).toBe(2);
    expect(st.puzzles.rating).toBe(800);
    expect(st.puzzles.seen).toContain('r1');
    expect(s.fen).toBe(after.fen());
    expect(s.busy).toBe(false);
  });
  test('a wrong move costs a life, counts as tried, and moves on to the next puzzle', async () => {
    const st = { ...fresh(), ready: true, greeted: true };
    const { s, said } = rush(st);
    await s.begin({ mode: 'rush', pool }); await flush();
    await s.play('h2', 'h3'); await flush();
    expect(s.rushInfo).toMatchObject({ score: 0, lives: 2 });
    expect(said).toContain(t('hi', 'coach.rushWrong'));
    expect(st.log[today()]).toMatchObject({ puzzles: 1 });
    expect(st.log[today()]!.solved ?? 0).toBe(0);
    expect(s.arrow).toBeNull();
    expect(s.busy).toBe(false);
  });
  test('the third wrong move ends the run', async () => {
    const st = { ...fresh(), ready: true, greeted: true };
    const { s, results, deadline } = rush(st);
    await s.begin({ mode: 'rush', pool }); await flush();
    await s.play('d1', 'd8'); await flush();
    for (let i = 0; i < 3; i++) { await s.play('h2', 'h3'); await flush(); }
    expect(results).toEqual([{ kind: 'rush', score: 1, best: 1, prev: 0, newBest: true, why: 'lives', badges: undefined }]);
    expect(st.rush).toEqual({ best: 1, runs: 1 });
    expect(deadline().off).toBe(true);
    expect(s.active).toBe(false);
  });
  test('time up ends the run, says the score, and names a new record', async () => {
    const st = { ...fresh(), ready: true, greeted: true };
    const { s, results, said, deadline } = rush(st);
    await s.begin({ mode: 'rush', pool }); await flush();
    await s.play('d1', 'd8'); await flush();
    await s.play('d1', 'd8'); await flush();
    deadline().f(); await flush();
    expect(results[0]).toMatchObject({ kind: 'rush', score: 2, newBest: true, why: 'time' });
    expect(said.join(' ')).toContain(t('hi', 'coach.rushTime', { n: 2 }));
    expect(said.join(' ')).toContain(t('hi', 'coach.rushBest'));
  });
  test('a run below the record names the record instead', async () => {
    const st = { ...fresh(), ready: true, greeted: true, rush: { best: 9, runs: 4 } };
    const { s, results, said, deadline } = rush(st);
    await s.begin({ mode: 'rush', pool }); await flush();
    deadline().f(); await flush();
    expect(results[0]).toMatchObject({ kind: 'rush', score: 0, best: 9, prev: 9, newBest: false });
    expect(said.join(' ')).toContain(t('hi', 'coach.rushRecord', { best: 9 }));
    expect(st.rush).toEqual({ best: 9, runs: 5 });
  });
  test('ten in one run earns the rush badge on the result', async () => {
    const st = { ...fresh(), ready: true, greeted: true };
    const { s, results, deadline } = rush(st);
    await s.begin({ mode: 'rush', pool }); await flush();
    for (let i = 0; i < 10; i++) { await s.play('d1', 'd8'); await flush(); }
    deadline().f(); await flush();
    expect(results[0]).toMatchObject({ kind: 'rush', score: 10, badges: ['rush10'] });
  });
  test('leaving mid-run stops the clock and gives no result', async () => {
    const st = { ...fresh(), ready: true, greeted: true };
    const { s, results, deadline } = rush(st);
    await s.begin({ mode: 'rush', pool }); await flush();
    s.stop();
    expect(deadline().off).toBe(true);
    deadline().f(); await flush();
    expect(results).toEqual([]);
    expect(st.rush.runs).toBe(0);
  });
  test('the take-back button does nothing in a run', async () => {
    const { s } = rush();
    await s.begin({ mode: 'rush', pool }); await flush();
    s.takeBack();
    expect(s.rushInfo).toMatchObject({ score: 0, lives: 3 });
    expect(s.fen).toBe(after.fen());
  });
});

describe('moves played today', () => {
  test('the learner\'s moves in a coach game count as played; lesson moves do not', async () => {
    const st = { ...fresh(), ready: true, greeted: true };
    const { s } = setup(st);
    await s.begin({ mode: 'learn', id: 'rook' });
    await s.play('a1', 'a7');
    expect(st.log[today()]?.played ?? 0).toBe(0);
    await s.begin({ mode: 'free', side: 'w' });
    await s.play('e2', 'e4'); await flush();
    await s.play('d2', 'd4'); await flush();
    expect(st.log[today()]!.played).toBe(2);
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
  test('the safety message from a class step does not carry the class on', async () => {
    const { s, results } = setup({ ...fresh(), ready: true, greeted: true, lang: 'en' });
    await s.begin({ mode: 'free', cls: 'game' });
    await s.hear('my dad hits me');
    expect(results[0]).toMatchObject({ kind: 'safety' });
    expect(results[0]!.cls).toBeUndefined();
  });
  test('the safety message from an envelope game does not count the gift as done', async () => {
    const { s, results } = setup({ ...fresh(), ready: true, greeted: true, lang: 'en' });
    await s.begin({ mode: 'free', gift: 'pawns' });
    await s.hear('my dad hits me');
    expect(results[0]).toMatchObject({ kind: 'safety' });
    expect(results[0]!.gift).toBeUndefined();
  });
  test('a first lesson starts with its task, not a hello', async () => {
    const st = { ...fresh(), ready: true, greeted: false };
    const { s, said } = setup(st);
    await s.begin({ mode: 'learn', id: 'rook' });
    expect(LESSONS.rook!.text.hi.steps[0]!.startsWith(said[0]!)).toBe(true);
    expect(said.join(' ')).not.toMatch(/कंप्यूटर/);
    expect(st.greeted).toBe(false);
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

describe('rating, help and rewards', () => {
  // From the start: 1.e4 f6 2.d4 g5 3.Qh5# (the coach, Black, blunders into mate).
  const afterE4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b';
  const fool = () => fakeEngine({
    [afterE4]: [{ cp: 0, pv: ['f7f6'] }],
    'rnbqkbnr/ppppp1pp/5p2/8/3PP3/8/PPP2PPP/RNBQKBNR b': [{ cp: 0, pv: ['g7g5'] }]
  });
  const mate = [['e2', 'e4'], ['d2', 'd4'], ['d1', 'h5']];
  const state = (more: Partial<AppState> = {}): AppState => ({ ...fresh(), ready: true, greeted: true, adapt: false, ...more });
  const win = async (s: Session, moves = mate) => { for (const [a, b] of moves) await s.play(a!, b!); await flush(); };
  // After 1.e4 e5 2.Nf3 Nc6, Nxe5 loses the knight.
  const fork = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3';
  const forkEngine = () => fakeEngine({
    [fork.split(' ')[0]!]: [{ cp: 40, pv: ['f1b5'] }],
    'r1bqkbnr/pppp1ppp/2n5/4N3/4P3': [{ cp: 250, pv: ['c6e5'] }]
  });
  const mateIn1 = '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1';

  test('a rated win against Medium adds rating, a win count and XP', async () => {
    const st = state({ level: 1, rating: { value: 900, games: 0, history: [] } });
    const { s, results } = setup(st, fool());
    await s.begin({ mode: 'free' });
    await win(s);
    expect(results[0]).toMatchObject({ kind: 'game', won: true, rating: { value: 920, delta: 20, helped: false } });
    expect(results[0]).toMatchObject({ badges: expect.arrayContaining(['firstWin', 'beatMedium']) });
    expect(st.wins).toEqual([0, 1, 0, 0]);
    expect(st.xp).toBe(30);
    expect(st.game).toBeNull();
  });

  test('the game is rated against the weakest coach used, also after leaving it', async () => {
    const st = state({ level: 0, lang: 'en' });
    const { s, results } = setup(st, fool());
    await s.begin({ mode: 'free' });
    await win(s, mate.slice(0, 2));
    expect(st.game!.minLevel).toBe(0);
    for (let i = 0; i < 3; i++) await s.hear('harder');
    expect(st.level).toBe(3);
    s.stop();
    await s.begin({ mode: 'free', resume: st.game! });
    await win(s, mate.slice(2));
    expect(results[0]).toMatchObject({ kind: 'game', won: true, rating: { delta: 30 } }); // 400 against 600, not 1600
    expect(st.wins).toEqual([1, 0, 0, 0]);
  });

  // From the start: 1.f3 e5 2.g4 Qh4# (the child, White, is mated).
  const lose = () => fakeEngine({
    'rnbqkbnr/pppppppp/8/8/8/5P2/PPPPP1PP/RNBQKBNR b': [{ cp: 0, pv: ['e7e5'] }],
    'rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b': [{ cp: 0, pv: ['d8h4'] }]
  });
  const loseMoves = [['f2', 'f3'], ['g2', 'g4']];
  // 1.Nf3 Nf6 2.Ng1 Ng8 3.Nf3 Nf6 4.Ng1 Ng8: the start position for the third time, a draw.
  const repeat = () => fakeEngine({
    'rnbqkbnr/pppppppp/8/8/8/5N2/PPPPPPPP/RNBQKB1R b': [{ cp: 0, pv: ['g8f6'] }],
    'rnbqkb1r/pppppppp/5n2/8/8/8/PPPPPPPP/RNBQKBNR b': [{ cp: 0, pv: ['f6g8'] }]
  });
  const repeatMoves = [['g1', 'f3'], ['f3', 'g1'], ['g1', 'f3'], ['f3', 'g1']];
  const medium = () => state({ level: 1, lang: 'en', rating: { value: 900, games: 0, history: [] } });

  test('an automatic ease is not saved: the saved game is the same as without it (PRD 8.8)', async () => {
    const eased = medium(), plain = medium();
    const a = setup(eased, fool()), b = setup(plain, fool());
    await a.s.begin({ mode: 'free' }); await b.s.begin({ mode: 'free' });
    await a.s.hear("I can't do it");
    await win(a.s, mate.slice(0, 2)); await win(b.s, mate.slice(0, 2));
    expect(eased.game).toEqual(plain.game);
    expect(eased.game!.minLevel).toBe(1);
    expect(Object.values(eased.game!).some(v => typeof v === 'number' && v < eased.level && v !== eased.game!.helps)).toBe(false);
    expect(eased.game).not.toHaveProperty('minStrength');
  });

  test('a rated loss after an automatic ease counts against the level the child chose', async () => {
    const st = medium();
    const { s, results } = setup(st, lose());
    await s.begin({ mode: 'free' });
    await s.hear("I can't do it");
    await win(s, loseMoves);
    expect(results[0]).toMatchObject({ kind: 'game', won: false, rating: { value: 880, delta: -20 } }); // against 900, not 600 (−34)
  });

  test('a rated draw and a rated win after an automatic ease count against the eased coach', async () => {
    const d = medium();
    const draw = setup(d, repeat());
    await draw.s.begin({ mode: 'free' });
    await draw.s.hear("I can't do it");
    await win(draw.s, repeatMoves);
    expect(draw.results[0]).toMatchObject({ kind: 'game', won: null, rating: { delta: -14 } }); // against 600, not 900 (0)

    const w = medium();
    const won = setup(w, fool());
    await won.s.begin({ mode: 'free' });
    await won.s.hear("I can't do it");
    await win(won.s);
    expect(won.results[0]).toMatchObject({ kind: 'game', won: true, rating: { delta: 6 } }); // against 600, not 900 (+20)
    expect(w.wins).toEqual([1, 0, 0, 0]);
  });

  test('saying "harder" just before the win still rates against the easier level the child chose', async () => {
    const st = state({ level: 0, lang: 'en' });
    const { s, results } = setup(st, fool());
    await s.begin({ mode: 'free' });
    await win(s, mate.slice(0, 2));
    await s.hear('harder');
    expect(st.level).toBe(1);
    await win(s, mate.slice(2));
    expect(results[0]).toMatchObject({ kind: 'game', won: true, rating: { delta: 30 } }); // 400 against 600, not 900
    expect(st.wins).toEqual([1, 0, 0, 0]);
  });

  test('an old saved game with minStrength loads safely and drops it on the next save', async () => {
    const st = state({ level: 1 });
    const { s } = setup(st, fool());
    await s.begin({ mode: 'free', resume: { pgn: '', side: 'w', rated: true, helps: 0, minStrength: 0 } as never });
    await s.play('e2', 'e4'); await flush();
    expect(st.game).not.toHaveProperty('minStrength');
    expect(st.game!.minLevel).toBe(1);
  });

  test('the coach\'s stop counts half a help', async () => {
    const st = state();
    const { s } = setup(st, forkEngine());
    await s.begin({ mode: 'free', fen: fork, side: 'w' });
    await s.play('f3', 'e5');
    expect(st.game!.helps).toBe(0.5); // kept even if the child leaves now
    await s.play('f1', 'b5'); await flush();
    expect(st.game!.helps).toBe(0.5);
  });

  test('a hint and a take-back count one each and survive leaving the game', async () => {
    const st = state();
    const { s, results } = setup(st, fool());
    await s.begin({ mode: 'free' });
    await s.hint();
    expect(st.game!.helps).toBe(1);
    await s.play('e2', 'e4'); await flush();
    s.takeBack(); await flush();
    expect(st.game!.helps).toBe(2);
    s.stop();
    await s.begin({ mode: 'free', resume: st.game! });
    await win(s);
    expect(results[0]).toMatchObject({ kind: 'game', won: true, rating: { helped: true } });
  });

  test('play on from a position is not rated', async () => {
    const st = state();
    const { s, results } = setup(st, fakeEngine({ '6k1/5ppp': [{ mate: 1, pv: ['d1d8'] }] }));
    await s.begin({ mode: 'free', fen: mateIn1, side: 'w' });
    await win(s, [['d1', 'd8']]);
    expect(results[0]).toMatchObject({ kind: 'game', won: true });
    expect((results[0] as { rating?: unknown }).rating).toBeUndefined();
    expect(st.rating.games).toBe(0);
    expect(st.wins).toEqual([0, 0, 0, 0]);
    expect(st.xp).toBe(30);
  });

  test('an old saved game without a rated flag resumes unrated', async () => {
    const st = state({ noHelp: true });
    const { s, results } = setup(st, fakeEngine({
      'r1bqkbnr/pppp1ppp/2n5/4p2Q': [{ cp: 0, pv: ['g8f6'] }],
      'rnbqkbnr/pppp1ppp/8/4p3/2B1P3': [{ cp: 0, pv: ['b8c6'] }]
    }));
    await s.begin({ mode: 'free', resume: { pgn: '1. e4 e5', side: 'w' } });
    expect(s.canHint).toBe(true);
    await win(s, [['f1', 'c4'], ['d1', 'h5'], ['h5', 'f7']]);
    expect(results[0]).toMatchObject({ kind: 'game', won: true });
    expect((results[0] as { rating?: unknown }).rating).toBeUndefined();
    expect(st.rating.games).toBe(0);
  });

  test('no-help game: a blunder is not taken back, hint is refused, full gains', async () => {
    const st = state({ noHelp: true, adapt: true, lang: 'en' });
    const timer = vi.fn(() => () => {});
    const { s, said, results } = setup(st, fakeEngine({
      [afterE4]: [{ cp: 0, pv: ['f7f6'] }],
      'rnbqkbnr/ppppp1pp/5p2/8/4P3/8/PPPP1PPP/RNBQKBNR w': [{ cp: 300, pv: ['d2d4'] }],
      'rnbqkbnr/ppppp1pp/5p2/8/4P3/P7/1PPP1PPP/RNBQKBNR b': [{ cp: 0, pv: ['g7g5'] }]
    }), { setTimer: timer });
    await s.begin({ mode: 'free' });
    await s.play('e2', 'e4'); await s.play('a2', 'a3'); await flush();
    expect(st.game!.pgn).toContain('2. a3 g5');
    expect(st.slips.length).toBe(1);
    expect(timer).not.toHaveBeenCalled();
    expect(s.canHint).toBe(false);
    expect(s.canUndo).toBe(false);
    const fen = s.fen, off = 'No hints or take-backs in a game without help.';
    await s.hint();
    expect(said.at(-1)).toBe(off);
    expect(s.arrow).toBeNull();
    s.takeBack(); await flush();
    expect(said.at(-1)).toBe(off);
    for (const q of ['why is this move wrong', 'what should I do', 'what if I play d4', 'what is he threatening', 'who is winning', 'hint', 'take back']) {
      said.length = 0;
      await s.hear(q);
      expect(said, q).toEqual([off]);
    }
    expect(s.fen).toBe(fen);
    expect(st.game).toMatchObject({ rated: true, noHelp: true, helps: 0 });
    await win(s, [['d1', 'h5']]);
    expect(results[0]).toMatchObject({ kind: 'game', won: true, rating: { helped: false }, slips: [{ played: ['a2', 'a3'] }] });
  });

  test('a finished game cannot be taken back and counted again', async () => {
    const st = state();
    let release = () => {};
    const { s, results } = setup(st, fool(), { wait: ms => ms === 1800 ? new Promise<void>(r => { release = r; }) : Promise.resolve() });
    await s.begin({ mode: 'free' });
    await s.play('e2', 'e4'); await s.play('d2', 'd4');
    const last = s.play('d1', 'h5'); await flush();
    s.takeBack();
    release(); await last;
    expect(results.length).toBe(1);
    expect(st.game).toBeNull();
    expect(st.rating.games).toBe(1);
  });

  test('a lesson\'s first three stars give 30 XP and the firstLesson badge', async () => {
    const st = state();
    const { s, results } = setup(st);
    const rook = async () => { await s.begin({ mode: 'learn', id: 'rook' }); await win(s, [['a1', 'a7'], ['a7', 'd7'], ['d7', 'd3'], ['d3', 'h3'], ['h3', 'h7']]); };
    await rook();
    expect(st.xp).toBe(30);
    expect(results[0]).toMatchObject({ badges: expect.arrayContaining(['firstLesson']) });
    expect(st.badges.firstLesson).toBeDefined();
    await rook(); // the same stars again give nothing new
    expect(st.xp).toBe(30);
    expect((results[1] as { badges?: string[] }).badges).toBeUndefined();
  });

  test('a solved puzzle and a first-try fix give XP', async () => {
    const st = state({ slips: [{ fen: mateIn1, played: ['h2', 'h3'], best: ['d1', 'd8'], box: 0, due: 0 }] });
    const { s } = setup(st, fakeEngine({ '6k1/5ppp': [{ mate: 1, pv: ['d1d8'] }] }));
    await s.begin({ mode: 'fix', fen: mateIn1 });
    await win(s, [['d1', 'd8']]);
    expect(st.xp).toBe(5);
    await s.begin({ mode: 'puzzle', puzzle: { id: 'p1', fen: '6k1/5ppp/8/8/8/8/5PPP/r2R2K1 b - - 0 1', moves: ['a1a2', 'd1d8'], rating: 900, theme: 'mateIn1' } });
    await win(s, [['d1', 'd8']]);
    expect(st.xp).toBe(10);
  });
});

describe('friend games on one phone', () => {
  const play = async (s: Session, moves: string) => {
    for (const u of moves.split(' ')) { await s.play(u.slice(0, 2), u.slice(2)); await flush(); }
  };

  test('friend mode: both sides move, the engine is never called, mate is announced', async () => {
    const { s, said, results, state, engine } = setup({ ...fresh(), ready: true });
    await s.begin({ mode: 'friend' });
    await play(s, 'f2f3 e7e5 g2g4 d8h4');
    expect(engine.calls.length).toBe(0);
    expect(results[0]).toEqual({ kind: 'friend', winner: 'b', fen: expect.any(String), gameId: expect.any(String) });
    expect(said).toEqual(['शह और मात! काले मोहरे जीत गए।']);
    expect(state.log).toEqual({});
    expect(state.game).toBeNull();
    expect(state.greeted).toBe(false);
    expect([state.xp, state.rating.games]).toEqual([0, 0]);
  });

  test('friend stalemate has no winner', async () => {
    const { s, said, results } = setup();
    await s.begin({ mode: 'friend', fen: '7k/8/5K2/8/8/8/8/6Q1 w - - 0 1' });
    await play(s, 'g1g6');
    expect(results[0]).toEqual({ kind: 'friend', winner: null, fen: expect.any(String), gameId: expect.any(String) });
    expect(said.at(-1)).toMatch(/स्टेलमेट/);
  });

  test('a friend draw does not tell them to say new game, which starts a coach game', async () => {
    const { s, said, results } = setup();
    await s.begin({ mode: 'friend', fen: '7k/8/8/8/8/8/1q6/K7 w - - 0 1' });
    await play(s, 'a1b2');
    expect(results[0]).toMatchObject({ kind: 'friend', winner: null });
    expect(said).toEqual(['बराबरी! दोनों ने अच्छा खेला।']);
  });

  test('friend mode with flip turns the board for the side to move', async () => {
    const { s } = setup();
    await s.begin({ mode: 'friend', flip: true });
    await play(s, 'e2e4');
    expect([s.side, s.view]).toEqual(['b', 'b']);
    await s.begin({ mode: 'friend' });
    await play(s, 'e2e4');
    expect([s.side, s.view]).toEqual(['b', 'w']);
    await s.begin({ mode: 'free' });
    expect(s.view).toBe(s.side);
  });

  test('in friend and no-help games the default line does not invite questions that are refused', async () => {
    const invite = 'I can help with this position. Ask why was it wrong, what is the plan, or what if I play a move.';
    const variant = 'In this game I do not help with moves. You can ask what a chess word means, or the name of the opening.';
    for (const [o, noHelp] of [[{ mode: 'friend' }, false], [{ mode: 'free' }, true], [{ mode: 'free' }, false]] as const) {
      const { s, said } = setup({ ...fresh(), ready: true, greeted: true, lang: 'en', noHelp });
      await s.begin(o);
      said.length = 0;
      await s.hear('blue bananas');
      expect(said, `${o.mode} noHelp=${noHelp}`).toEqual([o.mode === 'free' && !noHelp ? invite : variant]);
    }
  });

  test('friend take-back undoes one move, and help is refused', async () => {
    const { s, said, engine } = setup({ ...fresh(), ready: true, greeted: true, lang: 'en' });
    await s.begin({ mode: 'friend' });
    await play(s, 'e2e4 e7e5');
    expect([s.canHint, s.canUndo]).toEqual([false, true]);
    s.takeBack();
    expect(s.side).toBe('b');
    expect(s.fen.split(' ')[1]).toBe('b');
    const off = 'No hints or take-backs in a game without help.';
    await s.hint();
    expect(said.at(-1)).toBe(off);
    for (const q of ['why is this move wrong', 'what should I do', 'what if I play d4', 'what is he threatening', 'who is winning', 'hint']) {
      said.length = 0;
      await s.hear(q);
      expect(said, q).toEqual([off]);
    }
    said.length = 0;
    await s.hear('take back');
    expect(said).toEqual([]);
    expect(s.side).toBe('w');
    expect(engine.calls.length).toBe(0);
  });

  test('sound marker: every move bumps it and says what kind it was', async () => {
    const { s, said } = setup({ ...fresh(), ready: true, greeted: true, lang: 'en' });
    await s.begin({ mode: 'friend' });
    const n = s.sound.n, seen: [number, string][] = [];
    for (const u of ['e2e4', 'd7d5', 'e4d5', 'd8d5', 'b1c3', 'd5e5']) { await play(s, u); seen.push([s.sound.n - n, s.sound.kind]); }
    expect(seen).toEqual([[1, 'move'], [2, 'move'], [3, 'capture'], [4, 'capture'], [5, 'move'], [6, 'check']]);
    expect(said).toEqual(['Check!']);
  });

  test('the coach\'s reply bumps the sound marker too', async () => {
    const { s } = setup();
    await s.begin({ mode: 'free' });
    const n = s.sound.n;
    await play(s, 'e2e4');
    expect(s.sound.n).toBe(n + 2);
  });
});

describe('friend result and Undo', () => {
  const play = async (s: Session, moves: string) => {
    for (const u of moves.split(' ')) { await s.play(u.slice(0, 2), u.slice(2, 4)); await flush(); }
  };

  test('the friend result carries whether the board turns', async () => {
    for (const flip of [true, false]) {
      const { s, results } = setup();
      await s.begin({ mode: 'friend', flip });
      await play(s, 'f2f3 e7e5 g2g4 d8h4');
      expect(results[0]).toMatchObject({ kind: 'friend', flip });
    }
  });

  test('with only the coach’s move made there is no Undo, and "back" does not claim one', async () => {
    const { s, said } = setup({ ...fresh(), ready: true, greeted: true, lang: 'en' });
    await s.begin({ mode: 'free', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', side: 'b' });
    await flush();
    expect(s.fen.split(' ')[1]).toBe('b');
    expect(s.canUndo).toBe(false);
    said.length = 0;
    await s.hear('take back');
    expect(said).toEqual([]);
    const move = new Chess(s.fen).moves({ verbose: true })[0]!;
    await s.play(move.from, move.to); await flush();
    expect(s.canUndo).toBe(true);
    said.length = 0;
    await s.hear('take back');
    expect(said).toHaveLength(1);
    expect(s.canUndo).toBe(false);
  });
});

describe('kept games and first attempts', () => {
  const state = (more: Partial<AppState> = {}): AppState => ({ ...fresh(), ready: true, greeted: true, adapt: false, ...more });
  const play = async (s: Session, moves: string) => {
    for (const u of moves.split(' ')) { await s.play(u.slice(0, 2), u.slice(2)); await flush(); }
  };
  // After 1.e4 e5 2.Nf3 Nc6, Nxe5 loses the knight.
  const fork = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3';
  const forkEngine = () => fakeEngine({
    [fork.split(' ')[0]!]: [{ cp: 40, pv: ['f1b5'] }],
    'r1bqkbnr/pppp1ppp/2n5/4N3/4P3': [{ cp: 250, pv: ['c6e5'] }]
  });
  const first = { ply: 0, uci: 'f3e5', san: 'Nxe5' };
  // 1.e4 f6 2.d4 g5 3.Qh5# (the coach, Black, blunders into mate).
  const fool = () => fakeEngine({
    'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b': [{ cp: 0, pv: ['f7f6'] }],
    'rnbqkbnr/ppppp1pp/5p2/8/3PP3/8/PPP2PPP/RNBQKBNR b': [{ cp: 0, pv: ['g7g5'] }]
  });
  const mate = 'e2e4 d2d4 d1h5';
  const mateIn1 = '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1';

  test('a coach take-back records the first attempt once, saved at once', async () => {
    const st = state();
    const { s } = setup(st, forkEngine());
    await s.begin({ mode: 'free', fen: fork, side: 'w' });
    await s.play('f3', 'e5');
    expect(st.game!.attempts).toEqual([first]); // kept even if the child leaves now
    await s.play('f3', 'e5');
    expect(st.game!.attempts).toEqual([first]);
    await s.play('f1', 'b5'); await flush();
    expect(st.game!.attempts).toEqual([first]);
    expect(st.game!.start).toBe(fork);
  });

  test('the attempt counts half-moves already played', async () => {
    const st = state();
    const { s } = setup(st, forkEngine());
    await s.begin({ mode: 'free', resume: { pgn: '1. e4 e5 2. Nf3 Nc6', side: 'w' } });
    await s.play('f3', 'e5');
    expect(st.game!.attempts).toEqual([{ ...first, ply: 4 }]);
  });

  test('an encourage, which skips to the second prompt, does not hide the first attempt', async () => {
    const st = state({ adapt: true });
    const { s } = setup(st, forkEngine());
    await s.begin({ mode: 'free', fen: fork, side: 'w' });
    const inner = s as unknown as { manner: { lastChange: number | null }; levelShift: number };
    inner.manner.lastChange = 0; inner.levelShift = -1;
    await s.play('f3', 'e5');
    expect(st.game!.attempts).toEqual([first]);
  });

  test('a take-back keeps one attempt per position and drops those on a line that was undone', async () => {
    const st = state();
    const { s } = setup(st, forkEngine());
    await s.begin({ mode: 'free', fen: fork, side: 'w' });
    await play(s, 'f3e5 f1b5');
    s.takeBack(); await flush(); // back to the position of the attempt
    await s.play('f3', 'e5');
    expect(st.game!.attempts).toEqual([first]);

    const later = state();
    const b = setup(later, fakeEngine({
      'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2': [{ cp: 0, pv: ['g8f6'] }]
    }));
    await b.s.begin({ mode: 'free', resume: { pgn: '1. e4 e5 2. Nf3 Nc6', side: 'w', attempts: [{ ply: 2, uci: 'd1h5', san: 'Qh5' }, { ply: 6, uci: 'f3e5', san: 'Nxe5' }] } });
    await play(b.s, 'f1c4');
    b.s.takeBack(); await flush(); // four half-moves left
    expect(later.game!.attempts).toEqual([{ ply: 2, uci: 'd1h5', san: 'Qh5' }]);
  });

  test('Undo with no move of the child\'s own keeps the first attempt (White, also resumed)', async () => {
    const st = state();
    const { s } = setup(st, forkEngine());
    await s.begin({ mode: 'free', fen: fork, side: 'w' });
    const resume = st.game!;
    for (const o of [{ mode: 'free', fen: fork, side: 'w' }, { mode: 'free', resume }] as const) {
      await s.begin(o);
      await s.play('f3', 'e5');
      s.takeBack(); await flush();
      expect(s.fen).toBe(fork);
      expect(st.game!.attempts).toEqual([first]);
      await s.play('f1', 'b5'); await flush();
    }
  });

  test('Undo before Black has moved keeps the coach\'s opening and the first attempt', async () => {
    const st = state();
    const { s } = setup(st, fakeEngine({
      [fork.split(' ')[0]!]: [{ cp: 40, pv: ['f1b5'] }],
      'r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b': [{ cp: 0, pv: ['a7a6'] }],
      'r1bqkbnr/pppp1ppp/8/1B2p3/3nP3/5N2/PPPP1PPP/RNBQK2R w': [{ cp: 300, pv: ['f3d4'] }]
    }));
    await s.begin({ mode: 'free', fen: fork, side: 'b' });
    const opened = s.fen;
    await s.play('c6', 'd4');
    s.takeBack(); await flush();
    expect(s.fen).toBe(opened);
    expect(st.game!.attempts).toEqual([{ ply: 1, uci: 'c6d4', san: 'Nd4' }]);
  });

  test('a lost game and a drawn game are kept with their result', async () => {
    const lost = state();
    const a = setup(lost, fakeEngine({
      'rnbqkbnr/pppppppp/8/8/8/5P2/PPPPP1PP/RNBQKBNR b': [{ cp: 0, pv: ['e7e5'] }],
      'rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b': [{ cp: 0, pv: ['d8h4'] }]
    }));
    await a.s.begin({ mode: 'free' });
    await play(a.s, 'f2f3 g2g4');
    expect(lost.games[0]).toMatchObject({ side: 'w', result: 'b' });

    const drawn = state();
    const b = setup(drawn, fakeEngine({
      'rnbqkbnr/pppppppp/8/8/8/5N2/PPPPPPPP/RNBQKB1R b': [{ cp: 0, pv: ['g8f6'] }],
      'rnbqkb1r/pppppppp/5n2/8/8/8/PPPPPPPP/RNBQKBNR b': [{ cp: 0, pv: ['f6g8'] }]
    }));
    await b.s.begin({ mode: 'free' });
    await play(b.s, 'g1f3 f3g1 g1f3 f3g1');
    expect(drawn.games[0]).toMatchObject({ side: 'w', result: 'draw' });
  });

  test('attempts survive save and resume', async () => {
    const st = state();
    const a = setup(st, fool());
    await a.s.begin({ mode: 'free' });
    await play(a.s, 'e2e4');
    const old = [{ ply: 0, uci: 'a2a4', san: 'a4' }];
    const resume = { ...st.game!, attempts: old };
    a.s.stop();
    await a.s.begin({ mode: 'free', resume });
    await play(a.s, 'd2d4 d1h5');
    expect(st.games[0]!.attempts).toEqual(old);
  });

  test('a finished free game is kept with side, opp, result and gameId', async () => {
    const st = state({ level: 1 });
    const { s, results } = setup(st, fool());
    await s.begin({ mode: 'free' });
    await play(s, mate);
    const g = st.games[0]!;
    expect(st.games).toHaveLength(1);
    expect(g).toEqual({ id: expect.any(String), date: today(), at: expect.any(Number), pgn: expect.stringContaining('Qh5#'), side: 'w', opp: 1, result: 'w', attempts: [] });
    expect(results[0]).toMatchObject({ kind: 'game', gameId: g.id });
  });

  test('opp is the weakest level the child chose, also in an unrated game', async () => {
    const st = state({ level: 2 });
    const { s } = setup(st, fakeEngine({ '6k1/5ppp': [{ mate: 1, pv: ['d1d8'] }] }));
    await s.begin({ mode: 'free', fen: mateIn1, side: 'w' });
    await s.hear('easier');
    await play(s, 'd1d8');
    expect(st.games[0]!.opp).toBe(1);
  });

  test('a game from a position keeps the start FEN, also after resume', async () => {
    const st = state();
    const { s } = setup(st, fool());
    await s.begin({ mode: 'free', fen: mateIn1, side: 'w' });
    const resume = st.game!;
    s.stop();
    await s.begin({ mode: 'free', resume });
    await play(s, 'd1d8');
    expect(st.games[0]).toMatchObject({ start: mateIn1, result: 'w' });
  });

  test('a friend game is kept with side null and opp friend, and cannot be taken back once over', async () => {
    const st = state();
    let release = () => {}, saved = 0;
    const { s, results } = setup(st, fakeEngine(), { save: () => { saved = st.games.length; }, wait: () => new Promise<void>(r => { release = r; }) });
    await s.begin({ mode: 'friend' });
    await play(s, 'f2f3 e7e5 g2g4');
    const last = s.play('d8', 'h4'); await flush();
    expect(saved).toBe(1); // saved before the announcement ends
    s.takeBack();
    release(); await last;
    expect(st.games).toHaveLength(1);
    expect(st.games[0]).toMatchObject({ side: null, opp: 'friend', result: 'b', attempts: [] });
    expect(results[0]).toMatchObject({ kind: 'friend', gameId: st.games[0]!.id });
  });

  test('an abandoned game is not kept, and lessons and puzzles keep nothing', async () => {
    const st = state();
    const { s } = setup(st);
    await s.begin({ mode: 'free' });
    await play(s, 'e2e4 d2d4');
    await s.begin({ mode: 'friend' });
    await play(s, 'e2e4');
    await s.begin({ mode: 'learn', id: 'rook' });
    await play(s, 'a1a7 a7d7 d7d3 d3h3 h3h7');
    await s.begin({ mode: 'puzzle', puzzle: { id: 'p1', fen: '6k1/5ppp/8/8/8/8/5PPP/r2R2K1 b - - 0 1', moves: ['a1a2', 'd1d8'], rating: 900, theme: 'mateIn1' } });
    await play(s, 'd1d8');
    expect(st.games).toEqual([]);
  });

  test('no manner value in the record', async () => {
    const st = state({ adapt: true, level: 2 });
    const { s } = setup(st, fool());
    await s.begin({ mode: 'free' });
    await s.hear("I can't do it");
    await play(s, mate);
    expect(Object.keys(st.games[0]!).sort()).toEqual(['at', 'attempts', 'date', 'id', 'opp', 'pgn', 'result', 'side']);
    expect(st.games[0]!.opp).toBe(2);
  });
});

describe('try it yourself, from a review', () => {
  const fen = 'rnbqkbnr/pppp1ppp/8/4p3/8/5P2/PPPPP1PP/RNBQKBNR w KQkq e6 0 2';
  const slip = (f: string) => ({ fen: f, played: ['g2', 'g4'] as [string, string], best: ['e2', 'e3'] as [string, string], box: 0, due: 0 });

  test('fix with reviewId does one position and returns reviewId', async () => {
    const st = { ...fresh(), ready: true, greeted: true };
    // A second mistake is due: a normal "My mistakes" run would go on to it.
    st.slips.push(slip(fen), slip(new Chess().fen()));
    const { s, results } = setup(st);
    await s.begin({ mode: 'fix', fen, reviewId: 'g1' });
    await s.play('a2', 'a3');
    await flush();
    expect(results).toEqual([{ kind: 'fix', fixed: 1, reviewId: 'g1' }]);
    expect(s.active).toBe(false);
    expect(st.slips[0]!.box).toBe(1);
    expect(st.slips[1]!.box).toBe(0);
  });

  test('a position that is not a saved mistake, as in a friend game, adds nothing', async () => {
    const st = { ...fresh(), ready: true, greeted: true };
    const { s, results } = setup(st);
    await s.begin({ mode: 'fix', fen, reviewId: 'g1' });
    await s.play('a2', 'a3');
    await flush();
    expect(results[0]).toMatchObject({ kind: 'fix', reviewId: 'g1' });
    expect(st.slips).toEqual([]);
    expect(st.xp).toBe(0);
    // Nor to the child's strength or day log: a friend game's moves may be the other player's.
    expect([st.skill, st.log]).toEqual([{}, {}]);
  });
});

describe('a try from a review: graded only when the mistake is due', () => {
  const fen = 'rnbqkbnr/pppp1ppp/8/4p3/8/5P2/PPPPP1PP/RNBQKBNR w KQkq e6 0 2';
  // e3 is fine; a3 loses a lot.
  const engine = () => fakeEngine({
    [fen.split(' ')[0]!]: [{ cp: 0, pv: ['d2d4'] }],
    'rnbqkbnr/pppp1ppp/8/4p3/8/P4P2/1PPPP1PP/RNBQKBNR': [{ cp: 600, pv: ['d8h4'] }]
  });
  const state = (box: number, due: number): AppState =>
    ({ ...fresh(), ready: true, greeted: true, slips: [{ fen, played: ['g2', 'g4'], best: ['d2', 'd4'], box, due }] });
  const progress = (st: AppState) => structuredClone({ slips: st.slips, xp: st.xp, skill: st.skill, log: st.log });
  const tryIt = async (st: AppState, ...moves: [string, string][]) => {
    const x = setup(st, engine());
    await x.s.begin({ mode: 'fix', fen, reviewId: 'g1' });
    for (const [a, b] of moves) { await x.s.play(a, b); await flush(); }
    return x;
  };
  const say = (key: string) => t('hi', 'coach.try.' + key);

  test.each([['right', ['e2', 'e3']], ['wrong', ['a2', 'a3']]] as [string, [string, string]][])(
    'a %s try on a mistake that is not due changes nothing', async (_, m) => {
      const st = state(2, today() + 3), before = progress(st);
      await tryIt(st, m);
      expect(progress(st)).toEqual(before);
    });

  test('a due mistake is graded once, however often it is tried', async () => {
    const st = state(0, today());
    const first = await tryIt(st, ['e2', 'e3']);
    expect([st.slips[0]!.box, st.xp > 0]).toEqual([1, true]);
    expect(first.said).toEqual([say('start'), say('fixed')]);
    const before = progress(st);
    const again = await tryIt(st, ['e2', 'e3']);
    expect(progress(st)).toEqual(before);
    // No progress is claimed where there was none.
    expect(again.said).toEqual([say('start'), say('right')]);
  });

  test('a move let through after three slips is not called right', async () => {
    const x = await tryIt(state(2, today() + 3), ['a2', 'a3'], ['a2', 'a3'], ['a2', 'a3'], ['a2', 'a3']);
    expect(x.said.at(-1)).toBe(say('over'));
    expect(x.results).toHaveLength(1);
  });
});

describe('the words under the board (PRD 6.3)', () => {
  test('a new game starts with nothing left over from the last screen', async () => {
    const { s, said } = setup();
    await s.begin({ mode: 'learn', id: 'rook' });
    expect(s.caption).not.toBe('');
    const n = said.length;
    await s.begin({ mode: 'friend' });
    expect(['', ...said.slice(n)]).toContain(s.caption);
  });

  test('a move clears the words about the position before it', async () => {
    const { s, said } = setup();
    await s.begin({ mode: 'friend' });
    await s.say('पुरानी बात।');
    const n = said.length;
    await s.play('e2', 'e4');
    expect(['', ...said.slice(n)]).toContain(s.caption);
  });

  test("the player's own question never shows as the coach's words", async () => {
    const { s } = setup({ ...fresh(), ready: true, greeted: true, lang: 'en' });
    await s.begin({ mode: 'free' });
    const asked = s.hear('what is the threat');
    expect(s.caption).not.toBe('what is the threat');
    await asked;
    expect(s.caption).not.toBe('what is the threat');
  });
});

describe('class sets (spec 2026-12-27)', () => {
  const fen = '6k1/5ppp/8/8/8/8/5PPP/r2R2K1 b - - 0 1';
  const after = '6k1/5ppp/8/8/8/8/r4PPP/3R2K1 w';
  const pz = (id: string) => ({ id, fen, moves: ['a1a2', 'd1d8'], rating: 900, theme: 'backRankMate' });
  const ready = () => ({ ...fresh(), ready: true, greeted: true });
  test('set practice runs every puzzle, then one result', async () => {
    const st = ready();
    const { s, results } = setup(st);
    await s.begin({ mode: 'set', set: { step: 'practice', list: [pz('a'), pz('b')] }, cls: 'practice' });
    await s.play('d1', 'd8'); await flush(); await flush();
    expect(results).toHaveLength(0);
    await s.play('d1', 'd8'); await flush(); await flush();
    expect(results).toEqual([expect.objectContaining({ kind: 'set', step: 'practice', right: 2, total: 2, cls: 'practice' })]);
    expect(st.puzzles.tried).toBe(2);
    expect(st.puzzles.rating).toBeGreaterThan(800);
  });
  test('ask: wrong move gives the computed reason first, then the hint, then the arrow', async () => {
    const st = ready();
    const { s, said } = setup(st, fakeEngine({ [after]: [{ mate: 1, pv: ['d1d8'] }] }));
    await s.begin({ mode: 'set', set: { step: 'ask', list: [pz('a')] } });
    said.length = 0;
    await s.play('h2', 'h3'); await flush();
    expect(said[0]).toContain(t('hi', 'coach.takeBack'));
    expect(said.join(' ')).not.toContain(t('hi', 'coach.pzWrong'));
    await s.play('h2', 'h3'); await flush();
    expect(s.arrow).toBeNull();
    expect(said.length).toBeGreaterThanOrEqual(2);
    await s.play('h2', 'h3'); await flush();
    expect(s.arrow).toEqual(['d1', 'd8']);
    expect(st.puzzles.rating).toBe(800);
  });
  test('ask: the reason for a wrong move in a move-20 position is not an opening habit', async () => {
    // White's minor pieces are still at home on move 20: a queen move there is not "the queen came out early".
    const start = 'r1bqk1nr/pppp1ppp/2n5/2b1p3/4P3/3P4/PPP2PPP/RNBQKBNR b KQkq - 3 19';
    const fen0 = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/4P3/3P4/PPP2PPP/RNBQKBNR w KQkq - 4 20';
    const before: Line[] = [{ cp: 0, pv: ['b1c3'] }];
    // The coach picks one of a few wordings: always the first here, so the words can be compared.
    const rnd = vi.spyOn(Math, 'random').mockReturnValue(0);
    const st = ready();
    const { s, said } = setup(st, fakeEngine({ [fen0.split(' ').slice(0, 2).join(' ')]: before }));
    await s.begin({ mode: 'set', set: { step: 'ask', list: [{ id: 'm20', fen: start, moves: ['g8f6', 'b1c3'], rating: 1200, theme: 'hangingPiece' }] } });
    said.length = 0;
    await s.play('d1', 'e2'); await flush();
    // The engine's answer after the move, as the fake engine gives it: its first legal move.
    const g = new Chess(fen0); g.move('Qe2');
    const after: Line[] = [{ cp: 0, pv: [g.moves({ verbose: true })[0]!.lan] }];
    const habits = ['earlyQueen', 'movedTwiceInOpening', 'undevelopedPieces', 'givesUpCentre'].flatMap(id => raw<string[]>('hi', `facts.${id}.ask`));
    // Counted from move 0, the same move is an opening habit: that is the bug this pins.
    expect(habits).toContain(explain(facts({ fen: fen0, move: 'd1e2', before, after, ply: 0 }), 'hi', 'ask', 'bestMove').text);
    expect(said[0]).toContain(t('hi', 'coach.takeBack'));
    for (const h of habits) expect(said[0]).not.toContain(h);
    rnd.mockRestore();
  });
  test('ask: a first-try miss is saved as a mistake', async () => {
    const st = ready();
    const { s } = setup(st);
    await s.begin({ mode: 'set', set: { step: 'ask', list: [pz('a')] } });
    await s.play('h2', 'h3'); await flush();
    await s.play('h2', 'h3'); await flush();
    expect(st.slips).toHaveLength(1);
    expect(st.slips[0]).toMatchObject({ played: ['h2', 'h3'], best: ['d1', 'd8'] });
  });
  test('ask on a line position: a sound off-line move is good, but not saved', async () => {
    const st = ready();
    const p = linePositions(lesson('italian'))[0]!;
    const before = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w', nc3 = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/2N5/PPPP1PPP/R1BQKBNR b';
    const { s, said, results } = setup(st, fakeEngine({ [before]: [{ cp: 30, pv: ['g1f3'] }, { cp: 28, pv: ['b1c3'] }], [nc3]: [{ cp: -28, pv: ['g8f6'] }] }));
    await s.begin({ mode: 'set', set: { step: 'ask', list: [p] } });
    await s.play('b1', 'c3'); await flush();
    expect(said.some(x => x.includes(t('hi', 'coach.lineGood', { move: 'घोड़ा f3 पर' })))).toBe(true);
    expect(st.slips).toHaveLength(0);
    await s.play('g1', 'f3'); await flush(); await flush();
    expect(results[0]).toMatchObject({ kind: 'set', step: 'ask', right: 0, total: 1 });
  });
  test('the stage test, on a line position: a sound other move is right, a bad one is wrong and saved', async () => {
    const p = linePositions(lesson('italian'))[0]!;
    const before = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w', nc3 = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/2N5/PPPP1PPP/R1BQKBNR b', g4 = 'rnbqkbnr/pppp1ppp/8/4p3/4P1P1/8/PPPP1P1P/RNBQKBNR b';
    const engine = () => fakeEngine({ [before]: [{ cp: 30, pv: ['g1f3'] }, { cp: 28, pv: ['b1c3'] }], [nc3]: [{ cp: -28, pv: ['g8f6'] }], [g4]: [{ cp: 250, pv: ['d7d5'] }] });
    for (const [to, ok] of [[['b1', 'c3'], true], [['g2', 'g4'], false]] as const) {
      const st = ready(), { s, results } = setup(st, engine());
      await s.begin({ mode: 'test', test: [p], exam: { n: 3, lessons: ['italian'] } });
      await s.play(to[0], to[1]); await flush(); await flush();
      expect(results[0], to[1]).toMatchObject({ kind: 'test', right: [ok] });
      expect(st.slips, to[1]).toHaveLength(ok ? 0 : 1);
    }
  });
  test('results carry the class step', async () => {
    const { s, results } = setup();
    await s.begin({ mode: 'learn', id: 'rook', cls: 'learn' });
    for (const [a, b] of [['a1', 'a7'], ['a7', 'd7'], ['d7', 'd3'], ['d3', 'h3'], ['h3', 'h7']]) await s.play(a!, b!);
    await flush();
    expect(results[0]).toMatchObject({ kind: 'lesson', cls: 'learn' });
  });
  test('fix with max stops after max', async () => {
    const st = ready();
    const fens = ['6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', '7k/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', '6k1/5ppp/8/8/8/8/5PPP/3R3K w - - 0 1'];
    for (const f of fens) st.slips.push({ fen: f, played: ['d1', 'd2'], best: ['d1', 'd8'], box: 0, due: 0 });
    const script = Object.fromEntries(fens.map(f => [f.split(' ')[0]!, [{ mate: 1, pv: ['d1d8'] }]]));
    const { s, results } = setup(st, fakeEngine(script));
    await s.begin({ mode: 'fix', fen: fens[0], max: 2, cls: 'warm' });
    await s.play('d1', 'd8'); await flush(); await flush();
    await s.play('d1', 'd8'); await flush(); await flush();
    expect(results).toEqual([expect.objectContaining({ kind: 'fix', fixed: 2, cls: 'warm' })]);
  });
  test('test mode: one move each, no teaching, skip counts wrong', async () => {
    const st = ready();
    const engine = fakeEngine();
    const { s, said, results } = setup(st, engine);
    await s.begin({ mode: 'test', test: [pz('a'), pz('b')] });
    said.length = 0;
    await s.play('d1', 'd8'); await flush(); await flush();
    s.skip(); await flush(); await flush();
    expect(results).toEqual([{ kind: 'test', right: [true, false] }]);
    expect(said.every(x => x === t('hi', 'coach.testNext'))).toBe(true);
    expect(engine.calls).toHaveLength(0);
    expect(st.puzzles.tried).toBe(0);
  });
  test('test mode: a wrong move counts wrong and moves on, without teaching', async () => {
    const { s, results, said } = setup(ready());
    await s.begin({ mode: 'test', test: [pz('a')] });
    said.length = 0;
    await s.play('h2', 'h3'); await flush(); await flush();
    expect(results).toEqual([{ kind: 'test', right: [false] }]);
    expect(said.every(x => x === t('hi', 'coach.testNext'))).toBe(true);
  });
});

describe('fun games', () => {
  test('star hunt: follow the shortest route, three stars, a new card, no engine', async () => {
    const { s, results, state, engine } = setup();
    await s.begin({ mode: 'mini', mini: { game: 'stars', piece: 'n', n: 1 }, from: 'games' });
    const L = starLevel('n', 1);
    let at = L.from, left = [...L.stars];
    while (left.length) {
      const to = starNext('n', at, left, L.rocks)!;
      await s.play(at, to); at = to; left = left.filter(x => x !== to);
    }
    await flush();
    expect(results[0]).toMatchObject({ kind: 'mini', game: 'stars', piece: 'n', level: 1, won: true, stars: 3, moves: L.par, par: L.par, newCard: 'game:stars' });
    expect(state.fun!.stars['stars:n:1']).toBe(3);
    expect(engine.calls.length).toBe(0);
  });

  test('star hunt: stars and rocks are marks, not pieces, and the bar counts moves', async () => {
    const { s } = setup();
    await s.begin({ mode: 'mini', mini: { game: 'stars', piece: 'r', n: 4 } });
    const L = starLevel('r', 4);
    for (const st of L.stars) expect(s.mark(st)).toBe('star');
    for (const r of L.rocks) { expect(s.mark(r)).toBe('rock'); expect(s.pieceAt(r)).toBeNull(); }
    expect(s.pieceAt(L.from)).toMatchObject({ type: 'r', color: 'w' });
    expect(s.legalTargets(L.from).map(x => x.to).sort()).toEqual(heroTargets('r', L.from, new Set(L.rocks)).sort());
    const to = starNext('r', L.from, L.stars, L.rocks)!;
    await s.play(L.from, to);
    expect(s.gameBar).toMatchObject({ game: 'stars', piece: 'r', n: 4, moves: 1, par: L.par, total: L.stars.length });
  });

  test('star hunt: taking back a move onto a star puts the star back', async () => {
    const { s } = setup();
    // The first queen level with a star one move away.
    const n = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].find(k => { const l = starLevel('q', k); return l.stars.some(x => heroTargets('q', l.from, new Set(l.rocks)).includes(x)); })!;
    await s.begin({ mode: 'mini', mini: { game: 'stars', piece: 'q', n } });
    const L = starLevel('q', n);
    const star = L.stars.find(x => heroTargets('q', L.from, new Set(L.rocks)).includes(x))!;
    await s.play(L.from, star);
    expect(s.mark(star)).toBeNull();
    s.takeBack();
    expect(s.mark(star)).toBe('star');
    expect(s.gameBar).toMatchObject({ moves: 0, got: 0 });
    expect(s.pieceAt(L.from)).toMatchObject({ type: 'q' });
  });

  test('pawn race: the coach answers with a pawn move, no engine', async () => {
    const { s, engine } = setup();
    await s.begin({ mode: 'mini', mini: { game: 'pawns', level: 1 } });
    expect(s.gameBar).toEqual({ game: 'pawns', level: 1, mine: 3, theirs: 3 });
    await s.play('d2', 'd4');
    await flush();
    expect(s.turn).toBe('w');
    expect(s.fen.split(' ')[0]).not.toBe('8/2ppp3/8/8/3P4/8/2P1P3/8');
    expect(engine.calls.length).toBe(0);
  });

  test('pawn race: promoting on the learner\'s move wins at once', async () => {
    const { s, results, engine, state } = setup();
    await s.begin({ mode: 'mini', mini: { game: 'pawns', level: 1 }, fen: '8/2P5/8/8/8/8/5p2/8 w - - 0 1' });
    await s.play('c7', 'c8');
    await flush();
    expect(results[0]).toMatchObject({ kind: 'mini', game: 'pawns', level: 1, won: true });
    expect(s.fen).toMatch(/5p2/);
    expect(engine.calls.length).toBe(0);
    expect(state.fun!.pawns).toBe(1);
  });

  test('pawn race: take back right after a win does nothing, so the win cannot be played again for more XP', async () => {
    const { s, results, state } = setup();
    await s.begin({ mode: 'mini', mini: { game: 'pawns', level: 1 }, fen: '8/2P5/8/8/8/8/5p2/8 w - - 0 1' });
    await s.play('c7', 'c8');
    const xp = state.xp;
    expect(s.canUndo).toBe(false);
    s.takeBack();
    await flush();
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ kind: 'mini', game: 'pawns', won: true });
    expect(state.xp).toBe(xp);
  });

  test('star hunt: take back after the last star does not give the star back; the result comes once', async () => {
    const { s, results } = setup();
    await s.begin({ mode: 'mini', mini: { game: 'stars', piece: 'n', n: 1 } });
    const L = starLevel('n', 1);
    let at = L.from, left = [...L.stars];
    while (left.length) { const to = starNext('n', at, left, L.rocks)!; await s.play(at, to); at = to; left = left.filter(x => x !== to); }
    expect(s.canUndo).toBe(false);
    s.takeBack();
    expect(s.mark(at)).toBeNull();
    await flush();
    expect(results).toHaveLength(1);
  });

  test('pawn race: the end line names how it ended (no legal move is not "my pawn got through")', async () => {
    const { s, results, said } = setup();
    // c2-c3 meets the black c4-pawn; the coach can only push its h-pawn, and then white has no move.
    await s.begin({ mode: 'mini', mini: { game: 'pawns', level: 1 }, fen: '8/7p/8/8/2p5/8/2P5/8 w - - 0 1' });
    await s.play('c2', 'c3');
    await flush();
    expect(results[0]).toMatchObject({ kind: 'mini', game: 'pawns', won: false });
    const end = said.join(' ');
    expect(end).not.toContain(t('hi', 'coach.fun.pawnLose.promote'));
    expect(end).toContain(t('hi', 'coach.fun.pawnLose.stuck'));
  });

  test('star hunt and pawn race: questions for the engine get a plain line; no board without kings goes to Stockfish', async () => {
    for (const mini of [{ game: 'stars', piece: 'n', n: 1 }, { game: 'pawns', level: 1 }] as const) {
      const { s, said, engine } = setup();
      await s.begin({ mode: 'mini', mini });
      for (const q of ['who is winning', 'what is he threatening', 'what if I play d4']) {
        await s.hear(q); await flush();
        expect(said.at(-1)).toBe(t('hi', 'coach.fun.noEngine'));
      }
      expect(engine.calls.length).toBe(0);
    }
  });

  test('save the king: another way out resets the position; ten right answers end the round', async () => {
    const { s, results, said, state } = setup();
    await s.begin({ mode: 'mini', mini: { game: 'king', seed: 1 } });
    const round = kingRound(1);
    const way = (fen: string, w: string) => new Chess(fen).moves({ verbose: true }).find(m => wayOf(fen, m.lan).includes(w as never))!;
    const other = new Chess(round[0]!.fen).moves({ verbose: true }).find(m => !wayOf(round[0]!.fen, m.lan).includes(round[0]!.way));
    if (other) {
      await s.play(other.from, other.to);
      expect(s.fen).toBe(round[0]!.fen);
      expect(said.at(-1)).toContain(t('hi', 'coach.fun.ways.' + round[0]!.way));
    }
    for (const [i, task] of round.entries()) {
      expect(s.gameBar).toMatchObject({ game: 'king', i: i + 1, total: 10, way: task.way });
      const m = way(task.fen, task.way);
      await s.play(m.from, m.to);
    }
    await flush();
    expect(results[0]).toMatchObject({ kind: 'mini', game: 'king', won: true, stars: 3 });
    expect(state.fun!.king).toBe(3);
  });

  test('a first finished lesson shows its new card; a second time does not', async () => {
    const { s, results } = setup();
    for (let k = 0; k < 2; k++) {
      await s.begin({ mode: 'learn', id: 'rook' });
      for (const [a, b] of [['a1', 'a7'], ['a7', 'd7'], ['d7', 'd3'], ['d3', 'h3'], ['h3', 'h7']]) await s.play(a!, b!);
      await flush();
    }
    expect(results[0]).toMatchObject({ kind: 'lesson', newCard: 'lesson:rook' });
    expect(results[1]!.kind === 'lesson' && results[1]!.newCard).toBeFalsy();
  });
});

describe('fun games: free capture and bosses', () => {
  const CFEN = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 0 1';
  const cap = (id: string, moves = 'a7a6 f3e5') => ({ id, fen: CFEN, moves: moves.split(' '), rating: 800, theme: 'hangingPiece' });
  const clock = () => { const fns: (() => void)[] = []; return { fns, setTimer: (f: () => void) => { fns.push(f); return () => {}; } }; };
  /** An engine whose answer, for black, is the next move of a fixed list. */
  const listEngine = (moves: string[]): Engine & { calls: string[] } => {
    const calls: string[] = []; let i = 0;
    return { calls, async analyse(fen) { calls.push(fen); return [{ cp: 0, pv: [moves[i++] ?? new Chess(fen).moves({ verbose: true })[0]!.lan] }]; }, stop() {} };
  };

  test('free capture: a right capture scores; at the end of the clock the best is kept', async () => {
    const c = clock();
    const { s, results, state } = setup(undefined, fakeEngine(), { setTimer: c.setTimer });
    await s.begin({ mode: 'mini', mini: { game: 'capture' }, pool: [cap('a')] });
    expect(s.canHint).toBe(false);
    expect(s.canUndo).toBe(false);
    expect(s.rushInfo).toBeNull();
    await s.play('f3', 'e5');
    await flush();
    expect(s.gameBar).toMatchObject({ game: 'capture', score: 1 });
    c.fns[0]!();
    await flush(); await flush();
    expect(results[0]).toMatchObject({ kind: 'mini', game: 'capture', score: 1, best: 1, stars: 0 });
    expect(state.fun!.capture).toBe(1);
    expect(state.puzzles.solved).toBe(0);
  });

  test('leaving a capture round stops its clock: no result comes later', async () => {
    const c = clock();
    const { s, results } = setup(undefined, fakeEngine(), { setTimer: c.setTimer });
    await s.begin({ mode: 'mini', mini: { game: 'capture' }, pool: [cap('a')] });
    s.stop();
    c.fns[0]!();
    await flush();
    expect(results.length).toBe(0);
  });

  test('basics boss: mate wins the badge, and the boss is not a real game', async () => {
    const { s, results, state } = setup();
    const before = JSON.stringify({ r: state.rating, w: state.wins, g: state.games });
    await s.begin({ mode: 'mini', mini: { game: 'boss', stage: 'basics' }, fen: '7k/8/6K1/8/8/8/8/3Q4 w - - 0 1' });
    expect(s.canUndo).toBe(false);
    expect(s.gameBar).toMatchObject({ game: 'boss', stage: 'basics', left: 15 });
    await s.play('d1', 'd8');
    await flush();
    expect(results[0]).toMatchObject({ kind: 'mini', game: 'boss', stage: 'basics', won: true, stars: 3, newCard: 'boss:basics' });
    expect(state.badges.boss_basics).toBeDefined();
    expect(JSON.stringify({ r: state.rating, w: state.wins, g: state.games })).toBe(before);
  });

  test('basics boss: the move limit ends it', async () => {
    const { s, results } = setup();
    await s.begin({ mode: 'mini', mini: { game: 'boss', stage: 'basics' }, fen: '7k/8/8/8/8/8/8/KQ6 w - - 0 1' });
    for (let k = 0; k < 15 && !results.length; k++) {
      const [a, b] = k % 2 ? ['a2', 'b1'] : ['b1', 'a2'];
      await s.play(a!, b!); await flush();
    }
    expect(results[0]).toMatchObject({ kind: 'mini', game: 'boss', won: false, why: 'moves' });
  });

  test('a boss does not stop on a slip: a lost queen ends it, with no take back', async () => {
    const { s, results } = setup(undefined, fakeEngine({ '8/8/8/8/8/5k2/4Q3': [{ cp: 900, pv: ['f3e2'] }] }));
    await s.begin({ mode: 'mini', mini: { game: 'boss', stage: 'basics' }, fen: '8/8/8/8/8/5k2/8/K2Q4 w - - 0 1' });
    await s.play('d1', 'e2');
    await flush();
    expect(results[0]).toMatchObject({ kind: 'mini', game: 'boss', won: false, why: 'piece' });
    expect(s.fen.split(' ')[0]).toBe('8/8/8/8/8/8/4k3/K7');
  });

  const develop = ['g1f3', 'b1c3', 'e2e4', 'f1c4', 'd2d3', 'c1e3', 'e1g1', 'a2a3', 'h2h3', 'f1e1'];
  const black = ['a7a6', 'h7h6', 'a6a5', 'h6h5', 'b7b6', 'g7g6', 'b6b5', 'g6g5', 'c7c6', 'f7f6'];
  test('opening boss: four pieces out, castled and even material by move 10 wins', async () => {
    const { s, results } = setup(undefined, listEngine(black));
    await s.begin({ mode: 'mini', mini: { game: 'boss', stage: 'opening' } });
    for (const u of develop) { await s.play(u.slice(0, 2), u.slice(2, 4)); await flush(); }
    expect(results[0]).toMatchObject({ kind: 'mini', game: 'boss', stage: 'opening', won: true });
  });
  test('opening boss: without castling it is lost, and the coach says why', async () => {
    const { s, results, said } = setup(undefined, listEngine(black));
    await s.begin({ mode: 'mini', mini: { game: 'boss', stage: 'opening' } });
    for (const u of develop.map(x => (x === 'e1g1' ? 'h1g1' : x === 'f1e1' ? 'g1h1' : x))) { await s.play(u.slice(0, 2), u.slice(2, 4)); await flush(); }
    expect(results[0]).toMatchObject({ won: false, why: 'castle' });
    expect(said.join(' ')).toContain(t('hi', 'coach.fun.bossLose.castle'));
  });

  test('middlegame boss: one wrong move ends it', async () => {
    const { s, results } = setup();
    await s.begin({ mode: 'mini', mini: { game: 'boss', stage: 'middlegame' }, pool: [cap('a'), cap('b'), cap('c')] });
    expect(s.gameBar).toMatchObject({ game: 'boss', stage: 'middlegame', left: null, i: 1, total: 3 });
    await s.play('f3', 'e5'); await flush();
    expect(s.gameBar).toMatchObject({ i: 2 });
    await s.play('d2', 'd3'); await flush();
    expect(results[0]).toMatchObject({ kind: 'mini', game: 'boss', won: false, why: 'wrong' });
  });

  test('easier or harder does not change a boss', async () => {
    const { s, state, said } = setup(undefined, listEngine(black));
    await s.begin({ mode: 'mini', mini: { game: 'boss', stage: 'opening' } });
    const lvl = state.level;
    await s.hear('आसान करो');
    expect(state.level).toBe(lvl);
    expect(said.at(-1)).toBe(t('hi', 'coach.fun.bossFixed'));
  });
});

describe('tallies for coach homework', () => {
  test('a solved puzzle counts for its theme', async () => {
    const st = { ...fresh(), ready: true, greeted: true };
    const { s } = setup(st);
    await s.begin({ mode: 'puzzle', puzzle: { id: 'p1', fen: '6k1/5ppp/8/8/8/8/5PPP/r2R2K1 b - - 0 1', moves: ['a1a2', 'd1d8'], rating: 900, theme: 'fork' } });
    await s.play('d1', 'd8'); await flush();
    expect(st.tally!.theme.fork).toBe(1);
  });
  test('a finished lesson stamps when it was finished', async () => {
    const { s, state } = setup();
    await s.begin({ mode: 'learn', id: 'rook' });
    for (const [a, b] of [['a1', 'a7'], ['a7', 'd7'], ['d7', 'd3'], ['d3', 'h3'], ['h3', 'h7']]) await s.play(a!, b!);
    await flush();
    expect(state.tally!.lessonAt.rook).toBeGreaterThan(0);
  });
  test('a finished game against the coach counts; a boss does not', async () => {
    const a = setup({ ...fresh(), ready: true, greeted: true });
    await a.s.begin({ mode: 'free', fen: '7k/8/6K1/8/8/8/8/3Q4 w - - 0 1', side: 'w' });
    await a.s.play('d1', 'd8'); await flush();
    expect(a.state.tally!.coachGames).toBe(1);
    const b = setup();
    await b.s.begin({ mode: 'mini', mini: { game: 'boss', stage: 'basics' }, fen: '7k/8/6K1/8/8/8/8/3Q4 w - - 0 1' });
    await b.s.play('d1', 'd8'); await flush();
    expect(b.state.tally?.coachGames ?? 0).toBe(0);
  });
});

describe('what the coach sees live', () => {
  test('a coach game: the move number, the board and the last move', async () => {
    const { s } = setup();
    expect(s.liveState()).toBeNull();
    await s.begin({ mode: 'free' });
    await s.play('e2', 'e4'); await flush();
    const l = s.liveState()!;
    expect(l.activity).toBe('game:1');
    expect(l.fen).toMatch(/4P3/);
    // The last move on the board: the coach's reply has come already.
    expect(l.last).toEqual(['b8', 'c6']);
    expect(l.friend).toBe(false);
  });
  test('a friend game sends no board', async () => {
    const { s } = setup();
    await s.begin({ mode: 'friend' });
    await s.play('e2', 'e4'); await flush();
    expect(s.liveState()).toEqual({ activity: 'friend', fen: null, last: null, slips: 0, side: null, friend: true });
  });
  test('a lesson says which', async () => {
    const { s } = setup();
    await s.begin({ mode: 'learn', id: 'rook' });
    expect(s.liveState()!.activity).toBe('lesson:rook');
  });
});

describe('opening practice (spec 2026-12-29 opening explorer)', () => {
  const R = (san: string, games: number, share: number) => ({ san, games, share });
  test('the coach answers with a book reply drawn by real shares, says how common it is, then plays on with the engine', async () => {
    const asked: string[][] = [];
    const book: Record<string, ReturnType<typeof R>[]> = {
      '': [R('e4', 60, 60), R('d4', 40, 40)],
      'e4 c5': [R('Nf3', 70, 70), R('Nc3', 30, 30)],
    };
    const { s, said, engine } = setup(undefined, fakeEngine(), {
      bookReplies: async (_lv, sans) => { asked.push([...sans]); return book[sans.join(' ')] ?? []; },
      random: () => 0.8, // 0.8 of the games: d4 at the start (60 + 40), Nc3 after 1.e4 c5 (70 + 30)
    });
    await s.begin({ mode: 'free', practice: { level: 'club', side: 'b' } });
    await flush();
    expect(s.side).toBe('b');
    expect(new Chess(s.fen).get('d4')?.type).toBe('p');
    expect(asked[0]).toEqual([]);
    expect(said.some(x => x.includes('40%'))).toBe(true);

    // A new game for the line 1.e4 c5: the book has the reply, then nothing, so the engine takes over.
    book[''] = [R('e4', 1, 100)];
    await s.begin({ mode: 'free', practice: { level: 'club', side: 'b' } });
    await flush();
    await s.play('c7', 'c5');
    await flush();
    expect(new Chess(s.fen).get('c3')?.type).toBe('n');
    const before = engine.calls.length;
    await s.play('b8', 'c6');
    await flush();
    // Past the data: the engine chose the coach's move, and the coach said the book has ended.
    expect(engine.calls.length).toBeGreaterThan(before);
    expect(new Chess(s.fen).turn()).toBe('b');
    expect(new Chess(s.fen).moveNumber()).toBe(3);
    expect(said.some(x => x === raw<string[]>('hi', 'coach.bookEnd')[0])).toBe(true);
  });

  test("the opening's own line comes first: the coach plays its moves, then real shares once the line ends", async () => {
    const book: Record<string, ReturnType<typeof R>[]> = {
      '': [R('d4', 90, 90), R('e4', 10, 10)],
      'e4 c5 Nf3': [R('d6', 50, 50), R('Nc6', 50, 50)],
    };
    const { s, said } = setup(undefined, fakeEngine(), {
      bookReplies: async (_lv, sans) => book[sans.join(' ')] ?? [],
      random: () => 0.6,
    });
    // The Sicilian, practised as black: white's moves come from the line, even where most games go elsewhere.
    await s.begin({ mode: 'free', practice: { level: 'club', side: 'b', line: ['e4', 'c5', 'Nf3'] } });
    await flush();
    expect(new Chess(s.fen).get('e4')?.type).toBe('p');
    expect(said.some(x => x.includes('10%'))).toBe(true);
    await s.play('c7', 'c5');
    await flush();
    expect(new Chess(s.fen).get('f3')?.type).toBe('n');
    // The line is done (and so is white's part of it): from here black's moves would be drawn, white's too.
  });

  test('without practice, a free game never asks the book', async () => {
    const bookReplies = vi.fn(async () => [R('e4', 1, 100)]);
    const { s } = setup(undefined, fakeEngine(), { bookReplies });
    await s.begin({ mode: 'free' });
    await s.play('e2', 'e4');
    await flush();
    expect(bookReplies).not.toHaveBeenCalled();
  });
});

describe('the ladder (spec 2026-12-30 coach ladder)', () => {
  const st = (): AppState => ({ ...fresh(), ready: true, greeted: true, lang: 'en' });
  /** Records how the engine is asked. */
  const spy = (script: Record<string, Line[]> = {}) => {
    const asks: { fen: string; o: { lines: number; depth?: number; ms?: number; fresh?: boolean } }[] = [], e = fakeEngine(script);
    return { asks, e: { ...e, analyse: (fen: string, o: (typeof asks)[0]['o']) => { asks.push({ fen, o }); return e.analyse(fen, o); } } as ReturnType<typeof fakeEngine> };
  };
  const wr = (pgn: string, side: 'w' | 'b', ladder = 0) => ({ pgn, side, ladder, noHelp: true });

  test('the coach plays by its measured depth, over every move, with a clean memory; and says who it is', async () => {
    const { asks, e } = spy(), { s, state, said } = setup(st(), e);
    await s.begin({ mode: 'free', ladder: 2 });
    expect(s.ladder).toBe(2);
    expect(said[0]).toMatch(/Bittu.*white/i);
    await s.play('e2', 'e4'); await flush();
    expect(asks.filter(a => a.o.fresh).map(a => a.o)).toEqual([{ lines: 60, depth: 1, fresh: true }]);
    expect(asks.find(a => a.o.fresh)!.fen).toContain(' b ');
    expect(state.ladder!.game).toMatchObject({ ladder: 2, side: 'w', noHelp: true, rated: false });
    expect(state.game).toBeNull();
  });
  test('no hint, no take back, no easing, whatever the settings say; the level stays', async () => {
    const { s, state, said } = setup(st());
    await s.begin({ mode: 'free', ladder: 0 });
    expect([s.canHint, s.canUndo]).toEqual([false, false]);
    for (const x of ['make it easier', 'this is too hard']) { said.length = 0; await s.hear(x); expect(said.join(' '), x).toMatch(/same strength/); }
    expect(state.level).toBe(1);
  });
  test('a free or class game that is waiting is not touched, and nothing is kept before the first move', async () => {
    const state = st(); state.game = { pgn: '1. d4 d5', side: 'w' };
    const { s } = setup(state);
    await s.begin({ mode: 'free', ladder: 0 });
    expect(state.ladder?.game).toBeUndefined();
    await s.play('e2', 'e4'); await flush();
    expect(state.game).toEqual({ pgn: '1. d4 d5', side: 'w' });
  });
  test('the second game is with black: the coach moves first, and an untouched game is not kept', async () => {
    const state = st(); state.ladder = { won: [], last: 'l', n: 1 };
    const { s } = setup(state);
    await s.begin({ mode: 'free', ladder: 0 }); await flush();
    expect(s.side).toBe('b'); expect(s.turn).toBe('b');
    expect(state.ladder.game).toBeUndefined();
  });
  test('leaving while the coach thinks does not take the move back', async () => {
    const { s, state } = setup(st(), fakeEngine(), { wait: () => new Promise(() => {}) });
    await s.begin({ mode: 'free', ladder: 0 });
    void s.play('e2', 'e4'); s.stop();
    expect(state.ladder!.game!.pgn).toContain('e4');
  });
  test('a win counts, changes no rating and no win tally, and the third opens the next coach', async () => {
    const state = st(); state.ladder = { won: [], last: 'ww', n: 2, game: wr('1. f3 e5 2. g4', 'b') };
    const { s, results } = setup(state);
    await s.begin({ mode: 'free', resume: state.ladder.game }); await flush();
    await s.play('d8', 'h4'); await flush();
    expect(results[0]).toMatchObject({ kind: 'game', won: true, ladder: { n: 0, counted: true, passed: true, last: 'www' } });
    expect((results[0] as { rating?: unknown }).rating).toBeUndefined();
    expect(state.ladder.won).toHaveLength(1); expect(state.ladder.game).toBeUndefined();
    expect(state.rating.games).toBe(0); expect(state.wins).toEqual([0, 0, 0, 0]);
    expect(state.games[0]).toMatchObject({ opp: 'ladder', ladder: 0, side: 'b', result: 'b' });
  });
  test('a game left on its last move still gets its result', async () => {
    const state = st(); state.ladder = { won: [], last: '', n: 1, game: wr('1. f3 e5 2. g4 Qh4#', 'b') };
    const { s, results } = setup(state);
    await s.begin({ mode: 'free', resume: state.ladder.game }); await flush();
    expect(results[0]).toMatchObject({ won: true }); expect(state.ladder.last).toBe('w');
  });
  test('a loss brings the costliest move, its number and its computed reason, also after leaving and coming back', async () => {
    // After 1. e4 e5 2. Qh5 Nc6 the queen takes on e5 and is lost.
    const L = (cp: number, ...pv: string[]): Line => ({ cp, pv });
    const before = 'r1bqkbnr/pppp1ppp/2n5/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR w', after = 'r1bqkbnr/pppp1ppp/2n5/4Q3/4P3/8/PPPP1PPP/RNB1KBNR b';
    const state = st(); state.ladder = { won: [], last: '', n: 0, game: wr('1. e4 e5 2. Qh5 Nc6', 'w') };
    const { s } = setup(state, fakeEngine({ [before]: [L(40, 'g1f3', 'g8f6')], [after]: [L(850, 'c6e5')] }));
    await s.begin({ mode: 'free', resume: state.ladder.game }); await flush();
    await s.play('h5', 'e5'); await flush();
    expect(state.ladder.game!.worst).toMatchObject({ played: ['h5', 'e5'], best: ['g1', 'f3'], move: 3, fact: { id: 'hangs' } });
    const worst = state.ladder.game!.worst!;
    // Leave, come back in another session, and be mated.
    state.ladder.game = { ...wr('1. f3 e5 2. g4 Qh4#', 'w'), worst };
    const b = setup(state); await b.s.begin({ mode: 'free', resume: state.ladder.game }); await flush();
    expect(b.results[0]).toMatchObject({ won: false, ladder: { last: 'l', worst: { move: 3 } } });
    expect(state.ladder.lost).toEqual(worst);
  });
});

describe('the coach test (spec 2026-12-30 coach ladder, step 2)', () => {
  test('a whole game keeps only its result: no rating, xp, mistakes, games, badges or ladder', async () => {
    const state: AppState = { ...fresh(), lang: 'en' }, before = JSON.stringify(state);
    state.trial = { rating: 1650, kind: 'fide', games: [{ n: 5, side: 'w', r: 'w', moves: 20 }], game: { pgn: '1. f3 e5 2. g4', side: 'b', ladder: 6, noHelp: true } };
    const { s, results } = setup(state);
    await s.begin({ mode: 'free', resume: state.trial.game, trial: true, from: 'trial' });
    expect(s.trial).toBe(true);
    await s.play('d8', 'h4'); await flush();
    expect(results[0]).toMatchObject({ kind: 'game', won: true, trial: true });
    expect(state.trial).toEqual({ rating: 1650, kind: 'fide', games: [{ n: 5, side: 'w', r: 'w', moves: 20 }, { n: 6, side: 'b', r: 'w', moves: 2 }] });
    delete state.trial; expect(JSON.stringify(state)).toBe(before);
  });
  test('the colours take turns, the unfinished game waits in its own place, and only the coach uses the engine', async () => {
    const state: AppState = { ...fresh(), lang: 'en', trial: { rating: 1650, kind: 'fide', games: [] } };
    const { s, engine } = setup(state);
    await s.begin({ mode: 'free', ladder: 5, trial: true });
    expect(s.side).toBe('w');
    await s.play('e2', 'e4'); await flush();
    expect(engine.calls).toHaveLength(1);
    expect(state.trial!.game).toMatchObject({ ladder: 5, side: 'w' });
    expect([state.game, state.ladder]).toEqual([null, undefined]);
  });
});

test('a first game that finds the level keeps its costliest move, and the coach says at the start that it stays quiet', async () => {
  const L = (cp: number, ...pv: string[]): Line => ({ cp, pv });
  const before = 'r1bqkbnr/pppp1ppp/2n5/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR w', after = 'r1bqkbnr/pppp1ppp/2n5/4Q3/4P3/8/PPPP1PPP/RNB1KBNR b';
  const play = async (check: boolean) => {
    const state: AppState = { ...fresh(), ready: true, greeted: true, lang: 'en', noHelp: true, ...(check && { check: { games: [] } }) };
    const { s, said } = setup(state, fakeEngine({ [before]: [L(40, 'g1f3', 'g8f6')], [after]: [L(850, 'c6e5')] }));
    await s.begin({ mode: 'free' }); await flush();
    const first = said.join(' ');
    await s.begin({ mode: 'free', resume: { pgn: '1. e4 e5 2. Qh5 Nc6', side: 'w', noHelp: true } }); await flush();
    await s.play('h5', 'e5'); await flush();
    return { first, worst: state.game?.worst };
  };
  const found = await play(true), other = await play(false);
  expect(found.first).toContain('I stay quiet in this game');
  expect(found.worst).toMatchObject({ played: ['h5', 'e5'], best: ['g1', 'f3'], move: 3, fact: { id: 'hangs' } });
  expect(other.first).not.toContain('quiet');
  expect(other.worst).toBeUndefined();
});
