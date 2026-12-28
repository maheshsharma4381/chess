import { expect, test } from 'vitest';
import { drawReply, gamesAt, levelFor, replies, verdict, type Tree } from './explorer.ts';

const T: Tree = [100, {
  e4: [60, { e5: [30], c5: [20, { Nf3: [15] }], e6: [10] }],
  d4: [40],
}];

test('replies at a line: each move with its games and its share of the games that reached it, most played first', () => {
  expect(replies(T, [])).toEqual([{ san: 'e4', games: 60, share: 60 }, { san: 'd4', games: 40, share: 40 }]);
  expect(replies(T, ['e4']).map(r => [r.san, r.share])).toEqual([['e5', 50], ['c5', 33], ['e6', 17]]);
  // Games that stopped at c5 still count: Nf3 is 15 of the 20 that got there.
  expect(replies(T, ['e4', 'c5'])).toEqual([{ san: 'Nf3', games: 15, share: 75 }]);
  // Unknown lines, and lines past the data, have no replies.
  expect(replies(T, ['e4', 'e5'])).toEqual([]);
  expect(replies(T, ['a3'])).toEqual([]);
});

test('the level nearest a rating', () => {
  expect(levelFor(800)).toBe('beginner');
  expect(levelFor(1399)).toBe('beginner');
  expect(levelFor(1400)).toBe('club');
  expect(levelFor(1799)).toBe('club');
  expect(levelFor(1800)).toBe('strong');
});

test('a reply is drawn by its share of games', () => {
  const r = replies(T, ['e4']);
  // e5 30, c5 20, e6 10 of 60: [0, .5) e5, [.5, .833) c5, the rest e6.
  expect(drawReply(r, () => 0)?.san).toBe('e5');
  expect(drawReply(r, () => 0.49)?.san).toBe('e5');
  expect(drawReply(r, () => 0.5)?.san).toBe('c5');
  expect(drawReply(r, () => 0.9)?.san).toBe('e6');
  expect(drawReply(r, () => 0.9999)?.san).toBe('e6');
  expect(drawReply([], () => 0.3)).toBeNull();
});

test('games that reached a line; none for lines past the data', () => {
  expect(gamesAt(T, [])).toBe(100);
  expect(gamesAt(T, ['e4', 'c5'])).toBe(20);
  expect(gamesAt(T, ['e4', 'c5', 'Nf3'])).toBe(15);
  expect(gamesAt(T, ['e4', 'e5', 'Nf3'])).toBe(0);
});

test("a reply's verdict is the score it gives away against the engine's best", () => {
  // best: the mover's view at the position; after: the other side's view once the reply is played.
  expect(verdict({ cp: 30, pv: [] }, { cp: -30, pv: [] })).toBe('good');
  expect(verdict({ cp: 30, pv: [] }, { cp: 0, pv: [] })).toBe('good'); // 30 lost
  expect(verdict({ cp: 30, pv: [] }, { cp: 50, pv: [] })).toBe('ok'); // 80 lost
  expect(verdict({ cp: 30, pv: [] }, { cp: 200, pv: [] })).toBe('weak');
  expect(verdict({ mate: 3, pv: [] }, { cp: -500, pv: [] })).toBe('weak');
  expect(verdict({ cp: 20, pv: [] }, { mate: -2, pv: [] })).toBe('good'); // the reply mates
  expect(verdict(undefined, { cp: 0, pv: [] })).toBeNull();
  expect(verdict({ cp: 0, pv: [] }, undefined)).toBeNull();
});
