// Step 6 of today's class (spec 2026-12-27): one moment from the class game, the homework, and finishing the class.
import { useEffect } from 'react';
import { Chess } from 'chess.js';
import { homeworkFor, markStep } from '../../core/klass.ts';
import { gameById } from '../../core/games.ts';
import { today } from '../../core/srs.ts';
import { useApp } from '../ctx.tsx';
import { homeworkText, useClass } from '../useClass.ts';
import { MiniBoard, Page } from '../bits.tsx';

/** The move from..to in the position, written as a move name; the squares when it cannot be played there. */
function san(fen: string, [from, to]: [string, string]): string {
  try { return new Chess(fen).move({ from, to, promotion: 'q' }).san; } catch { return `${from}-${to}`; }
}

export function Wrap() {
  const { s, tr, lang, update, go, openReview } = useApp();
  const { view } = useClass();
  // Only the class's last step opens this screen; a typed address before then goes Home.
  const here = view.now === 'wrap';
  useEffect(() => { if (!here) go('home'); }, [here, go]);
  const c = s.cls;
  if (!here || !c) return null;
  const m = c.moment;
  const turn = m ? (new Chess(m.fen).turn()) : 'w';
  const finish = () => { update(x => markStep(x, 'wrap', today())); go('home'); };
  return (
    <Page here="wrap">
      <h1>{tr('ui.cls.step.wrap')}</h1>
      {view.small ? <section className="wrap-moment" aria-labelledby="learnt-h">
        <h2 id="learnt-h">{tr('ui.day.learnt')}</h2>
        <p>{tr('ideas.' + c.id)}</p>
      </section> : <section className="wrap-moment" aria-labelledby="moment-h">
        <h2 id="moment-h">{tr('ui.cls.moment')}</h2>
        {m ? <>
          <MiniBoard fen={m.fen} side={turn} arrows={[[m.played[0], m.played[1], 'var(--coral)'], [m.best[0], m.best[1], 'var(--teal)']]}
            label={tr('ui.cls.you', { played: san(m.fen, m.played), best: san(m.fen, m.best) })} />
          <p>{tr('ui.cls.you', { played: san(m.fen, m.played), best: san(m.fen, m.best) })}</p>
        </> : <p>{tr('ui.cls.none')}</p>}
      </section>}
      <p className="hw-line">{homeworkText(homeworkFor(c.id), tr, lang)}</p>
      <div className="row">
        <button className="main" onClick={finish}>{tr('ui.cls.finish')}</button>
        {c.gameId && gameById(s, c.gameId) && <button onClick={() => openReview(c.gameId!, 'result')}>{tr('ui.cls.fullReview')}</button>}
      </div>
    </Page>
  );
}
