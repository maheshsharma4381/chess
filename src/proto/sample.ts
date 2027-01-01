// PROTOTYPE only: a learner with some progress, a class and its students, so that every page has something to show.
import type { AppState, GameRecord, Lang } from '../core/types.ts';
import { fresh, today } from '../core/srs.ts';
import { buildSummary } from '../core/summary.ts';
import { LEVELS } from '../core/levels.ts';
import { raw } from '../content/i18n/index.ts';
import type { Avatar, Profile } from '../data/store.ts';
import GAMES from './games.json' with { type: 'json' };

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
export const LOSS = '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. O-O Nf6 5. d3 d6 6. Bg5 h6 7. Bh4 Bg4 8. c3 Qd7 9. Nbd2 Nh5 10. h3 Bxh3 11. gxh3 Qxh3 12. Nh2 Nf4 13. Bg3 Qg2#';
export const WIN = '1. e4 e5 2. Nf3 d6 3. Bc4 Bg4 4. Nc3 g6 5. Nxe5 Bxd1 6. Bxf7+ Ke7 7. Nd5#';
const games = (d: number): GameRecord[] => {
  const kept = GAMES as unknown as GameRecord[];
  if (kept.length) return clone(kept).map((g, i) => ({ ...g, date: d - i, at: Date.now() - i * 864e5 - 36e5 }));
  return [
    { id: 'g-loss', date: d, pgn: LOSS, side: 'w', opp: 1, result: 'b', attempts: [], at: Date.now() - 36e5 },
    { id: 'g-win', date: d - 1, pgn: WIN, side: 'w', opp: 1, result: 'w', attempts: [], at: Date.now() - 9e7 }
  ];
};

export function learner(lang: Lang, theme: 'dark' | 'light'): AppState {
  const d = today(), s = fresh();
  const done = Object.fromEntries([...LEVELS[0]!, ...LEVELS[1]!, 'fork', 'pin'].map((id, i) => [id, i % 4 === 3 ? 2 : 3]));
  return {
    ...s, ready: true, greeted: true, lang, theme, board3d: false, sounds: true, start: 0, level: 1, tips: ['speak'], done,
    log: Object.fromEntries([0, 1, 2, 3, 5].map(i => [d - i, { lessons: i % 2 ? 1 : 2, games: 1, fixed: i ? 2 : 0, moves: [14, 32, 21, 40, 0, 26][i]!, puzzles: 6, solved: 5, played: 20 }])),
    skill: { opening: { moves: 64, slips: 9 }, middlegame: { moves: 88, slips: 24 }, endgame: { moves: 30, slips: 5 } },
    games: games(d), slips: [
      { fen: 'r3k2r/pppq1pp1/2np3p/2b1p2n/2B1P1bB/2PP1N2/PP1N1PPP/R2Q1RK1 w kq - 3 10', played: ['h2', 'h3'], best: ['h4', 'g3'], box: 1, due: d },
      { fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3', played: ['h7', 'h6'], best: ['g8', 'f6'], box: 2, due: d },
      { fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', played: ['d2', 'd3'], best: ['h5', 'f7'], box: 3, due: d + 3 }
    ],
    puzzles: { rating: 912, solved: 46, tried: 61, seen: [] },
    rating: { value: 640, games: 7, history: [520, 548, 531, 575, 602, 588, 640].map((r, i) => ({ d: d - 7 + i, r })) },
    exams: { 1: { best: 6, at: Date.now() - 5e8 }, 2: { best: 5, at: Date.now() - 2e8 } }, xp: 460, badges: { firstLesson: d - 9, basics: d - 3, firstWin: d - 5, puzzles10: d - 4 }, wins: [2, 1, 0, 0], rush: { best: 9, runs: 4 },
    ladder: { won: [d - 4], last: 'wlw', n: 8 }, fun: { stars: { 'stars:r:1': 3, 'stars:r:2': 2, 'stars:n:1': 3 }, pawns: 1, capture: 7, king: 2, boss: { basics: d - 2 } },
    proof: { rook: Date.now() - 4e8, bishop: Date.now() - 4e8, checkmate: Date.now() - 2e8, fork: Date.now() - 1e8 }, tally: { theme: { fork: 6 }, lessonAt: {}, coachGames: 7 }
  };
}

export const ME = 'u:player@example.com', COACH = 'u:coach@example.com';
const looks: Avatar[] = [{ piece: 'n', colour: 'gold' }, { piece: 'q', colour: 'purple' }, { piece: 'r', colour: 'green' }, { piece: 'b', colour: 'red' }, { piece: 'k', colour: 'blue' }];
export const nameOf = (lang: Lang, i: number) => raw<string[]>(lang, 'ui.funNames')[i]!;
export const profile = (lang: Lang, owner?: string): Profile => ({ id: 'p-me', name: nameOf(lang, 0), avatar: looks[0]!, ...(owner && { owner }) });

/** The pretend server's rows (cloud/fake.ts): one class, its coach, five students, homework. */
export function serverRows(lang: Lang, own: AppState): string {
  const d = today(), now = Date.now(), base = learner(lang, 'dark');
  const weaker = { ...clone(base), log: { [d - 9]: base.log[d]! }, puzzles: { ...base.puzzles, rating: 700 }, games: [] }, strong = { ...clone(base), puzzles: { ...base.puzzles, rating: 1180 }, rating: { ...base.rating, value: 905 } };
  const ids = ['p-me', 's-2', 's-3', 's-4', 's-5'], states = [own, strong, weaker, base, strong];
  const cls = { id: 'class-1', owner: COACH, name: lang === 'hi' ? 'रविवार की क्लास' : 'Sunday class', coachName: lang === 'hi' ? 'अमित सर' : 'Amit sir', code: 'K7MQ4', created: now - 9e8, archived: false };
  const hw = (id: string, kind: string, target: string, count: number, due: number) => ({ id, classId: cls.id, profileId: null, kind, target, count, due, given: now - 864e5 });
  return JSON.stringify({
    consents: [ME, COACH].map(user => ({ user, kind: 'adult_terms', version: 1, at: now })),
    profiles: Object.fromEntries(ids.map((id, i) => [id, { owner: i ? `u:s${i}@example.com` : ME, nickname: nameOf(lang, i), avatar: looks[i], state: states[i], updatedAt: states[i]!.updated ?? now - 6e4 }])),
    classes: { [cls.id]: cls }, members: Object.fromEntries(ids.map((id, i) => [id, { classId: cls.id, joined: now - 8e8 + i }])),
    stats: Object.fromEntries(ids.map((id, i) => [id, { summary: buildSummary(states[i]!), updatedAt: now }])),
    homework: { h1: hw('h1', 'puzzles', 'fork', 10, d + 2), h2: { ...hw('h2', 'lesson', 'pin', 1, d + 4), profileId: 's-2' } },
    progress: { 'h1:p-me': { done: 4, total: 10 }, 'h1:s-2': { done: 10, total: 10 }, 'h1:s-4': { done: 7, total: 10 }, 'h2:s-2': { done: 1, total: 1 } },
    nudges: {}, passwords: { 'player@example.com': 'sample-only', 'coach@example.com': 'sample-only' }
  });
}
