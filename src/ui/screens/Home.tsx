import { STAGES, STAGE_PIECE, LESSONS, lessonsIn } from '../../core/lessons.ts';
import { due, nextLesson, streak } from '../../core/srs.ts';
import { useApp } from '../ctx.tsx';
import { MiniBoard, Stars, Top, lessonFen } from '../bits.tsx';

export function Home() {
  const { s, lang, tr, start, go } = useApp();
  const n = nextLesson(s), d = due(s), k = streak(s);
  const title = (id: string) => LESSONS[id]!.text[lang].title;
  return (
    <>
      <Top />
      <main id="main">
        <section className="hero">
          <div>
            <p className="tag">{n ? tr('ui.next') : tr('ui.name')}{k ? ` · ${tr('ui.streak', { n: k })}` : ''}</p>
            <h1>{n ? title(n) : tr('ui.all')}</h1>
            <p>{n ? tr('ui.stages.' + LESSONS[n]!.stage) : tr('ui.allN')}</p>
            {n ? <button className="main" onClick={() => start({ mode: 'learn', id: n })}>{tr('ui.begin')}</button>
              : <button className="main" onClick={() => start({ mode: 'free' })}>{tr('ui.free')}</button>}
          </div>
          {n ? <MiniBoard fen={lessonFen(n)} side={LESSONS[n]!.side} /> : <MiniBoard />}
        </section>
        <section className="two">
          {s.game
            ? <button onClick={() => start({ mode: 'free', resume: s.game! })}><i className="bk" aria-hidden="true" /><span><strong>{tr('ui.cont')}</strong>{tr('ui.contN')}</span></button>
            : <button onClick={() => start({ mode: 'free' })}><i className="bk" aria-hidden="true" /><span><strong>{tr('ui.free')}</strong>{tr('ui.freeN')}</span></button>}
          {d.length
            ? <button onClick={() => start({ mode: 'fix', fen: d[0]!.fen })}><i className="bn" aria-hidden="true" /><span><strong>{tr('ui.fix')}</strong>{tr('ui.fixN', { n: d.length })}</span></button>
            : <div><i className="bn" aria-hidden="true" /><span><strong>{tr('ui.fix')}</strong>{tr('ui.fix0')}</span></div>}
          <button className="alt" onClick={() => go('puzzles')}><i className="bq" aria-hidden="true" /><span><strong>{tr('ui.puzzles')}</strong>{tr('ui.puzzlesN')}</span></button>
          <button className="alt" onClick={() => go('openings')}><i className="bb" aria-hidden="true" /><span><strong>{tr('ui.openings')}</strong>{tr('ui.openingsN')}</span></button>
        </section>
        <section className="path" aria-labelledby="path-h">
          <h2 id="path-h">{tr('ui.path')}</h2>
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
      </main>
    </>
  );
}
