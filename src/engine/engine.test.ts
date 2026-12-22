import { test, expect, afterAll } from 'vitest';
import { parseInfo, uciEngine } from './engine.ts';
import { nodeEngine } from './node.ts';
import { judge, toSan } from '../core/judge.ts';
import { Chess } from 'chess.js';

test('parseInfo reads multipv lines and skips bounds', () => {
  expect(parseInfo('info depth 10 seldepth 12 multipv 2 score cp -35 nodes 1 nps 1 time 1 pv e7e5 g1f3')).toEqual([1, { cp: -35, pv: ['e7e5', 'g1f3'] }]);
  expect(parseInfo('info depth 5 multipv 1 score mate 2 nodes 1 pv d1d8 e8d8')).toEqual([0, { mate: 2, pv: ['d1d8', 'e8d8'] }]);
  expect(parseInfo('info depth 10 multipv 1 score cp 20 lowerbound nodes 5 pv e2e4')).toBeNull();
  expect(parseInfo('info string hello')).toBeNull();
});

test('one search at a time, in order; stop drops queued searches', async () => {
  const sent: string[] = []; let cb: (l: string) => void = () => {};
  const e = uciEngine({ post: c => sent.push(c), listen: f => { cb = f; } });
  const a = e.analyse('fenA', { lines: 2, ms: 10 }), b = e.analyse('fenB', { lines: 1, ms: 10 });
  await Promise.resolve();
  expect(sent.filter(s => s.startsWith('position'))).toEqual(['position fen fenA']);
  e.stop();
  cb('info depth 3 multipv 1 score cp 10 pv e2e4'); cb('bestmove e2e4');
  expect(await a).toEqual([{ cp: 10, pv: ['e2e4'] }]);
  expect(await b).toEqual([]);
  expect(sent).toContain('stop');
});

const sf = nodeEngine();
afterAll(() => sf.quit());

test('real Stockfish: taking the e5 pawn in the Italian is a danger slip (prototype test)', async () => {
  const g = new Chess();
  for (const m of ['e4', 'e5', 'Nf3', 'Nc6']) g.move(m);
  const before = await sf.analyse(g.fen(), { lines: 3, depth: 14 });
  g.move('Nxe5');
  const after = await sf.analyse(g.fen(), { lines: 1, depth: 14 });
  const j = judge(before, 'f3e5', after);
  expect(j.kind).toBe('danger');
  expect(toSan(g.fen(), after[0]!.pv)[0]).toBe('Nxe5');
});
