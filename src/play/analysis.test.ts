import { afterAll, describe, expect, test } from 'vitest';
import { Chess } from 'chess.js';
import { analyseGame, rebuildAt, ANALYSE_MS, type RunOptions } from './analysis.ts';
import { buildReview, positionsToAnalyse } from '../core/review.ts';
import { fresh } from '../core/srs.ts';
import { nodeEngine } from '../engine/node.ts';
import type { AnalyseOptions, Engine } from '../engine/engine.ts';
import type { AppState, GameRecord, Line } from '../core/types.ts';

/** The position after the moves, as the review sees it. */
const fenAfter = (...sans: string[]) => { const g = new Chess(); for (const s of sans) g.move(s); return g.fen(); };
const pgnOf = (sans: string[]) => { const g = new Chess(); for (const s of sans) g.move(s); return g.pgn(); };

function record(sans: string[], over: Partial<GameRecord> = {}): GameRecord {
  return { id: 'g1', date: 100, pgn: pgnOf(sans), side: 'w', opp: 1, result: 'draw', attempts: [], ...over };
}

/** 14 half-moves, none repeating a position: 15 positions, the game still on. */
const LONG = ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd3', 'd6', 'h3', 'h6', 'a3', 'a6'];
const FOOLS = ['f3', 'e5', 'g4', 'Qh4#'];

/** Any legal move, so that the best move of the fake lines can be read as SAN. */
const someMove = (fen: string) => new Chess(fen).moves({ verbose: true })[0]!.lan;

function fake(answer: (fen: string) => Line[] = fen => [{ cp: 0, pv: [someMove(fen)] }]) {
  const calls: { fen: string; o: AnalyseOptions }[] = [];
  const engine: Engine = { analyse: async (fen, o) => { calls.push({ fen, o }); return answer(fen); }, stop: () => {} };
  return { engine, calls, fens: () => calls.map(c => c.fen) };
}

function options(over: Partial<RunOptions> = {}): RunOptions {
  return { save: () => {}, state: fresh(), cancelled: () => false, ...over };
}

test('analyses every needed position once with 2 lines and ms 150', async () => {
  const r = record(['e4', 'e5', 'Nf3'], { attempts: [{ ply: 2, uci: 'd1h5', san: 'Qh5' }] });
  const { engine, calls, fens } = fake();
  const progress: [number, number][] = [];
  await analyseGame(engine, r, options({ onProgress: (d, t) => progress.push([d, t]) }));
  expect(ANALYSE_MS).toBe(150);
  expect(fens()).toEqual(positionsToAnalyse(r).map(p => p.fen));
  expect(calls.map(c => c.o)).toEqual(Array(5).fill({ lines: 2, ms: 150 }));
  expect(progress).toEqual([[1, 5], [2, 5], [3, 5], [4, 5], [5, 5]]);
  expect(r.evals).toHaveLength(4);
  expect(r.attempts[0]!.after).toHaveLength(1);
});

test('uses the ms it is given', async () => {
  const { engine, calls } = fake();
  await analyseGame(engine, record(['e4']), options({ ms: 40 }));
  expect(calls.map(c => c.o.ms)).toEqual([40, 40]);
});

test('skips positions already analysed', async () => {
  const kept: Line[] = [{ cp: 7, pv: ['a2a3'] }];
  const r = record(['e4', 'e5', 'Nf3'], { evals: [kept, null], attempts: [{ ply: 0, uci: 'a2a3', san: 'a3', after: kept }] });
  const { engine, fens } = fake();
  const progress: [number, number][] = [];
  await analyseGame(engine, r, options({ onProgress: (d, t) => progress.push([d, t]) }));
  expect(fens()).toEqual([fenAfter('e4', 'e5'), fenAfter('e4', 'e5', 'Nf3')]);
  expect(progress).toEqual([[4, 5], [5, 5]]);
  expect(r.evals!.slice(0, 2)).toEqual([kept, null]);
  expect(r.attempts[0]!.after).toBe(kept);
});

test('stops when cancelled and keeps what finished', async () => {
  const r = record(['e4', 'e5', 'Nf3', 'Nc6']);
  let stop = false, saved = 0;
  const first = fake();
  await analyseGame(first.engine, r, options({ cancelled: () => stop, onProgress: d => { stop = d === 3; }, save: () => saved++ }));
  expect(first.calls).toHaveLength(3);
  expect(r.evals).toHaveLength(3);
  expect(saved).toBe(1);
  const second = fake();
  await analyseGame(second.engine, r, options());
  expect(second.fens()).toEqual([fenAfter('e4', 'e5', 'Nf3'), fenAfter('e4', 'e5', 'Nf3', 'Nc6')]);
  expect(r.evals).toHaveLength(5);
});

test('drops a search that was cancelled while it ran', async () => {
  const r = record(['e4', 'e5']);
  let stop = false;
  const { engine } = fake(fen => { stop = fen !== fenAfter(); return [{ cp: 0, pv: [someMove(fen)] }]; });
  await analyseGame(engine, r, options({ cancelled: () => stop }));
  expect(r.evals).toHaveLength(1);
});

test('saves at least every 10 positions and at the end', async () => {
  const r = record(LONG);
  const at: number[] = [];
  await analyseGame(fake().engine, r, options({ save: () => at.push(r.evals!.length) }));
  expect(at).toEqual([10, 15]);
});

test('stores only 2 lines, first pv cut to 6 moves, second to 1', async () => {
  const pv = ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'c2c3', 'g8f6'];
  const r = record(['e4'], { attempts: [{ ply: 0, uci: 'd2d4', san: 'd4' }] });
  await analyseGame(fake(() => [{ cp: 30, pv }, { mate: 3, pv }, { cp: 1, pv }]).engine, r, options());
  const want = [{ cp: 30, pv: pv.slice(0, 6) }, { mate: 3, pv: pv.slice(0, 1) }];
  expect(r.evals).toEqual([want, want]);
  expect(r.attempts[0]!.after).toEqual(want);
});

describe('a finished position is stored as null without an engine call', () => {
  test('checkmate, at the end of the game', async () => {
    const r = record(FOOLS);
    const { engine, calls } = fake();
    await analyseGame(engine, r, options());
    expect(calls).toHaveLength(4);
    expect(r.evals).toHaveLength(5);
    expect(r.evals![4]).toBeNull();
  });

  test('threefold repetition, which the last position alone does not show', async () => {
    const r = record(['Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1', 'Ng8']);
    const { engine, calls } = fake();
    await analyseGame(engine, r, options());
    expect(calls).toHaveLength(8);
    expect(r.evals![8]).toBeNull();
  });

  test('an attempt that would have ended the game', async () => {
    const r = record(['f3', 'e5', 'g4', 'Nc6'], { side: 'b', attempts: [{ ply: 3, uci: 'd8h4', san: 'Qh4#' }] });
    const { engine, calls } = fake();
    await analyseGame(engine, r, options());
    expect(calls).toHaveLength(5);
    expect(r.attempts[0]!.after).toBeNull();
  });
});

describe('a search that fails', () => {
  test('rejects, and what finished is kept and saved', async () => {
    const r = record(['e4', 'e5']);
    let saved = 0;
    const { engine } = fake(fen => { if (fen !== fenAfter()) throw new Error('engine died'); return [{ cp: 0, pv: ['e2e4'] }]; });
    await expect(analyseGame(engine, r, options({ save: () => saved++ }))).rejects.toThrow('engine died');
    expect(r.evals).toHaveLength(1);
    expect(saved).toBe(1);
    expect(r.slipsAdded).toBeUndefined();
  });

  // The engine gives [] when it was stopped by someone else or hung: storing that would count as analysed for ever.
  test('with no lines is not stored', async () => {
    const r = record(['e4', 'e5']);
    const { engine } = fake(fen => (fen === fenAfter() ? [{ cp: 0, pv: ['e2e4'] }] : []));
    await expect(analyseGame(engine, r, options())).rejects.toThrow('no lines');
    expect(r.evals).toHaveLength(1);
  });
});

describe('review mistakes go to My mistakes once', () => {
  /** White: f3 is fine, g4 allows mate. Black: e5 throws 600 centipawns away. */
  const lines: Record<string, Line> = {
    [fenAfter()]: { cp: 0, pv: ['e2e4'] },
    [fenAfter('f3')]: { cp: 0, pv: ['e7e6'] },
    [fenAfter('f3', 'e5')]: { cp: 600, pv: ['e2e4'] },
    [fenAfter('f3', 'e5', 'g4')]: { mate: 1, pv: ['d8h4'] },
    [fenAfter('a4')]: { cp: 600, pv: ['e7e5'] }, // after a first try that loses
    [fenAfter('f3', 'e5', 'd4')]: { cp: -600, pv: ['e5d4'] } // after a first try that keeps the advantage
  };
  const engine = () => fake(fen => [lines[fen]!]).engine;
  const g4 = { fen: fenAfter('f3', 'e5'), played: ['g2', 'g4'], best: ['e2', 'e4'], box: 0 };

  test('only the child\'s mistakes, shaped like the slips of a game', async () => {
    const r = record(FOOLS), state = fresh();
    await analyseGame(engine(), r, options({ state }));
    expect(state.slips).toMatchObject([g4]);
    expect(r.slipsAdded).toBe(true);
    state.slips[0]!.box = 3;
    await analyseGame(engine(), r, options({ state }));
    expect(state.slips).toMatchObject([{ ...g4, box: 3 }]);
  });

  test('the first attempt counts, not the move played in the end', async () => {
    const r = record(FOOLS, { attempts: [{ ply: 0, uci: 'a2a4', san: 'a4' }, { ply: 2, uci: 'd2d4', san: 'd4' }] });
    const state = fresh();
    await analyseGame(engine(), r, options({ state }));
    expect(state.slips).toMatchObject([{ fen: fenAfter(), played: ['a2', 'a4'], best: ['e2', 'e4'] }]);
    expect(state.slips).toHaveLength(1);
  });

  test('a black child gets black mistakes', async () => {
    const r = record(FOOLS, { side: 'b' }), state = fresh();
    await analyseGame(engine(), r, options({ state }));
    expect(state.slips).toMatchObject([{ fen: fenAfter('f3'), played: ['e7', 'e5'], best: ['e7', 'e6'] }]);
    expect(state.slips).toHaveLength(1);
  });

  test('a friend game adds nothing', async () => {
    const r = record(FOOLS, { side: null, opp: 'friend' }), state = fresh();
    await analyseGame(engine(), r, options({ state }));
    expect(state.slips).toEqual([]);
    expect(r.slipsAdded).toBeUndefined();
  });

  test('a cancelled run adds nothing, even with every position done', async () => {
    const r = record(FOOLS), state = fresh();
    let stop = false;
    await analyseGame(engine(), r, options({ state, cancelled: () => stop, onProgress: (d, t) => { stop = d === t; } }));
    expect(state.slips).toEqual([]);
    expect(r.slipsAdded).toBeUndefined();
    await analyseGame(engine(), r, options({ state }));
    expect(state.slips).toMatchObject([g4]);
    expect(r.slipsAdded).toBe(true);
  });
});

test('writes only into the record it was given', async () => {
  const deepFreeze = <T>(x: T): T => { if (x && typeof x === 'object') { Object.values(x).forEach(deepFreeze); Object.freeze(x); } return x; };
  const state: AppState = fresh();
  const slips = state.slips;
  for (const [k, v] of Object.entries(state)) if (k !== 'slips') deepFreeze(v);
  Object.freeze(state);
  const r = record(FOOLS);
  await analyseGame(fake().engine, r, options({ state }));
  expect(state).toEqual({ ...fresh(), slips });
  expect(r.evals).toHaveLength(5);
});

const sf = nodeEngine();
afterAll(() => sf.quit());

test('real Stockfish: g4 in the fool\'s mate is a blunder', async () => {
  const r = record(FOOLS), state = fresh();
  await analyseGame(sf, r, options({ state }));
  const review = buildReview(r);
  expect(review.done).toBe(review.total);
  expect(review.moves[2]).toMatchObject({ san: 'g4', mark: 'blunder' });
  expect(state.slips.map(s => s.fen)).toContain(fenAfter('f3', 'e5'));
}, 30_000);

test('a mistake already in "My mistakes" keeps the progress the child earned', async () => {
  const state = fresh();
  const old = { fen: fenAfter(), played: ['a2', 'a3'] as [string, string], best: ['d2', 'd4'] as [string, string], box: 3, due: 999999 };
  state.slips = [{ ...old }];
  const r = record(['f3']);
  const { engine } = fake(fen => [fen === fenAfter() ? { cp: 0, pv: ['e2e4'] } : { cp: 900, pv: ['e7e5'] }]);
  await analyseGame(engine, r, options({ state }));
  expect(r.slipsAdded).toBe(true);
  expect(state.slips).toEqual([old]);
});

test('a finished run stores each player’s accuracy; a cancelled one does not', async () => {
  const r = record(['e4', 'e5'], { side: null, opp: 'friend' });
  let stop = false;
  await analyseGame(fake().engine, r, options({ cancelled: () => stop, onProgress: () => { stop = true; } }));
  expect(r.accuracy).toBeUndefined();
  let savedWith: unknown;
  await analyseGame(fake().engine, r, options({ save: () => { savedWith = r.accuracy; } }));
  const { players } = buildReview(r);
  expect(r.accuracy).toEqual({ w: players.w!.accuracy, b: players.b!.accuracy });
  expect(savedWith).toEqual(r.accuracy);
});

test('during analysis the review is rebuilt every few positions and at the end', () => {
  expect(Array.from({ length: 12 }, (_, i) => i + 1).filter(d => rebuildAt(d, 12))).toEqual([5, 10, 12]);
});
