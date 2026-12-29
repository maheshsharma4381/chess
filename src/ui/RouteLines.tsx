import type { AppState } from '../core/types.ts';
import { LESSONS } from '../core/lessons.ts';
import { routeOf } from '../core/route.ts';
import { useApp } from './ctx.tsx';

/** The coach's three lines: where we are, the goal, and how. `first` names the first lesson; `more` is today's own line. */
export function RouteLines({ state, first, more }: { state: AppState; first?: boolean; more?: string }) {
  const { lang, tr } = useApp();
  const r = routeOf(state);
  const now = r.next ? tr('ui.route.now', { stage: tr('ui.stages.' + r.goal), done: r.done, total: r.total })
    : tr('ui.route.nowAll', { done: r.done, total: r.total });
  const how = [
    r.next ? tr('ui.route.how', { n: r.left }) : tr('ui.route.howAll'),
    first && r.next && tr('ui.route.first', { title: LESSONS[r.next]!.text[lang].title }),
    more
  ].filter(Boolean).join(' ');
  return (
    <ul className="route">
      <li><b>{tr('ui.route.t.now')}</b> <span>{now}</span></li>
      <li><b>{tr('ui.route.t.goal')}</b> <span>{tr('ui.route.goals.' + r.goal)}</span></li>
      <li><b>{tr('ui.route.t.how')}</b> <span>{how}</span></li>
    </ul>
  );
}
