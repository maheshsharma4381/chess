// The first page of a review: what the coach saw in one sentence, the way into the moves, and both players side by side.
import type { ReactNode } from 'react';
import { MARKS, tally, type Review } from '../../core/review.ts';
import type { Color, GameRecord } from '../../core/types.ts';
import { useApp } from '../ctx.tsx';
import { CoachFace } from '../CoachFace.tsx';
import { SYMBOLS } from './marks.ts';

interface Props {
  record: GameRecord; review: Review;
  /** The key moments, when there are any. */
  onMoments?: () => void;
  onBegin(): void;
  /** The graph, and below the table the parts of the game. */
  graph: ReactNode; children: ReactNode;
}

export function Report({ record, review, onBegin, onMoments, graph, children }: Props) {
  const { tr } = useApp();
  const done = review.done === review.total, sides = tally(review);
  const mine = record.side ? sides[record.side].counts : null, n = mine ? mine.mistake + mine.blunder : 0;
  const said = !done ? tr('review.report.wait') : !mine ? tr('review.report.friend') : n ? tr('review.report.some', { n }) : tr('review.report.none');
  const both = (cell: (c: Color) => ReactNode) => (['w', 'b'] as Color[]).map(c => <td key={c} data-me={record.side === c ? '' : undefined}>{cell(c)}</td>);
  return (
    <div className="report">
      <div className="say"><CoachFace state={done ? '' : 'think'} label={tr('review.coach')} /><p className="bubble">{said}</p></div>
      <div className="row">
        <button className="main wide" onClick={onBegin}>{tr('review.begin')}</button>
        {onMoments && <button onClick={onMoments}>{tr('review.key')}</button>}
      </div>
      {graph}
      <table className="score" aria-label={tr('review.counts')}>
        <thead><tr><td /><th scope="col">{tr('review.white')}</th><th scope="col">{tr('review.black')}</th></tr></thead>
        <tbody>
          <tr className="acc"><th scope="row">{tr('review.acc')}</th>{both(c => sides[c].accuracy === null || !done ? '…' : tr('review.accN', { n: sides[c].accuracy! }))}</tr>
          {MARKS.map(m => <tr key={m} data-mark={m}>
            <th scope="row"><span className="mark" aria-hidden="true">{SYMBOLS[m]}</span>{tr('review.marks.' + m)}</th>{both(c => sides[c].counts[m])}
          </tr>)}
        </tbody>
      </table>
      {children}
    </div>
  );
}
