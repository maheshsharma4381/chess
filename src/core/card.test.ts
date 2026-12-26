import { describe, expect, it, vi } from 'vitest';
import type { AppState, GameRecord } from './types.ts';
import { fresh } from './srs.ts';
import { LESSON_IDS } from './lessons.ts';

// The weakness of each game, by id, as the review would find it.
const WEAK: Record<string, string> = {};
vi.mock('./review.ts', () => ({
  buildReview: (g: GameRecord) => ({ players: { w: { weakness: WEAK[g.id] ?? null }, b: { weakness: WEAK[g.id] ?? null } } })
}));

const { PUBLIC_URL, buildCard, cardMessage, decodeCard, doneSet, encodeCard, newCardId, validCard, weakestPart } = await import('./card.ts');
type Card = ReturnType<typeof buildCard>;

const D = 20000, ID = 'Ab3_x-9Z';
const b64 = (s: string) => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

function state(): AppState {
  const s = fresh();
  s.log[D - 1] = { lessons: 2, games: 1, fixed: 3, moves: 20 };
  s.log[D - 3] = { lessons: 1, games: 0, fixed: 0, moves: 4 };
  s.log[D - 9] = { lessons: 5, games: 5, fixed: 5, moves: 50 };
  s.puzzles.rating = 812.4;
  s.rating = { value: 640, games: 3, history: [] };
  s.skill = { opening: { moves: 10, slips: 2 }, endgame: { moves: 10, slips: 6 } };
  s.done = { rook: 3, bishop: 1 };
  return s;
}

const game = (id: string, date: number, over: Partial<GameRecord> = {}): GameRecord =>
  ({ id, date, pgn: '', side: 'w', opp: 1, result: 'b', attempts: [], evals: [], ...over });

describe('buildCard', () => {
  it('reads the week, ratings and parts', () => {
    const c = buildCard(state(), ID, D);
    expect(c).toMatchObject({ v: 1, id: ID, d: D, act: 2, les: 3, gam: 1, fix: 3, pz: 812, gr: 640, gn: 3, parts: [80, null, 40] });
    expect(doneSet(c)).toEqual(new Set(['rook', 'bishop']));
    expect(c.weak).toBeUndefined();
  });

  it('leaves out the game rating before any rated game', () => {
    const s = state(); s.rating = { value: 400, games: 0, history: [] };
    const c = buildCard(s, ID, D);
    expect(c.gr).toBeUndefined();
    expect(c.gn).toBe(0);
  });

  it("picks the most frequent weakness of this week's reviewed games", () => {
    const s = state();
    Object.assign(WEAK, { g1: 'hangs', g2: 'hangs', g3: 'allowsFork', old: 'allowsFork', old2: 'allowsFork', fr: 'allowsFork', nr: 'allowsFork' });
    s.games = [
      game('g3', D), game('g2', D - 1), game('g1', D - 6),
      game('old', D - 7), game('old2', D - 8),
      game('fr', D, { opp: 'friend', side: null }),
      game('nr', D, { evals: undefined })
    ];
    const c = buildCard(s, ID, D);
    expect(c.weak).toBe('hangs');
    expect(c.weakN).toBe(2);
  });

  it('stays valid for extreme but real states', () => {
    const s = state();
    s.rating = { value: 100, games: 1500, history: [] };
    s.puzzles.rating = 400;
    s.log[D] = { lessons: 999, games: 999, fixed: 999, moves: 1 };
    expect(validCard(buildCard(s, ID, D))).not.toBeNull();
  });

  it('makes ids of 8 safe characters', () => {
    for (let i = 0; i < 20; i++) expect(newCardId()).toMatch(/^[A-Za-z0-9_-]{8}$/);
  });
});

describe('encode and decode', () => {
  const good = (): Card => buildCard(state(), ID, D);

  it('round trip', () => {
    const c = { ...good(), weak: 'hangs' as const, weakN: 2 };
    expect(encodeCard(c)).toMatch(/^1\.[A-Za-z0-9_-]+$/);
    expect(decodeCard(encodeCard(c))).toEqual(c);
  });

  it('rejects broken or out-of-range cards', () => {
    expect(decodeCard('2.abc')).toBeNull();
    expect(decodeCard('1.!!!')).toBeNull();
    expect(decodeCard('1.' + b64('not json'))).toBeNull();
    expect(decodeCard('')).toBeNull();
    const bad: Record<string, unknown>[] = [
      { v: 2 }, { id: 'short' }, { id: 'has space' }, { d: -1 }, { d: 1.5 }, { act: 8 }, { les: -1 }, { gam: 10000 }, { fix: 2.5 },
      { gn: 100000 }, { pz: 99 }, { pz: 3501 }, { gr: 50 }, { parts: [1, 2] }, { parts: [101, null, null] }, { parts: [1.5, null, null] },
      { weak: 'notAFact' }, { weak: 'constructor', weakN: 1 }, { weak: 'toString', weakN: 1 }, { weak: '__proto__', weakN: 1 },
      { weak: 'hangs', weakN: 0 }, { weak: 'hangs' }, { done: '***' }, { done: 'A'.repeat(65) }
    ];
    for (const over of bad) {
      const c = { ...good(), ...over };
      expect(validCard(c), JSON.stringify(over)).toBeNull();
      expect(decodeCard('1.' + b64(JSON.stringify(c))), JSON.stringify(over)).toBeNull();
    }
  });

  it('accepts a longer done mask and drops unknown keys', () => {
    const c = { ...good(), done: b64(String.fromCharCode(255, 255, 255, 255, 255, 255, 255, 255)), extra: 'x' };
    const back = decodeCard('1.' + b64(JSON.stringify(c)))!;
    expect(back).not.toBeNull();
    expect('extra' in back).toBe(false);
    expect([...doneSet(back)]).toEqual(LESSON_IDS.slice(0, Math.min(64, LESSON_IDS.length)));
  });
});

describe('weakestPart', () => {
  it('needs two parts', () => {
    expect(weakestPart([80, null, null])).toBeNull();
    expect(weakestPart([80, null, 40])).toBe('endgame');
    expect(weakestPart([50, 50, 70])).toBe('opening');
  });
});

describe('cardMessage', () => {
  it('carries the link and no name', () => {
    const c = buildCard(state(), ID, D);
    const hi = cardMessage(c, 'hi');
    expect(hi).not.toContain('Aarav');
    expect(hi).toContain(PUBLIC_URL + '#card=1.');
    expect(hi).toContain('कमज़ोर हिस्सा: एंडगेम');
    expect(hi).toContain('पहेली रेटिंग 812');
    expect(cardMessage(c, 'en')).toContain('Weakest part: Endgame');
    expect(cardMessage({ ...c, parts: [80, null, null] }, 'hi')).not.toContain('कमज़ोर');
  });
});
