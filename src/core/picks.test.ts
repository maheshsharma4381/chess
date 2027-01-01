import { describe, expect, test, vi } from 'vitest';
import type { AppState, GameRecord } from './types.ts';
import type { FactId } from './facts.ts';
import { fresh, order } from './srs.ts';
import { LESSONS } from './lessons.ts';
import { LEVELS } from './levels.ts';
import { classFor, markFromResult, markStep } from './klass.ts';
import { firm, picks, shownPicks, trend, WEAK_LESSON } from './picks.ts';
import { raw } from '../content/i18n/index.ts';

// The weakness of a game is worked out and tested in review.ts; here each game carries the one it should have.
vi.mock('./review.ts', async orig => ({
  ...await orig<typeof import('./review.ts')>(),
  buildReview: (g: GameRecord & { w?: FactId }) => ({ players: { w: { weakness: g.w ?? null } } })
}));

const NOW = 100 * 864e5;
/** Newest first, one game an hour. */
const games = (...ws: (FactId | null)[]) => ws.map((w, i) => ({
  id: 'g' + i, date: 100, at: NOW - i * 36e5, pgn: '', side: 'w', opp: 1, result: 'draw', attempts: [], accuracy: { w: 70 }, w
})) as unknown as GameRecord[];
const at = (start: number, x: Partial<AppState> = {}): AppState => Object.assign(fresh(), { start, ready: true }, x);
const ids = (s: AppState) => picks(s).map(p => p.id);
const lessonDone = (s: AppState, id: string, when: number) => { s.done[id] = 2; (s.tally ??= { theme: {}, lessonAt: {}, coachGames: 0 }).lessonAt[id] = when; };

describe('picks', () => {
  test('with no games the picks are the next lessons on the path', () => {
    expect(picks(at(0))).toEqual(['rook', 'bishop', 'queen'].map(id => ({ id, why: { key: 'next' } })));
    expect(ids(at(2))).toEqual(LEVELS[2]!.slice(0, 3));
  });
  test('a mistake that repeats comes first, with its count', () => {
    const s = at(3, { games: games(null, 'allowsFork', 'missesFork', null) });
    expect(picks(s)[0]).toEqual({ id: 'fork', why: { key: 'weak', weak: 'allowsFork', n: 2, of: 4 } });
    expect(ids(s).slice(1)).toEqual(LEVELS[3]!.slice(0, 2));
  });
  test('one old mistake is not a pattern; one in the newest game is worth a lesson', () => {
    expect(ids(at(3, { games: games(null, 'missesPin') }))).not.toContain('pin');
    expect(ids(at(3, { games: games('missesPin', null) }))[0]).toBe('pin');
  });
  test('only the last five analysed coach games count', () => {
    const s = at(3, { games: games(null, null, null, null, null, 'missesPin', 'missesPin') });
    expect(ids(s)).not.toContain('pin');
    const f = games('missesPin'); f[0]!.opp = 'friend';
    const u = games('missesPin'); delete u[0]!.accuracy;
    for (const g of [f, u]) expect(ids(at(3, { games: g }))).not.toContain('pin');
  });
  test('doing the lesson clears its reason; the mistake in a later game brings it back', () => {
    const s = at(3, { games: games('missesPin', 'missesPin') });
    lessonDone(s, 'pin', NOW + 1);
    expect(ids(s)).not.toContain('pin');
    s.games = [{ ...games('missesPin')[0]!, at: NOW + 2 }, ...s.games];
    expect(picks(s)[0]).toEqual({ id: 'pin', why: { key: 'again', weak: 'missesPin', n: 1, of: 1 } });
  });
  test('a beginner stays on the path whatever the games say', () => {
    expect(ids(at(0, { games: games('allowsFork', 'hangs', 'hangs') }))).toEqual(['rook', 'bishop', 'queen']);
    const s = at(0, { games: games('hangs') });
    lessonDone(s, 'values', 1);
    expect(picks(s)[0]!.why.key).toBe('again');
    // Someone who knows the moves is sent to a rule that keeps going wrong, but not yet to forks.
    expect(ids(at(1, { games: games('hangs', 'allowsFork') }))).toEqual(['values', 'check', 'checkmate']);
  });
  test('the weakest part comes before the path, unless it is already strong', () => {
    const skill = (o: number) => ({ opening: { moves: 100, slips: o }, middlegame: { moves: 100, slips: 5 } });
    expect(picks(at(2, { skill: skill(40) }))[0]).toEqual({ id: 'italian', why: { key: 'part', part: 'opening', pct: 60 } });
    expect(ids(at(2, { skill: skill(10) }))[0]).toBe('fork');
  });
  test('with the path done, lessons that are not firm come back, fewest stars first; with all firm, none', () => {
    const s = at(3);
    for (const id of order(s)) s.done[id] = 3;
    s.done.skewer = 1;
    expect(picks(s)[0]).toEqual({ id: 'skewer', why: { key: 'practise' } });
    s.proof = Object.fromEntries(order(s).map(id => [id, 1]));
    expect(picks(s)).toEqual([]);
    expect(order(s)).toContain(classFor(s, 100).id);
  });
});

describe('today\'s class', () => {
  test('is made from the first pick', () => {
    expect(classFor(at(3, { games: games('missesPin') }), 100).id).toBe('pin');
  });
  test('a class not begun gives way to a mistake found since', () => {
    const s = at(3);
    expect(classFor(s, 100).id).toBe('skewer');
    s.games = games('missesPin');
    expect(classFor(s, 100).id).toBe('pin');
    expect(shownPicks(s)[0]!.id).toBe('pin');
  });
  test('a class already begun stays first on the page', () => {
    const s = at(3);
    classFor(s, 100);
    markStep(s, 'learn', 100);
    s.games = games('missesPin', 'missesPin');
    expect(classFor(s, 100).id).toBe('skewer');
    expect(shownPicks(s).map(p => p.id)).toEqual(['skewer', 'pin', 'defender']);
    s.cls = { id: 'opera', d: 100, done: ['learn'] };
    expect(shownPicks(s)[0]).toEqual({ id: 'opera', why: { key: 'today' } });
    expect(shownPicks(s)).toHaveLength(3);
  });
});

describe('firm', () => {
  const practice = (right: number) => {
    const s = at(2); s.cls = { id: 'fork', d: 100, done: ['learn', 'ask'] }; s.done.fork = 3;
    markFromResult(s, { kind: 'set', step: 'practice', right, total: 6, cls: 'practice' }, 100);
    return s;
  };
  test('needs four of six practice puzzles right', () => {
    expect(firm(practice(3), 'fork')).toBe(false);
    expect(firm(practice(4), 'fork')).toBe(true);
  });
  test('ends when the mistake comes back', () => {
    const s = practice(6);
    s.games = [{ ...games('allowsFork')[0]!, at: Date.now() + 1000 }];
    expect(firm(s, 'fork')).toBe(false);
  });
  test('a lesson without puzzles needs three stars', () => {
    const s = at(0); s.done.rook = 2;
    expect(firm(s, 'rook')).toBe(false);
    s.done.rook = 3;
    expect(firm(s, 'rook')).toBe(true);
  });
});

test('trend compares five games with the ones before, and needs three of them', () => {
  const s = at(2, { games: games(...Array<null>(8).fill(null)) });
  s.games.forEach((g, i) => { g.accuracy = { w: i < 5 ? 80 : 60 }; });
  expect(trend(s)).toEqual({ now: 80, before: 60 });
  s.games.pop();
  expect(trend(s)).toBeNull();
});

test('every weakness leads to a real lesson and has words in both languages', () => {
  for (const [w, id] of Object.entries(WEAK_LESSON)) {
    expect(LESSONS[id], w).toBeTruthy();
    for (const lang of ['hi', 'en'] as const) expect(typeof raw(lang, 'review.weak.' + w), `${lang} ${w}`).toBe('string');
  }
});
