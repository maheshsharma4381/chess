// What a coach sees of a student in the online class (spec 2026-12-27 login and coach, section 6).
// A small summary built from the saved state; the coach never reads the state itself.
import type { AppState, GamePhase, GameRecord } from './types.ts';
import type { FactId } from './facts.ts';
import { strength, today } from './srs.ts';
import { weekWeakness, type Parts } from './card.ts';

export interface DaySum { d: number; lessons: number; games: number; puzzles: number; fixed: number; active: boolean }
export interface GameLine { date: number; opp: GameRecord['opp']; ladder?: number; result: 'win' | 'loss' | 'draw'; acc: number | null }
export interface Summary { v: 1; days: DaySum[]; rating: number | null; games: number; puzzle: number; parts: Parts; weak: FactId | null; weakN: number; last: GameLine[]; lastActive: number | null }

/** The newest active day up to `d`, from the whole log. */
function lastActive(s: AppState, d: number): number | null {
  let best: number | null = null;
  for (const [k, l] of Object.entries(s.log)) {
    const day = Number(k);
    if (day <= d && (l.lessons || l.games || l.solved || l.fixed || l.fun) && (best === null || day > best)) best = day;
  }
  return best;
}

const PARTS: GamePhase[] = ['opening', 'middlegame', 'endgame'];

export function buildSummary(s: AppState, d = today()): Summary {
  const days: DaySum[] = Array.from({ length: 7 }, (_, i) => {
    const k = d - 6 + i, l = s.log[k];
    const x = { d: k, lessons: l?.lessons || 0, games: l?.games || 0, puzzles: l?.solved || 0, fixed: l?.fixed || 0 };
    return { ...x, active: x.lessons + x.games + x.puzzles + x.fixed + (l?.fun || 0) > 0 };
  });
  const last: GameLine[] = s.games.filter(g => g.opp !== 'friend' && g.side).slice(0, 5).map(g => ({
    date: g.date, opp: g.opp, ...(g.ladder !== undefined && { ladder: g.ladder }),
    result: g.result === 'draw' ? 'draw' : g.result === g.side ? 'win' : 'loss',
    acc: g.accuracy?.[g.side!] ?? null
  }));
  const w = weekWeakness(s, d);
  return {
    v: 1, days, rating: s.rating.games > 0 ? Math.round(s.rating.value) : null, games: s.rating.games,
    puzzle: Math.round(s.puzzles.rating), parts: PARTS.map(p => strength(s, p)) as Parts,
    weak: w?.weak ?? null, weakN: w?.weakN ?? 0, last,
    lastActive: lastActive(s, d)
  };
}
