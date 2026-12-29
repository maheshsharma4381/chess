// Runs the engine over a finished game for its review, on the phone. It keeps what it finished, so a later run goes on
// from there. No React and no browser calls; the engine comes in as an argument.
import { Chess } from 'chess.js';
import { accuraciesOf, buildReview, positionsToAnalyse, type Review } from '../core/review.ts';
import { uciMove } from '../core/judge.ts';
import { addSlip } from '../core/srs.ts';
import type { AppState, GameRecord, Line, Square } from '../core/types.ts';
import type { Engine } from '../engine/engine.ts';

export interface RunOptions { ms?: number; onProgress?(done: number, total: number): void; save(): void; state: AppState; cancelled(): boolean }

export const ANALYSE_MS = 150;
const SAVE_EVERY = 10;
const REBUILD_EVERY = 5;

/** Building a review is slow on a cheap phone, so while the analysis runs the screen does it only now and then. */
export const rebuildAt = (done: number, total: number): boolean => done === total || done % REBUILD_EVERY === 0;

/** Only what the review reads: two lines, the first to 6 moves and the second to 1, to keep saved games small. */
const trim = (lines: Line[]): Line[] => lines.slice(0, 2).map((l, i) => ({ ...l, pv: l.pv.slice(0, i ? 1 : 6) }));

/** The keys of the positions where the game is over. The moves are replayed, as a repetition does not show in a FEN. */
function gameOverKeys({ fens, moves }: Review): Set<string> {
  const g = new Chess(fens[0]), over = new Set<string>();
  fens.forEach((_, i) => {
    if (g.isGameOver()) over.add(`p${i}`);
    const m = moves[i];
    if (!m) return;
    if (m.attempt) {
      g.move(uciMove(m.attempt.uci));
      if (g.isGameOver()) over.add(`a${i}`);
      g.undo();
    }
    g.move(uciMove(m.uci));
  });
  return over;
}

const squares = (uci: string): [Square, Square] => [uci.slice(0, 2), uci.slice(2, 4)];

/**
 * The child's mistakes of a fully analysed coach game go to "My mistakes"; the first attempt counts where there is one.
 * A position already there is left as it is: the child may have fixed it since the game.
 */
function addReviewSlips(r: GameRecord, { moves, fens }: Review, state: AppState): void {
  if (!r.side || r.slipsAdded) return;
  for (const m of moves) {
    const { mark, uci } = m.attempt ?? m;
    if (m.color !== r.side || (mark !== 'mistake' && mark !== 'blunder') || !m.best) continue;
    if (state.slips.some(s => s.fen === fens[m.ply])) continue;
    addSlip(state, { fen: fens[m.ply]!, played: squares(uci), best: squares(m.best.uci) });
  }
  r.slipsAdded = true;
}

const turns = new WeakMap<GameRecord, Promise<void>>();
/** One run at a time on a record: a new one waits until the last one, cancelled or not, has let go. */
export function inTurn(r: GameRecord, run: () => Promise<void>): Promise<void> {
  const next = (turns.get(r) ?? Promise.resolve()).catch(() => { /* reported by whoever started it */ }).then(run);
  turns.set(r, next);
  return next;
}

/** Fills r.evals and attempts' after lines, skipping what is already there. Resolves when done or cancelled. */
export async function analyseGame(engine: Engine, r: GameRecord, o: RunOptions): Promise<void> {
  const needed = positionsToAnalyse(r);
  const review = buildReview(r);
  const over = gameOverKeys(review);
  let done = review.done;
  let unsaved = 0;
  try {
    // Game positions come first and in order, so evals never gets a hole: JSON would save one as null, "game over".
    for (const { key, fen } of needed) {
      const ply = Number(key.slice(1));
      const attempt = key.startsWith('a') ? r.attempts.find(a => a.ply === ply)! : null;
      if ((attempt ? attempt.after : r.evals?.[ply]) !== undefined) continue;
      if (o.cancelled()) return;
      let lines: Line[] | null = null;
      if (!over.has(key)) {
        const found = await engine.analyse(fen, { lines: 2, ms: o.ms ?? ANALYSE_MS });
        // A search that was cancelled while it ran was cut short: its lines are too shallow to keep.
        if (o.cancelled()) return;
        if (!found.length) throw new Error(`analyseGame: no lines for ${fen}`);
        lines = trim(found);
      }
      if (attempt) attempt.after = lines;
      else (r.evals ??= [])[ply] = lines;
      o.onProgress?.(++done, needed.length);
      if (++unsaved % SAVE_EVERY === 0) o.save();
    }
    if (!o.cancelled()) {
      const full = buildReview(r);
      r.accuracy = accuraciesOf(full);
      addReviewSlips(r, full, o.state);
    }
  } finally {
    o.save();
  }
}
