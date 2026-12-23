import { LESSONS } from '../../core/lessons.ts';
import { due, nextLesson, streak, today } from '../../core/srs.ts';
import { THEMES } from '../../content/puzzles.ts';
import { useApp } from '../ctx.tsx';
import { useOpenPuzzle } from '../useOpenPuzzle.ts';
import { MiniBoard, Page, lessonFen } from '../bits.tsx';

export function Home() {
  const { s, lang, tr, me, start } = useApp();
  const { open, busy, missing } = useOpenPuzzle();
  const n = nextLesson(s), d = due(s), k = streak(s), theme = THEMES[today() % THEMES.length]!;
  return (
    <Page here="home">
      <h1>{tr('ui.hello', { name: me.name })}</h1>
      <p className="chips">
        {!!k && <span>{tr('ui.streak', { n: k })}</span>}
        <span>{tr('ui.ratingN', { n: s.rating.value })}</span>
      </p>
      <section className="hero">
        <div>
          <p className="tag">{n ? tr('ui.next') : tr('ui.name')}</p>
          <h2>{n ? LESSONS[n]!.text[lang].title : tr('ui.all')}</h2>
          <p>{n ? tr('ui.stages.' + LESSONS[n]!.stage) : tr('ui.allN')}</p>
          {n ? <button className="main" onClick={() => start({ mode: 'learn', id: n })}>{tr('ui.begin')}</button>
            : <button className="main" onClick={() => start({ mode: 'free' })}>{tr('ui.free')}</button>}
        </div>
        {n ? <MiniBoard fen={lessonFen(n)} side={LESSONS[n]!.side} /> : <MiniBoard />}
      </section>
      {s.game && <button className="tile" onClick={() => start({ mode: 'free', resume: s.game! })}><i className="bk" aria-hidden="true" /><span><strong>{tr('ui.cont')}</strong>{tr('ui.contN')}</span></button>}
      <section className="card" aria-labelledby="pz-h">
        <h2 id="pz-h">{tr('ui.todayPz')}</h2>
        <p>{tr('ui.pzThemes.' + theme)}</p>
        {missing && <p role="alert">{tr('ui.pzOffline')}</p>}
        <button onClick={() => void open(theme)} aria-busy={!!busy} disabled={!!busy}>{tr('ui.solve')}</button>
      </section>
      {!!d.length && <button className="tile" onClick={() => start({ mode: 'fix', fen: d[0]!.fen })}><i className="bn" aria-hidden="true" /><span><strong>{tr('ui.fix')}</strong>{tr('ui.fixN', { n: d.length })}</span></button>}
    </Page>
  );
}
