// "See what happens": the engine's line played move by move on the review board.
import { useEffect, useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import { uciMove } from '../../core/judge.ts';
import type { Ahead } from '../../core/why.ts';
import type { Color } from '../../core/types.ts';

export interface AheadStep { fen: string; uci: string; san: string; color: Color; bad: boolean }

/** Long enough to read the move and see it on the board. */
const STEP_MS = 1600;

/** The position after each move of a line. */
export function stepsOf(line: Ahead): AheadStep[] {
  const g = new Chess(line.fen);
  return line.moves.map(uci => { const m = g.move(uciMove(uci)); return { fen: m.after, uci, san: m.san, color: m.color, bad: line.bad }; });
}

/** Plays a line and stays on its last move, until stop() or until `shown`, the move under review, changes. */
export function useAhead(shown: unknown) {
  const [line, setLine] = useState<Ahead | null>(null);
  const [at, setAt] = useState(0);
  const steps = useMemo(() => (line ? stepsOf(line) : []), [line]);
  useEffect(() => { setLine(null); }, [shown]);
  useEffect(() => {
    if (at >= steps.length - 1) return;
    const h = setTimeout(() => setAt(at + 1), STEP_MS);
    return () => clearTimeout(h);
  }, [at, steps]);
  return { now: steps[at] ?? null, play: (l: Ahead) => { setAt(0); setLine(l); }, stop: () => setLine(null) };
}
