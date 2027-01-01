import type { Pick } from '../core/picks.ts';
import { useApp } from './ctx.tsx';

/** Why the coach picked a lesson, in words. */
export function usePickReason(): (p: Pick) => string {
  const { tr } = useApp();
  return ({ why }) => why.key === 'weak' || why.key === 'again' ? tr('ui.picks.' + why.key, { n: why.n, of: why.of, text: tr('review.weak.' + why.weak) })
    : why.key === 'part' ? tr('ui.picks.part', { part: tr('ui.stages.' + why.part), pct: why.pct })
    : tr('ui.picks.' + why.key);
}
