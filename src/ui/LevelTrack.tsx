// The seven stages of the path in one row: passed, present and still to come (spec 2027-01-01 levels).
import type { AppState } from '../core/types.ts';
import { LEVELS, known } from '../core/levels.ts';
import { routeOf } from '../core/route.ts';
import { useApp } from './ctx.tsx';

export function LevelTrack({ state: s }: { state: AppState }) {
  const { tr } = useApp();
  const { goal } = routeOf(s);
  return (
    <ol className="track" aria-label={tr('ui.path6.all')}>
      {LEVELS.map((ids, i) => {
        const n = i + 1, done = n <= known(s) || ids.every(id => s.done[id]);
        return <li key={n} data-st={n === goal ? 'now' : done ? 'done' : undefined} aria-current={n === goal ? 'step' : undefined}>
          <span aria-hidden="true">{done && n !== goal ? '✓' : n}</span>
          <span className="sr">{tr('ui.path6.no', { n })}, {tr(`ui.path6.${n}.t`)}{done && n !== goal ? ', ' + tr('ui.path6.done') : ''}</span>
        </li>;
      })}
    </ol>
  );
}
