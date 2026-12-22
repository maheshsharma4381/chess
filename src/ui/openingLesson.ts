import { LESSONS } from '../core/lessons.ts';

/** Openings that have a written lesson (PRD 6.7): the lesson whose line starts with the opening's moves. */
export function lessonFor(moves: string[]): string | null {
  let best: string | null = null, len = 0;
  for (const l of Object.values(LESSONS)) {
    if (!l.line || l.stage !== 'opening') continue;
    const n = Math.min(l.line.length, moves.length);
    if (n >= 3 && l.line.slice(0, n).every((m, i) => m === moves[i]!.replace(/[+#]/g, '')) && n > len) { best = l.id; len = n; }
  }
  return best;
}

