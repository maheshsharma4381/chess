// The learner's thinking habit, from their own answers in the reviews (core/think.ts); nothing until there are enough.
import { habitOf } from '../core/think.ts';
import { useApp } from './ctx.tsx';

export function Habit() {
  const { s, tr } = useApp();
  const h = habitOf(s);
  if (!h) return null;
  return (
    <section className="hw habit" aria-labelledby="habit-h">
      <div>
        <h2 id="habit-h">{tr('ui.think.title')}</h2>
        <small>{tr('ui.think.count', { n: h.n, of: h.of, a: tr('ui.think.opts.' + h.thought) })}</small>
        <p>{tr('ui.think.tip.' + h.thought)}</p>
      </div>
    </section>
  );
}
