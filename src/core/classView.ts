// The lines on the coach's class list (spec 2026-12-27 login and coach, section 6), from each student's summary row.
import type { Member } from '../cloud/Cloud.ts';

export type RowLine = { key: 'today'; lessons: number; games: number; puzzles: number } | { key: 'away'; n: number } | { key: 'never' };

export function rowLine(m: Member, d: number): RowLine {
  const last = m.summary?.lastActive;
  if (last == null) return { key: 'never' };
  if (last >= d) {
    const day = m.summary!.days.find(x => x.d === d);
    return { key: 'today', lessons: day?.lessons ?? 0, games: day?.games ?? 0, puzzles: day?.puzzles ?? 0 };
  }
  return { key: 'away', n: d - last };
}

export function header(ms: Member[], d: number): { n: number; today: number } {
  return { n: ms.length, today: ms.filter(m => rowLine(m, d).key === 'today').length };
}

export function weekTotals(m: Member): { lessons: number; games: number; puzzles: number; fixed: number } {
  const t = { lessons: 0, games: 0, puzzles: 0, fixed: 0 };
  for (const x of m.summary?.days ?? []) { t.lessons += x.lessons; t.games += x.games; t.puzzles += x.puzzles; t.fixed += x.fixed; }
  return t;
}
