// The six marks as the review shows them: our own symbols; the colours are in styles.css.
import type { Mark } from '../../core/review.ts';

export const SYMBOLS: Record<Mark, string> = { great: '✦', good: '✓', ok: '○', inaccuracy: '△', mistake: '✕', blunder: '✕✕' };
