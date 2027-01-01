// The coach's next lessons, chosen from the learner's own games (spec 2026-12-29 coach picks). Every reason is counted, never guessed.
import type { AppState, ClassState, GamePhase, GameRecord } from './types.ts';
import type { FactId } from './facts.ts';
import { LESSONS, LESSON_THEME } from './lessons.ts';
import { levelOf } from './levels.ts';
import { nextLesson, order, strength } from './srs.ts';
import { FACT_LESSON } from './coachClass.ts';
import { weakestPart, type Parts } from './card.ts';
import { buildReview } from './review.ts';

export type Why =
  | { key: 'today' }
  /** The main weakness of `n` of the last `of` analysed games; `again` when the lesson was done before them. */
  | { key: 'weak' | 'again'; weak: FactId; n: number; of: number }
  | { key: 'part'; part: GamePhase; pct: number }
  | { key: 'next' } | { key: 'practise' };
export interface Pick { id: string; why: Why }

/** The lesson for a weakness in the learner's games. The reviewing chess coach checks this table. */
export const WEAK_LESSON: Partial<Record<FactId, string>> = {
  ...FACT_LESSON, hangs: 'values', losesExchange: 'values', stalemateRisk: 'stalemate',
  undevelopedPieces: 'opera', movedTwiceInOpening: 'opera', earlyQueen: 'opera'
};
export const GAMES_N = 5, PICKS_N = 3;
/** A part this strong is not worth leaving the path for, even when it is the weakest. */
const STRONG = 85;
const DAY = 864e5;
const PARTS: GamePhase[] = ['opening', 'middlegame', 'endgame'];

/** The learner's fully analysed games against the coach, newest first. */
export const analysed = (s: AppState): GameRecord[] => s.games.filter(g => g.opp !== 'friend' && g.side && g.accuracy);

// Building a review is slow on a cheap phone, and an analysed game does not change.
const weakness = new WeakMap<GameRecord, FactId | null>();
function weakOf(g: GameRecord): FactId | null {
  let w = weakness.get(g);
  if (w === undefined) weakness.set(g, w = buildReview(g).players[g.side!]?.weakness ?? null);
  return w;
}

/** A game from before the time was kept counts from the start of its day, so a lesson done that day clears it. */
const playedAt = (g: GameRecord) => g.at ?? g.date * DAY;

/** How often this lesson's weakness was the main one in the recent games played since the lesson was last done or proven. */
function evidence(s: AppState, id: string): { weak: FactId; n: number; of: number; newest: boolean } | null {
  const since = Math.max(s.tally?.lessonAt[id] ?? 0, s.proof?.[id] ?? 0);
  const games = analysed(s).slice(0, GAMES_N).filter(g => playedAt(g) > since);
  const hits = games.map(weakOf).filter((w): w is FactId => !!w && WEAK_LESSON[w] === id);
  if (!hits.length) return null;
  const first = weakOf(games[0]!);
  return { weak: hits[0]!, n: hits.length, of: games.length, newest: !!first && WEAK_LESSON[first] === id };
}

/** Learnt for good: practised well (or three stars, where there are no puzzles), and the mistake has not come back. */
export function firm(s: AppState, id: string): boolean {
  if (!s.done[id]) return false;
  return (LESSON_THEME[id] ? !!s.proof?.[id] : s.done[id] === 3) && !evidence(s, id);
}

/** What to learn next, best first, each lesson once. Empty when everything on the path is firm. */
export function picks(s: AppState, n = PICKS_N): Pick[] {
  const out: Pick[] = [];
  const add = (id: string, why: Why) => { if (!out.some(p => p.id === id)) out.push({ id, why }); };
  const path = order(s), next = nextLesson(s);
  // Someone still learning the moves and the rules stays on the path: a fork means nothing before the knight.
  const at = next ? levelOf(next) : 0, beginner = at === 1 || at === 2;

  [...new Set(Object.values(WEAK_LESSON))]
    .filter(id => !beginner || (levelOf(id) <= 2 && (s.done[id] || at === 2)))
    .flatMap(id => { const e = evidence(s, id); return e && (e.n > 1 || e.newest) ? [{ id, ...e }] : []; })
    .sort((a, b) => b.n - a.n || Number(b.newest) - Number(a.newest))
    .forEach(({ id, weak, n, of }) => add(id, { key: s.done[id] ? 'again' : 'weak', weak, n, of }));

  if (!beginner) {
    const part = weakestPart(PARTS.map(p => strength(s, p)) as Parts), pct = part && strength(s, part);
    const id = part && path.find(x => LESSONS[x]!.stage === part && !s.done[x] && !out.some(p => p.id === x));
    if (id && pct !== null && pct < STRONG) add(id, { key: 'part', part, pct });
  }
  for (const id of path) if (!s.done[id]) add(id, { key: 'next' });
  if (out.length < n) {
    path.filter(id => s.done[id] && !firm(s, id)).sort((a, b) => s.done[a]! - s.done[b]!).forEach(id => add(id, { key: 'practise' }));
  }
  return out.slice(0, n);
}

/** Something other than the warm-up is done in this class, so its lesson stays. */
export const begun = (c: ClassState): boolean => c.done.some(k => k !== 'warm');

/** The picks as the page shows them: a class already begun comes first, whatever the games say since. */
export function shownPicks(s: AppState): Pick[] {
  const list = picks(s), c = s.cls;
  if (!c || c.end !== undefined || !begun(c) || !LESSONS[c.id]) return list;
  const mine = list.find(p => p.id === c.id) ?? { id: c.id, why: { key: 'today' as const } };
  return [mine, ...list.filter(p => p !== mine)].slice(0, PICKS_N);
}

/** Mean accuracy of the last 5 analysed games against the 5 before; null with fewer than 3 on either side. */
export function trend(s: AppState): { now: number; before: number } | null {
  const acc = analysed(s).map(g => g.accuracy![g.side!]).filter((x): x is number => typeof x === 'number');
  const a = acc.slice(0, GAMES_N), b = acc.slice(GAMES_N, 2 * GAMES_N);
  const mean = (x: number[]) => Math.round(x.reduce((p, q) => p + q, 0) / x.length);
  return b.length < 3 ? null : { now: mean(a), before: mean(b) };
}
