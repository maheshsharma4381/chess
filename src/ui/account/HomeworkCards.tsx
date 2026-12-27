// The coach's homework at the top of "आज", and a reminder once (spec 2026-12-27 login and coach, section 7).
import { useApp } from '../ctx.tsx';
import { useOpenPuzzle } from '../useOpenPuzzle.ts';
import { hwDue, hwWhat, useCoachHomework, type HwItem } from './useCoachHomework.ts';

export function HomeworkCards() {
  const { s, lang, tr, start } = useApp();
  const { items, nudge, coach } = useCoachHomework();
  const pz = useOpenPuzzle();
  if (!items.length && !nudge) return null;
  const open = (x: HwItem) => {
    if (x.hw.kind === 'lesson') start({ mode: 'learn', id: x.hw.target });
    else if (x.hw.kind === 'puzzles') void pz.open(x.hw.target);
    else start(s.game ? { mode: 'free', resume: s.game } : { mode: 'free' });
  };
  return (
    <>
      {nudge && <p className="chw-nudge" role="status">{nudge}</p>}
      {items.map(x => {
        const due = hwDue(x.hw, lang);
        return (
          <section className={'chw' + (x.complete ? ' done' : '')} key={x.hw.id} aria-labelledby={'chw-' + x.hw.id}>
            <p className="kicker">{tr('ui.homework.title')}</p>
            <h2 id={'chw-' + x.hw.id}>{hwWhat(x.hw, lang)}</h2>
            <p>{'late' in due
              ? tr('ui.homework.lateLine', { coach, n: due.late, done: x.done, total: x.total })
              : tr('ui.homework.byLine', { coach, due: due.due, done: x.done, total: x.total })}</p>
            {x.complete ? <p className="chw-ok">{tr('ui.homework.doneMark')}</p>
              : <button className="main" onClick={() => open(x)} aria-busy={pz.busy === x.hw.target} disabled={!!pz.busy}>{tr(x.done ? 'ui.homework.cont' : 'ui.homework.start')}</button>}
            {pz.missing === x.hw.target && <p role="alert">{tr('ui.pzOffline')}</p>}
          </section>
        );
      })}
    </>
  );
}
