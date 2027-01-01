// The game as one strip that scrolls sideways, the present move kept in view. Where the coach took a move back, a marker
// opens that first try.
import { useEffect, useRef } from 'react';
import type { Review } from '../../core/review.ts';
import { useApp } from '../ctx.tsx';
import { SYMBOLS } from './marks.ts';

interface Props { review: Review; at: number; onMove(ply: number): void; onAttempt(ply: number): void }

export function MoveList({ review, at, onMove, onAttempt }: Props) {
  const { tr } = useApp();
  const strip = useRef<HTMLOListElement>(null);
  // Only the strip moves, never the page.
  useEffect(() => {
    const box = strip.current, now = box?.querySelector<HTMLElement>('[aria-current]');
    if (box) box.scrollLeft = now ? now.offsetLeft - box.offsetLeft - (box.clientWidth - now.offsetWidth) / 2 : 0;
  }, [at]);
  return (
    <ol className="movelist" ref={strip} aria-label={tr('review.moves')}>
      {review.moves.map((m, i) => {
        // Numbers come from the positions, as a game may start in the middle and with Black to move.
        const n = review.fens[m.ply]!.split(' ')[5]!, number = m.color === 'w' ? `${n}.` : i === 0 ? `${n}…` : '';
        const mark = m.mark && tr('review.marks.' + m.mark);
        return (
          <li key={m.ply}>
            {number && <span aria-hidden="true">{number}</span>}
            <button className="move" data-mark={m.mark ?? undefined} aria-current={at === m.ply + 1 ? 'step' : undefined} onClick={() => onMove(m.ply)}
              aria-label={[`${n}. ${tr(m.color === 'w' ? 'review.white' : 'review.black')} ${m.san}`, mark].filter(Boolean).join(', ')}>
              {m.san}{m.mark && <span className="mark" aria-hidden="true">{SYMBOLS[m.mark]}</span>}
            </button>
            {m.attempt && <button className="stop" onClick={() => onAttempt(m.ply)}>{tr('review.stopped')}</button>}
          </li>
        );
      })}
    </ol>
  );
}
