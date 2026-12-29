import { test, expect } from 'vitest';
import { Chess } from 'chess.js';
import { fresh } from './srs.ts';
import { LESSON_IDS, LESSONS } from './lessons.ts';
import { uciMove } from './judge.ts';
import { markStep, markFromResult, tomorrow, classFor } from './klass.ts';
import { challengePuzzle, FAMOUS, famousPuzzle, giftFor, giftShown, openGift, starTarget, learntDays, weekOf } from './gift.ts';
import { DICTS } from '../content/i18n/index.ts';
import type { AppState } from './types.ts';
import type { Result } from '../play/session.ts';

const ready = (x: Partial<AppState> = {}): AppState => ({ ...fresh(), ready: true, greeted: true, ...x });
const finish = (s: AppState, id: string, d: number) => { s.cls = { id, d, done: [] }; markStep(s, 'wrap', d); };

test('every famous game is legal, ends in mate, and starts with the learner to finish it', () => {
  for (const id of FAMOUS) {
    const p = famousPuzzle(id), g = new Chess(p.fen);
    for (const m of p.moves) g.move(uciMove(m));
    expect(g.isCheckmate(), id).toBe(true);
    expect(p.moves.length % 2, id).toBe(0);
    for (const L of ['hi', 'en'] as const) {
      const f = (DICTS[L] as unknown as { famous: Record<string, { title: string; line: string; after: string }> }).famous[id]!;
      expect(f.title && f.line && f.after, `${L} ${id}`).toBeTruthy();
    }
  }
});

test('every lesson has a clue in both languages that does not give its title away', () => {
  for (const L of ['hi', 'en'] as const) for (const id of LESSON_IDS) {
    const clue = (DICTS[L] as unknown as { clues: Record<string, string> }).clues[id];
    expect(clue, `${L} ${id}`).toBeTruthy();
    expect(clue!.toLowerCase(), `${L} ${id}`).not.toContain(LESSONS[id]!.text[L].title.toLowerCase());
  }
});

test('finishing the class gives one envelope, which waits until it is opened', () => {
  const s = ready({ start: 2 });
  finish(s, 'fork', 100);
  expect(s.gift).toEqual({ id: 'famous:greco', d: 100 });
  // The next day's class does not take an unopened one away
  finish(s, 'pin', 101);
  expect(s.gift).toEqual({ id: 'famous:greco', d: 100 });
  openGift(s, 101);
  expect(s.gift).toEqual({ id: 'famous:greco', d: 101, open: true });
  expect(s.gifts).toEqual(['famous:greco']);
  openGift(s, 101);
  expect(s.gifts).toHaveLength(1);
});

test('a beginner who has not learnt checkmate gets a game with the piece just learnt', () => {
  const s = ready();
  expect(giftFor(s, 'rook')).toBe('stars:r');
  expect(giftFor(s, 'knight')).toBe('stars:n');
  expect(giftFor(s, 'king')).toBe('stars:q');
  expect(giftFor(s, 'pawn')).toBe('pawns');
  s.done.check = 1;
  expect(giftFor(s, 'check')).toBe('king');
});

test('after checkmate the envelopes change every day and a famous game never comes twice', () => {
  const s = ready({ start: 2 }), seen: string[] = [];
  for (let d = 0; d < 40; d++) { finish(s, 'fork', d); openGift(s, d); seen.push(s.gift!.id); }
  expect(seen.slice(0, 3)).toEqual(['famous:greco', 'challenge:fork', 'capture']);
  const famous = seen.filter(x => x.startsWith('famous:'));
  expect(famous).toHaveLength(FAMOUS.length);
  expect(new Set(famous).size).toBe(famous.length);
  for (let i = 1; i < 24; i++) expect(seen[i]).not.toBe(seen[i - 1]);
});

test('the opera game is not a surprise once its lesson is done', () => {
  const s = ready({ start: 2, done: { opera: 3 }, gifts: ['famous:greco', 'x', 'famous:lasker', 'x', 'x', 'x'] });
  expect(giftFor(s, 'fork')).toBe('famous:boden');
});

test('its result marks it done; other results do not', () => {
  const s = ready({ start: 2 });
  finish(s, 'fork', 100); openGift(s, 100);
  const r = { kind: 'set', step: 'ask', right: 1, total: 1 } as Result;
  markFromResult(s, r, 100);
  expect(s.gift!.done).toBeUndefined();
  markFromResult(s, { ...r, gift: 'famous:greco' }, 100);
  expect(s.gift!.done).toBe(true);
});

test('an opened envelope stays until it is played, and that day', () => {
  expect(giftShown(ready(), 100)).toBe(false);
  expect(giftShown(ready({ gift: { id: 'pawns', d: 90 } }), 100)).toBe(true);
  expect(giftShown(ready({ gift: { id: 'pawns', d: 90, open: true } }), 100)).toBe(true);
  expect(giftShown(ready({ gift: { id: 'pawns', d: 100, open: true, done: true } }), 100)).toBe(true);
  expect(giftShown(ready({ gift: { id: 'pawns', d: 99, open: true, done: true } }), 100)).toBe(false);
});

test('star hunt opens at the first level without stars', () => {
  expect(starTarget(ready(), 'r')).toBe(1);
  expect(starTarget(ready({ fun: { stars: { 'stars:r:1': 3, 'stars:r:2': 1 }, pawns: 0, capture: 0, king: 0, boss: {} } }), 'r')).toBe(3);
});

test('tomorrow is the lesson the next class will really be about, and asking changes nothing', () => {
  const s = ready({ start: 2 });
  const now = classFor(s, 100), before = JSON.stringify(s);
  const next = tomorrow(s, now, 100);
  expect(JSON.stringify(s)).toBe(before);
  expect(next).toBe('pin');
  s.done.fork = 3;
  finish(s, 'fork', 100);
  const said = tomorrow(s, classFor(s, 100), 100);
  expect(classFor(s, 101).id).toBe(said);
});

test('what was learnt, by day, newest first', () => {
  const at = (d: number) => d * 864e5 + 12 * 36e5;
  const s = ready({ done: { rook: 3, bishop: 2, queen: 1 }, tally: { theme: {}, lessonAt: { rook: at(100), bishop: at(102), queen: at(102) }, coachGames: 0 } });
  expect(learntDays(s)).toEqual([{ d: 102, ids: ['queen', 'bishop'] }, { d: 100, ids: ['rook'] }].map(x => ({ ...x, ids: expect.arrayContaining(x.ids) })));
  expect(learntDays(s, 1)).toHaveLength(1);
});

test('the week runs Monday to Sunday', () => {
  // Day 0, 1 January 1970, was a Thursday; day 4 a Monday.
  expect(weekOf(4)).toEqual([4, 5, 6, 7, 8, 9, 10]);
  expect(weekOf(10)[0]).toBe(4);
  expect(weekOf(11)[0]).toBe(11);
});

test('the challenge is a little above the learner, unseen, or the nearest there is', () => {
  const p = (id: string, rating: number) => ({ id, fen: '', moves: [], rating, theme: 'fork' });
  const list = [p('a', 800), p('b', 900), p('c', 1000), p('d', 1400)], st = { rating: 800, solved: 0, tried: 0, seen: ['b'] };
  expect(challengePuzzle(list, st, () => 0)!.id).toBe('c');
  expect(challengePuzzle(list, { ...st, seen: ['b', 'c'] }, () => 0)!.id).toBe('a');
  expect(challengePuzzle([], st)).toBeNull();
});
