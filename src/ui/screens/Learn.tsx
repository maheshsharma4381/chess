import { STAGES, STAGE_PIECE, LESSONS, lessonsIn } from '../../core/lessons.ts';
import { nextLesson } from '../../core/srs.ts';
import { useApp } from '../ctx.tsx';
import { Page, Stars } from '../bits.tsx';

export function Learn() {
  const { s, lang, tr, start, go } = useApp();
  const n = nextLesson(s);
  const title = (id: string) => LESSONS[id]!.text[lang].title;
  return (
    <Page here="learn">
      {/* The h1 comes first: arriving on the tab focuses it, so a screen reader starts above the Openings tile. */}
      <h1 id="path-h">{tr('ui.path')}</h1>
      <button className="tile" onClick={() => go('openings')}><i className="bb" aria-hidden="true" /><span><strong>{tr('ui.openings')}</strong>{tr('ui.openingsN')}</span></button>
      <button className="tile" onClick={() => go('games')}><i className="wn" aria-hidden="true" /><span><strong>{tr('ui.fun.title')}</strong>{tr('ui.fun.sub')}</span></button>
        <section className="path" aria-labelledby="path-h">
          {STAGES.map((st, r) => {
            const ids = lessonsIn(st);
            return (
              <div key={st}>
                <h3>{tr('ui.stages.' + st)}<span>{ids.filter(x => s.done[x]).length}/{ids.length}</span></h3>
                <div className="rank">
                  {ids.map((id, i) => (
                    <button key={id} className={((i + r) % 2 ? 'd' : '') + (id === n ? ' now' : '')} onClick={() => start({ mode: 'learn', id })}
                      aria-label={title(id) + ', ' + (s.done[id] ? tr('ui.starsLabel', { n: s.done[id] }) : tr('ui.notDone'))}>
                      <i className={LESSONS[id]!.piece || STAGE_PIECE[st]} aria-hidden="true" />
                      <strong>{title(id)}</strong>
                      {!!s.done[id] && <Stars n={s.done[id]!} label={tr('ui.starsLabel', { n: s.done[id] })} />}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </section>
    </Page>
  );
}
