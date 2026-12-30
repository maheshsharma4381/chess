// Learner progress on the device (PRD 5, 11.1): lesson order and stars, saved mistakes that come back
// after 1, 3, 7 and 21 days, day log, streak, week and strength per part of the game.
import type { AppState, Color, GamePhase, Slip, Stage } from './types.ts';
import { STAGES, lessonsIn } from './lessons.ts';

const GAP = [0, 1, 3, 7, 21];
const MAX_SLIPS = 60;

/** Local day number (days since 1970 in the device's time zone). */
export const today = (d = new Date()): number => Math.floor((d.getTime() - d.getTimezoneOffset() * 6e4) / 864e5);

export const fresh = (): AppState => ({
  ready: false, greeted: false, lang: 'hi', start: 0, level: 1, talk: 'normal', captions: false, rate: 1, voiceName: '', adapt: true,
  wood: 'green', set: 'matte', look: 1, done: {}, slips: [], log: {}, skill: {}, game: null, games: [],
  puzzles: { rating: 800, solved: 0, tried: 0, seen: [] },
  rating: { value: 400, games: 0, history: [] }, xp: 0, badges: {}, wins: [0, 0, 0, 0],
  board3d: true, sounds: true, noHelp: false, tips: [], rush: { best: 0, runs: 0 }
});

/**
 * Make `into` exactly `x`, in place (the Session holds the object). Object.assign alone would leave fields
 * `x` does not have, such as another child's games record.
 */
export function replaceState(into: AppState, x: AppState): void {
  for (const k of Object.keys(into)) if (!(k in x)) delete (into as unknown as Record<string, unknown>)[k];
  Object.assign(into, x);
}

/** "Start again": a fresh state; only the coach-card id stays, so the coach's class does not get a second row. */
export const erased = (s: AppState): AppState => s.cardId ? { ...fresh(), cardId: s.cardId } : fresh();

/** Rebuild a state from anything saved earlier, keeping defaults for missing fields. */
export function restore(saved: unknown): AppState {
  const base = fresh();
  if (!saved || typeof saved !== 'object') return base;
  const s = { ...(saved as Partial<AppState>) };
  // Profiles from before the matte set still on the old untouched default look move to the new one, once.
  if (s.look === undefined && s.set === 'chessnut' && s.wood === 'walnut') { s.set = 'matte'; s.wood = 'green'; }
  return { ...base, ...s, puzzles: { ...base.puzzles, ...(s.puzzles || {}) }, rating: { ...base.rating, ...(s.rating || {}) }, rush: { ...base.rush, ...(s.rush || {}) } };
}

/** The parts in the learner's order: from where they start, then the earlier ones, with the basics last. */
export const stagesFor = (s: AppState): Stage[] =>
  s.start ? [...STAGES.slice(s.start), ...STAGES.slice(1, s.start), STAGES[0]!] : STAGES;
/** The lessons that come as classes. Someone who starts after the basics knows how the pieces move, so those are left out. */
export const order = (s: AppState): string[] => (s.start ? stagesFor(s).slice(0, -1) : STAGES).flatMap(lessonsIn);
export const nextLesson = (s: AppState): string | null => order(s).find(k => !s.done[k]) ?? null;

const day = (s: AppState, d: number) => (s.log[d] ??= { lessons: 0, games: 0, fixed: 0, moves: 0 });

export const starsFor = (slips: number): number => (slips === 0 ? 3 : slips < 3 ? 2 : 1);

export function finishLesson(s: AppState, id: string, slips: number, d = today()): number {
  const stars = starsFor(slips);
  s.done[id] = Math.max(s.done[id] || 0, stars);
  day(s, d).lessons++;
  return stars;
}

export function countGame(s: AppState, d = today()): void { day(s, d).games++; }
export function finishGame(s: AppState, d = today()): void { s.game = null; countGame(s, d); }

export function countMove(s: AppState, p: GamePhase, slip: boolean, d = today()): void {
  const k = (s.skill[p] ??= { moves: 0, slips: 0 });
  k.moves++;
  if (slip) k.slips++;
  day(s, d).moves++;
}

export function countPuzzle(s: AppState, d = today(), solved = false): void {
  const l = day(s, d); l.puzzles = (l.puzzles || 0) + 1;
  if (solved) l.solved = (l.solved || 0) + 1;
}

/** A finished game level, round or boss attempt from खेल का मैदान: it keeps the day active, and is not a lesson, game or puzzle. */
export function countFun(s: AppState, d = today()): void { const l = day(s, d); l.fun = (l.fun || 0) + 1; }

/** One of the learner's own moves in a game against the coach. */
export function countPlayed(s: AppState, d = today()): void { const l = day(s, d); l.played = (l.played || 0) + 1; }

/** Save a mistake; the same position comes back after 1, 3, 7 and 21 days. */
export function addSlip(s: AppState, x: Pick<Slip, 'fen' | 'played' | 'best'>, d = today()): void {
  const old = s.slips.find(m => m.fen === x.fen);
  if (old) { old.box = 0; old.due = d; old.played = x.played; old.best = x.best; }
  else s.slips.push({ fen: x.fen, played: x.played, best: x.best, box: 0, due: d });
  while (s.slips.length > MAX_SLIPS) s.slips.shift();
}

export const due = (s: AppState, d = today()): Slip[] => s.slips.filter(m => m.due <= d);

/** A right answer moves the slip to the next box; a wrong one sends it back to the start. Five right answers retire it. */
export function grade(s: AppState, fen: string, ok: boolean, d = today()): void {
  const m = s.slips.find(x => x.fen === fen);
  if (!m) return;
  m.box = ok ? m.box + 1 : 0;
  m.due = d + (ok ? GAP[Math.min(m.box, 4)]! : 1);
  if (ok) day(s, d).fixed++;
  if (m.box > 4) { s.slips.splice(s.slips.indexOf(m), 1); s.kept = (s.kept || 0) + 1; }
}

export function streak(s: AppState, d = today()): number {
  let n = 0;
  if (!s.log[d]) d--;
  while (s.log[d]) { n++; d--; }
  return n;
}

export interface Week { days: { d: number; lessons: number; games: number; fixed: number; moves: number }[]; active: number; lessons: number; games: number; fixed: number }

export function week(s: AppState, d = today()): Week {
  const days = Array.from({ length: 7 }, (_, i) => {
    const k = d - 6 + i, l = s.log[k];
    return { d: k, lessons: l?.lessons || 0, games: l?.games || 0, fixed: l?.fixed || 0, moves: l?.moves || 0 };
  });
  const sum = (k: 'lessons' | 'games' | 'fixed') => days.reduce((a, x) => a + x[k], 0);
  return { days, active: days.filter(x => s.log[x.d]).length, lessons: sum('lessons'), games: sum('games'), fixed: sum('fixed') };
}

/** Share of good moves in one part of the game, shown only after 5 moves (PRD 6.8). */
export const strength = (s: AppState, p: GamePhase): number | null => {
  const k = s.skill[p];
  return k && k.moves >= 5 ? Math.round(100 * (1 - k.slips / k.moves)) : null;
};

export const saveGame = (s: AppState, pgn: string, side: Color, fen?: string): void => { s.game = fen ? { pgn, side, fen } : { pgn, side }; };
