import { describe, expect, it, vi } from 'vitest';
import type { GameRecord } from './types.ts';
import { fresh } from './srs.ts';

const WEAK: Record<string, string> = {};
vi.mock('./review.ts', () => ({
  buildReview: (g: GameRecord) => ({ players: { w: { weakness: WEAK[g.id] ?? null }, b: { weakness: WEAK[g.id] ?? null } } })
}));
const { buildSummary } = await import('./summary.ts');
const { buildCard } = await import('./card.ts');

const D = 20000;
const game = (id: string, date: number, over: Partial<GameRecord> = {}): GameRecord =>
  ({ id, date, pgn: '1. e4 e5', side: 'w', opp: 1, result: 'w', attempts: [], ...over });

describe('buildSummary (what the coach sees of a student)', () => {
  it('a fresh state: 7 empty days, no rating, no games, never active', () => {
    const s = buildSummary(fresh(), D);
    expect(s.days).toHaveLength(7);
    expect(s.days[0]!.d).toBe(D - 6);
    expect(s.days[6]!.d).toBe(D);
    expect(s.days.every(x => !x.active && x.lessons === 0 && x.puzzles === 0)).toBe(true);
    expect(s).toMatchObject({ v: 1, rating: null, last: [], lastActive: null, weak: null });
  });
  it('a day in the log lands in its place with puzzles from solved', () => {
    const st = fresh();
    st.log[D - 1] = { lessons: 2, games: 1, fixed: 1, moves: 9, solved: 3 };
    const s = buildSummary(st, D);
    expect(s.days[5]).toEqual({ d: D - 1, lessons: 2, games: 1, puzzles: 3, fixed: 1, active: true });
    expect(s.lastActive).toBe(D - 1);
  });
  it('last active looks past the week, so "12 days away" can be shown', () => {
    const st = fresh();
    st.log[D - 12] = { lessons: 1, games: 0, fixed: 0, moves: 3 };
    st.log[D - 30] = { lessons: 1, games: 0, fixed: 0, moves: 3 };
    expect(buildSummary(st, D).lastActive).toBe(D - 12);
  });
  it('a day of games from the playground only still counts as active', () => {
    const st = fresh();
    st.log[D] = { lessons: 0, games: 0, fixed: 0, moves: 0, fun: 2 };
    expect(buildSummary(st, D).days[6]!.active).toBe(true);
  });
  it('the last five coach games, newest first, without friend games', () => {
    const st = fresh();
    st.games = [game('f', D, { opp: 'friend', side: null }), ...[0, 1, 2, 3, 4, 5].map(i => game('g' + i, D - i, { result: i % 2 ? 'b' : 'w', accuracy: { w: 80 - i } }))];
    const s = buildSummary(st, D);
    expect(s.last).toHaveLength(5);
    expect(s.last[0]).toEqual({ date: D, opp: 1, result: 'win', acc: 80 });
    expect(s.last[1]).toMatchObject({ date: D - 1, result: 'loss', acc: 79 });
  });
  it('the rating once games are rated, the puzzle rating, and the weakness as the coach card has it', () => {
    const st = fresh();
    st.rating = { value: 640.6, games: 3, history: [] };
    st.puzzles.rating = 812.4;
    st.games = [{ ...game('a', D), evals: [] }];
    WEAK.a = 'hangs';
    const s = buildSummary(st, D);
    expect(s.rating).toBe(641);
    expect(s.puzzle).toBe(812);
    expect(s.weak).toBe(buildCard(st, 'Ab3_x-9Z', D).weak ?? null);
    expect(s.weak).toBe('hangs');
  });
});
