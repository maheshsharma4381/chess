import { describe, expect, it } from 'vitest';
import { header, rowLine, weekTotals } from './classView.ts';
import { buildSummary } from './summary.ts';
import { fresh } from './srs.ts';
import type { Member } from '../cloud/Cloud.ts';

const D = 20000;
const av = { piece: 'n', colour: 'gold' } as const;
function member(log: Record<number, { lessons?: number; games?: number; solved?: number; fixed?: number }>, built = D): Member {
  const s = fresh();
  for (const [d, l] of Object.entries(log)) s.log[Number(d)] = { moves: 0, lessons: 0, games: 0, ...l } as never;
  return { profileId: 'p' + Object.keys(log).join(''), nickname: 'x', avatar: av, summary: buildSummary(s, built), hw: [] };
}

describe("the coach's class list", () => {
  it('a student who played today shows what they did', () => {
    expect(rowLine(member({ [D]: { lessons: 1, solved: 2 } }), D)).toEqual({ key: 'today', lessons: 1, games: 0, puzzles: 2 });
  });
  it('days away count from the last active day', () => {
    expect(rowLine(member({ [D - 3]: { games: 1 } }), D)).toEqual({ key: 'away', n: 3 });
    // A summary sent days ago still counts from its own last active day.
    expect(rowLine(member({ [D - 3]: { games: 1 } }, D - 2), D)).toEqual({ key: 'away', n: 3 });
  });
  it('never played, or never synced', () => {
    expect(rowLine(member({}), D)).toEqual({ key: 'never' });
    expect(rowLine({ ...member({}), summary: null }, D)).toEqual({ key: 'never' });
  });
  it('the header counts the students who played today', () => {
    expect(header([member({ [D]: { lessons: 1 } }), member({ [D - 1]: { lessons: 1 } }), member({})], D)).toEqual({ n: 3, today: 1 });
  });
  it('week totals add up the seven days', () => {
    expect(weekTotals(member({ [D]: { lessons: 1, fixed: 2 }, [D - 2]: { lessons: 2, games: 1, solved: 4 } }))).toEqual({ lessons: 3, games: 1, puzzles: 4, fixed: 2 });
    expect(weekTotals({ ...member({}), summary: null })).toEqual({ lessons: 0, games: 0, puzzles: 0, fixed: 0 });
  });
});
