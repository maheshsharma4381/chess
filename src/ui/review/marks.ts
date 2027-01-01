// The marks as the review shows them: the usual chess symbols; the colours are in styles.css.
import type { Mark } from '../../core/review.ts';

export const SYMBOLS: Record<Mark, string> = { great: '!', best: '★', good: '✓', ok: '○', inaccuracy: '?!', mistake: '?', blunder: '??' };
