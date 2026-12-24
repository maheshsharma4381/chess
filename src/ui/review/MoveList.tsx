// The played line as numbered pairs. Each move shows its mark; where the coach took a move back, a marker opens that first try.
import type { Review, ReviewMove } from '../../core/review.ts';
import { useApp } from '../ctx.tsx';
import { SYMBOLS } from './marks.ts';

interface Props { review: Review; at: number; onMove(ply: number): void; onAttempt(ply: number): void }

export function MoveList({ review, at, onMove, onAttempt }: Props) {
  const { tr } = useApp();
  // Numbers come from the positions, as a game may start in the middle and with Black to move.
  const rows = new Map<string, Partial<Record<'w' | 'b', ReviewMove>>>();
  for (const m of review.moves) {
    const n = review.fens[m.ply]!.split(' ')[5]!;
    rows.set(n, { ...rows.get(n), [m.color]: m });
  }
  const cell = (m: ReviewMove | undefined) => (
    <td>
      {m && <div>
        <button className="move" data-mark={m.mark ?? undefined} aria-current={at === m.ply + 1 ? 'step' : undefined} onClick={() => onMove(m.ply)}>
          {m.mark && <span className="mark" aria-hidden="true">{SYMBOLS[m.mark]}</span>}
          {m.san}
          {m.mark && <small>{tr('review.marks.' + m.mark)}</small>}
        </button>
        {m.attempt && <button className="stop" onClick={() => onAttempt(m.ply)}>{tr('review.stopped')}</button>}
      </div>}
    </td>
  );
  // A table, so a screen reader reads each move with its side.
  return (
    <table className="movelist" aria-label={tr('review.moves')}>
      <thead><tr><td /><th scope="col">{tr('review.white')}</th><th scope="col">{tr('review.black')}</th></tr></thead>
      <tbody>{[...rows].map(([n, pair]) => <tr key={n}><th scope="row">{n}.</th>{cell(pair.w)}{cell(pair.b)}</tr>)}</tbody>
    </table>
  );
}
