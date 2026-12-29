// The list of all lessons, in the learner's own order of parts (spec 2026-12-29 coach route). None is locked.
import { STAGE_PIECE, LESSONS, lessonsIn } from '../../core/lessons.ts';
import { nextLesson, order, stagesFor } from '../../core/srs.ts';
import { useApp } from '../ctx.tsx';
import { Page, Stars } from '../bits.tsx';

export function Learn() {
  const { s, lang, tr, start, go } = useApp();
  const n = nextLesson(s), route = order(s), stages = stagesFor(s);
  const all = stages.flatMap(lessonsIn);
  return (
    <Page here="learn">
      {/* The h1 comes first: arriving on the tab focuses it, so a screen reader starts above the Openings tile. */}
      <h1 id="path-h">{tr('ui.path')}</h1>
      <button className="tile" onClick={() => go('openings')}><i className="bb" aria-hidden="true" /><span><strong>{tr('ui.openings')}</strong>{tr('ui.openingsN')}</span></button>
      <button className="tile" onClick={() => go('games')}><i className="wn" aria-hidden="true" /><span><strong>{tr('ui.fun.title')}</strong>{tr('ui.fun.sub')}</span></button>
      <section className="path" aria-labelledby="path-h">
        {stages.map(st => {
          const ids = lessonsIn(st);
          return (
            <div key={st}>
              <h3>{tr('ui.stages.' + st)}<span>{ids.filter(x => s.done[x]).length}/{ids.length}</span></h3>
              {!route.includes(ids[0]!) && <p className="small">{tr('ui.route.extra')}</p>}
              <ol className="lessons">
                {ids.map(id => {
                  const title = LESSONS[id]!.text[lang].title, idea = tr('ideas.' + id), here = id === n, stars = s.done[id];
                  return (
                    <li key={id}>
                      <button className={here ? 'here' : undefined} onClick={() => start({ mode: 'learn', id })}
                        aria-label={[title, stars ? tr('ui.starsLabel', { n: stars }) : tr('ui.notDone'), here && tr('ui.route.here'), idea].filter(Boolean).join(', ')}>
                        <span className="no">{all.indexOf(id) + 1}</span>
                        <i className={LESSONS[id]!.piece || STAGE_PIECE[st]} aria-hidden="true" />
                        <span className="txt">
                          {here && <em>{tr('ui.route.here')}</em>}
                          <strong>{title}</strong>
                          <small>{idea}</small>
                        </span>
                        {!!stars && <Stars n={stars} label={tr('ui.starsLabel', { n: stars })} />}
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          );
        })}
      </section>
    </Page>
  );
}
