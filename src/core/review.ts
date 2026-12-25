// The game review: marks, accuracy, key moments, where to improve and why, from the saved game and its engine lines. Pure logic.
import { Chess } from 'chess.js';
import { explain, factText, spokenMove, words } from './explain.ts';
import { facts, goodFacts, PRIORITY, type FactId } from './facts.ts';
import { t } from '../content/i18n/index.ts';
import { judge, phase, SLIP_LOSS, toSan, uciMove, win } from './judge.ts';
import type { Attempt, Color, GamePhase, GameRecord, Lang, Line } from './types.ts';

export type Mark = 'great' | 'good' | 'ok' | 'inaccuracy' | 'mistake' | 'blunder';

/** Losses of win chance from which a move is no longer good, no longer ok, and a blunder. */
const OK_LOSS = 3, INACCURACY_LOSS = 7, BLUNDER_LOSS = 25;

export function markOf(loss: number, great: boolean): Mark {
  if (great && loss < SLIP_LOSS) return 'great';
  if (loss < OK_LOSS) return 'good';
  if (loss < INACCURACY_LOSS) return 'ok';
  if (loss < SLIP_LOSS) return 'inaccuracy';
  return loss < BLUNDER_LOSS ? 'mistake' : 'blunder';
}

/** Score 0..100 of one move from the win chance it lost. */
export const moveAccuracy = (loss: number): number => Math.round(100 * Math.exp(-loss / 25));

export interface ReviewMove {
  ply: number; color: Color; san: string; uci: string;
  /** null until the positions before and after are analysed. */
  mark: Mark | null; loss: number | null;
  best: { uci: string; san: string } | null;
  /** The child's first try here, which the coach took back. */
  attempt?: { san: string; uci: string; mark: Mark | null; loss: number | null };
}
export interface PlayerSummary { accuracy: number | null; phases: Partial<Record<GamePhase, number>>; moments: number[]; weakness: FactId | null; theme: string | null }
export interface Review { moves: ReviewMove[]; fens: string[]; players: Partial<Record<Color, PlayerSummary>>; done: number; total: number }

function replay(r: GameRecord) {
  const g = new Chess();
  // A game from another start needs it in the PGN; add the headers when the PGN has none.
  g.loadPgn(r.start && !r.pgn.includes('[FEN ') ? `[SetUp "1"]\n[FEN "${r.start}"]\n\n${r.pgn}` : r.pgn);
  const history = g.history({ verbose: true });
  const fens = [history[0]?.before ?? r.start ?? g.fen(), ...history.map(m => m.after)];
  return { history, fens };
}

/** The first attempt at each played position. */
function attemptsOf(r: GameRecord, plies: number): Map<number, Attempt> {
  const out = new Map<number, Attempt>();
  for (const a of r.attempts) if (a.ply < plies && !out.has(a.ply)) out.set(a.ply, a);
  return out;
}

const after = (fen: string, uci: string): string => new Chess(fen).move(uciMove(uci)).after;

/** Every position the review needs the engine for: `p<i>` on the played line, `a<ply>` after an attempt. */
export function positionsToAnalyse(r: GameRecord): { key: string; fen: string }[] {
  const { fens } = replay(r);
  return [
    ...fens.map((fen, i) => ({ key: `p${i}`, fen })),
    ...[...attemptsOf(r, fens.length - 1).values()].map(a => ({ key: `a${a.ply}`, fen: after(fens[a.ply]!, a.uci) }))
  ];
}

/**
 * The loss of one move; null until both positions are analysed.
 * `reply` is null when the game ended with the move: no lines to judge it by.
 */
function assess(before: Line[] | null | undefined, uci: string, reply: Line[] | null | undefined, fenAfter: string) {
  if (!before || reply === undefined) return null;
  const j = judge(before, uci, reply);
  // judge() takes a missing reply as "nothing lost", which is right for checkmate but not for a draw.
  const loss = reply === null && !new Chess(fenAfter).isCheckmate() ? Math.max(0, j.best - 50) : j.loss;
  return { loss, mark: markOf(loss, j.kind === 'great') };
}

/** The win chance of `color` in a position with these engine lines; undefined until it is analysed. */
export function winFor(color: Color, fen: string, lines: Line[] | null | undefined): number | undefined {
  if (lines === undefined) return undefined;
  const turn = fen.split(' ')[1];
  const top = lines?.[0];
  const w = top ? win(top) : new Chess(fen).isCheckmate() ? 0 : 50;
  return turn === color ? w : 100 - w;
}

/** A move as it counts for the player: the first attempt where there is one. */
interface Counted { ply: number; uci: string; mark: Mark; loss: number; reply: Line[] | null; taken: boolean }

const THEMES: Partial<Record<FactId, string>> = {
  hangs: 'hangingPiece', allowsFork: 'fork', missesFork: 'fork', missesPin: 'pin', breaksPin: 'pin', allowsMate: 'mateIn1',
  missesMate: 'mateIn2', backRankWeak: 'backRankMate'
};

const ENDGAME_FACTS: FactId[] = ['kingInactiveInEndgame', 'losesOpposition', 'passedPawn'];
const hasRook = (fen: string) => /r/i.test(fen.split(' ')[0]!);

/** The puzzle theme that practises a fact, if we have one. `fen` is where it happened: it tells rook endings from pawn endings. */
export function themeFor(id: FactId, fen?: string): string | null {
  if (ENDGAME_FACTS.includes(id)) return fen && hasRook(fen) ? 'rookEndgame' : 'pawnEndgame';
  return THEMES[id] ?? null;
}

/** Facts that describe the position, not what the player did wrong. */
const NOT_A_WEAKNESS: FactId[] = ['threat', 'bestMove', 'worstPiece'];

const mean = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) / xs.length);

/** The most frequent fact across the mistakes, with the positions where it was found. */
function weaknessOf(moves: Counted[], fens: string[], evals: (Line[] | null | undefined)[]): { id: FactId; fens: string[] } | null {
  const found = new Map<FactId, string[]>();
  for (const m of moves.filter(m => m.loss >= SLIP_LOSS)) {
    for (const f of facts({ fen: fens[m.ply]!, move: m.uci, before: evals[m.ply]!, after: m.reply, ply: m.ply })) {
      if (!NOT_A_WEAKNESS.includes(f.id)) found.set(f.id, [...(found.get(f.id) ?? []), fens[m.ply]!]);
    }
  }
  const top = [...found].sort(([a, x], [b, y]) => y.length - x.length || PRIORITY[b] - PRIORITY[a])[0];
  return top ? { id: top[0], fens: top[1] } : null;
}

/** The worst move, the turning point and a good move: plies in game order. */
function momentsOf(color: Color, moves: Counted[], fens: string[], evals: (Line[] | null | undefined)[]): number[] {
  const wins = fens.map((fen, i) => winFor(color, fen, evals[i]));
  const worst = moves.filter(m => m.loss >= INACCURACY_LOSS).sort((a, b) => b.loss - a.loss)[0];

  // The move from the last position where the player was not behind. It must have lost something itself: the two positions
  // are separate searches, so the evaluation can drift past 50 on a fine move. A taken-back move did not turn the game.
  const turning = moves.find(m => !m.taken && m.loss >= INACCURACY_LOSS
    && (wins[m.ply] ?? 0) >= 50 && wins.slice(m.ply + 1).every(w => w !== undefined && w < 50));

  const hardest = (mark: Mark) => moves.filter(m => m.mark === mark).sort((a, b) => wins[a.ply]! - wins[b.ply]!)[0];
  const good = hardest('good');
  const best = hardest('great') ?? (good && wins[good.ply]! < 40 ? good : undefined);

  const plies = [worst, turning, best].flatMap(m => (m ? [m.ply] : []));
  return [...new Set(plies)].sort((a, b) => a - b);
}

/** Moments and the weakness wait for the `complete` analysis: they are slow to find and would change as it goes on. */
function summarise(color: Color, moves: Counted[], fens: string[], evals: (Line[] | null | undefined)[], complete: boolean): PlayerSummary {
  const byPhase: Partial<Record<GamePhase, number[]>> = {};
  const scores = moves.map(m => moveAccuracy(m.loss));
  moves.forEach((m, i) => (byPhase[phase(fens[m.ply]!, m.ply)] ??= []).push(scores[i]!));
  const phases: PlayerSummary['phases'] = {};
  for (const [p, xs] of Object.entries(byPhase) as [GamePhase, number[]][]) if (xs.length >= 3) phases[p] = mean(xs);
  const weakness = complete ? weaknessOf(moves, fens, evals) : null;
  return {
    accuracy: scores.length ? mean(scores) : null,
    phases,
    moments: complete ? momentsOf(color, moves, fens, evals) : [],
    weakness: weakness?.id ?? null,
    // One rook ending among them is enough to practise rook endings.
    theme: weakness ? themeFor(weakness.id, weakness.fens.find(hasRook)) : null
  };
}

export function buildReview(r: GameRecord): Review {
  const { history, fens } = replay(r);
  const evals: (Line[] | null | undefined)[] = fens.map((_, i) => r.evals?.[i]);
  const attempts = attemptsOf(r, history.length);
  const counted: Record<Color, Counted[]> = { w: [], b: [] };

  const moves = history.map((h, ply): ReviewMove => {
    const bestUci = evals[ply]?.[0]?.pv[0];
    const bestSan = bestUci ? toSan(fens[ply]!, [bestUci])[0] : undefined;
    const played = assess(evals[ply], h.lan, evals[ply + 1], h.after);
    const move: ReviewMove = {
      ply, color: h.color, san: h.san, uci: h.lan, mark: played?.mark ?? null, loss: played?.loss ?? null,
      best: bestUci && bestSan ? { uci: bestUci, san: bestSan } : null
    };
    const a = attempts.get(ply);
    const tried = a && assess(evals[ply], a.uci, a.after, after(fens[ply]!, a.uci));
    if (a) move.attempt = { san: a.san, uci: a.uci, mark: tried?.mark ?? null, loss: tried?.loss ?? null };

    const counts = a ? tried : played;
    if (counts) counted[h.color].push({ ply, uci: a?.uci ?? h.lan, ...counts, reply: (a ? a.after : evals[ply + 1])!, taken: !!a });
    return move;
  });

  const needed = [...evals, ...[...attempts.values()].map(a => a.after)];
  const done = needed.filter(e => e !== undefined).length, total = needed.length;
  const players: Review['players'] = {};
  for (const c of r.side ? [r.side] : (['w', 'b'] as const)) players[c] = summarise(c, counted[c], fens, evals, done === total);
  return { moves, fens, players, done, total };
}

/** The players' accuracy from a review, as it is stored on the record. */
export const accuraciesOf = ({ players }: Review): NonNullable<GameRecord['accuracy']> =>
  Object.fromEntries(Object.entries(players).map(([color, p]) => [color, p.accuracy]));

/**
 * The players' accuracy; null until the game is fully analysed. A record from before it was stored has it worked out
 * once and put on the record, which is saved with the next save.
 */
export function accuracyOf(g: GameRecord): GameRecord['accuracy'] | null {
  if (g.accuracy) return g.accuracy;
  if (!g.evals) return null;
  const review = buildReview(g);
  return review.done === review.total ? (g.accuracy = accuraciesOf(review)) : null;
}

const GOOD_MARKS: Mark[] = ['great', 'good', 'ok'];

/**
 * Why the move at `ply` got its mark, in the mover's view; '' until it is analysed.
 * `attempt` asks about the child's taken-back first try there, when there was one.
 */
export function whyText(r: GameRecord, rv: Review, ply: number, lang: Lang, attempt = false): string {
  const move = rv.moves[ply];
  if (!move) return '';
  const tried = attempt ? attemptsOf(r, rv.moves.length).get(ply) : undefined;
  const { mark } = tried ? move.attempt! : move;
  if (mark === null) return '';
  // A move with a mark has lines before it.
  const before = r.evals![ply]!;
  const after = (tried ? tried.after : r.evals![ply + 1]) ?? null;
  const last = rv.moves[ply - 1];
  const prev = last && { fen: rv.fens[ply - 1]!, move: last.uci };
  const input = { fen: rv.fens[ply]!, move: tried?.uci ?? move.uci, before, after, ply, prev };

  if (GOOD_MARKS.includes(mark)) {
    const praise = goodFacts(input)[0];
    return praise ? factText(praise, lang, 'say') : t(lang, 'review.goodMove');
  }
  // The engine's reply and its preferred move are not reasons.
  const { fact, text } = explain(facts(input), lang, 'say', 'bestMove', ['threat', 'bestMove']);
  if (!fact) return t(lang, 'review.noReason', { best: move.best ? spokenMove(move.best.san, lang) : '' });
  // The coach's wordings speak to the child about the child's move; any other move is told in the third person.
  return move.color === r.side ? text : t(lang, `review.side.${fact.id}`, words(fact.vars, lang));
}

/** How much the child's accuracy rose since the previous fully analysed game they played; null when it did not. */
export function accuracyGain(games: GameRecord[], id: string): number | null {
  const accuracy = (g: GameRecord): number | null => (g.side ? accuracyOf(g)?.[g.side] ?? null : null);
  const i = games.findIndex(g => g.id === id);
  const now = i < 0 ? null : accuracy(games[i]!);
  if (now === null) return null;
  // Newest first, so the earlier games follow.
  for (const g of games.slice(i + 1)) {
    const before = accuracy(g);
    if (before !== null) return now > before ? now - before : null;
  }
  return null;
}
