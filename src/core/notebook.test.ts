import { test, expect } from 'vitest';
import { fresh } from './srs.ts';
import { notebookRows } from './notebook.ts';
import type { AppState, Slip } from './types.ts';

const D = 300;
const KNIGHT = '4k3/8/8/1N6/8/8/8/4K3 w - - 0 1';
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const withSlips = (...slips: Slip[]): AppState => { const s = fresh(); s.slips = slips; return s; };

test('rows show SAN, part and when it comes back', () => {
  const later: Slip = { fen: START, played: ['f2', 'f3'], best: ['e2', 'e4'], box: 2, due: D + 2 };
  const now: Slip = { fen: KNIGHT, played: ['b5', 'd6'], best: ['b5', 'c7'], box: 0, due: D };
  const rows = notebookRows(withSlips(later, now), D);
  expect(rows).toEqual([
    { fen: KNIGHT, played: 'Nd6+', best: 'Nc7+', playedSq: ['b5', 'd6'], bestSq: ['b5', 'c7'], part: 'endgame', due: true, inDays: 0, box: 0 },
    { fen: START, played: 'f3', best: 'e4', playedSq: ['f2', 'f3'], bestSq: ['e2', 'e4'], part: 'opening', due: false, inDays: 2, box: 2 }
  ]);
});

test('overdue rows are due, and later rows sort by days left', () => {
  const a: Slip = { fen: START, played: ['f2', 'f3'], best: ['e2', 'e4'], box: 1, due: D + 5 };
  const b: Slip = { fen: START, played: ['g2', 'g4'], best: ['e2', 'e4'], box: 1, due: D + 1 };
  const c: Slip = { fen: START, played: ['h2', 'h4'], best: ['e2', 'e4'], box: 1, due: D - 3 };
  expect(notebookRows(withSlips(a, b, c), D).map(r => [r.played, r.due, r.inDays])).toEqual([['h4', true, 0], ['g4', false, 1], ['f3', false, 5]]);
});
