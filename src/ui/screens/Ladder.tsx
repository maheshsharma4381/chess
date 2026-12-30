// कोच को हराओ (spec 2026-12-30 coach ladder): the hill of coaches, and the page of one coach.
import { useEffect, useRef, useState } from 'react';
import { raw } from '../../content/i18n/index.ts';
import { words } from '../../core/explain.ts';
import { COACHES, COACH_LESSON, OF, OPEN, coachState, ladderOf, resignLadder, winsIn } from '../../core/ladder.ts';
import { LESSONS } from '../../core/lessons.ts';
import { WEAK_LESSON } from '../../core/picks.ts';
import type { Worst } from '../../core/types.ts';
import { useApp } from '../ctx.tsx';
import { Page } from '../bits.tsx';
import { LadderFace } from '../LadderFace.tsx';

export const useCoachNames = (): string[] => raw<string[]>(useApp().lang, 'ui.ladder.names');

/** The last five games against a coach: a tick for a win, a cross for a loss, a line for a draw. */
export function Dots({ last }: { last: string }) {
  const { tr } = useApp();
  return (
    <span className="ldots" role="img" aria-label={tr('ui.ladder.dots', { n: winsIn(last) })}>
      {Array.from({ length: OF }, (_, i) => <i key={i} data-r={last[i]}>{last[i] === 'w' ? '✓' : last[i] === 'l' ? '✕' : last[i] === 'd' ? '=' : ''}</i>)}
    </span>
  );
}

/** The costly move of a lost game: when it was, the computed reason if one was found, and what to do about it. The app's
 * coach says "I" for the other side, so here, with another coach on the board, the reason is told in the third person. */
export function WorstMove({ x }: { x: Worst }) {
  const { lang, tr, start } = useApp();
  const id = x.fact && WEAK_LESSON[x.fact.id];
  return (
    <section className="lbox bad" data-worst>
      <h2>{tr('ui.ladder.worst', { n: x.move })}</h2>
      {x.fact && <p>{tr('review.side.' + x.fact.id, words(x.fact.vars, lang))}</p>}
      {id ? <button className="main" onClick={() => start({ mode: 'learn', id })}>{tr('ui.ladder.lesson', { title: LESSONS[id]!.text[lang].title })}</button>
        : <button className="main" onClick={() => start({ mode: 'fix', fen: x.fen, max: 1 })}>{tr('ui.ladder.fix')}</button>}
    </section>
  );
}

export function Ladder() {
  const { s, lang, tr, openCoach } = useApp();
  const L = ladderOf(s), names = useCoachNames(), short = raw<string[]>(lang, 'ui.ladder.short');
  const now = useRef<HTMLButtonElement>(null);
  // After the app has put a new screen at its top: the coach whose turn it is, in the middle.
  useEffect(() => {
    const h = requestAnimationFrame(() => now.current?.scrollIntoView({ block: 'center' }));
    return () => cancelAnimationFrame(h);
  }, []);
  return (
    <Page here="ladder">
      <div className="hill">
        <svg viewBox="0 0 360 1000" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 260L90 150l60 60L236 60l124 190v750H0z" fill="#ffffff12" /><path d="M0 560q120-150 210-40t150-50v530H0z" fill="#0002" /><path d="M0 830q90-90 190-30t170-40v240H0z" fill="#ffffff1c" />
        </svg>
        <h1>{tr('ui.ladder.title')}</h1>
        <p>{tr(L.won.length >= OPEN ? 'ui.ladder.allDone' : 'ui.ladder.sub')}</p>
        <ol>
          {COACHES.map((_, i) => i).reverse().map(i => {
            const st = coachState(s, i), mine = L.game?.ladder === i;
            return (
              <li key={i}>
                <button ref={st === 'now' ? now : undefined} className="lco" data-st={st} data-last={i === COACHES.length - 1 || undefined} aria-current={st === 'now' ? 'step' : undefined} onClick={() => openCoach(i)}>
                  <LadderFace n={i} />
                  <span>
                    <b>{names[i]}</b>
                    <small>{mine ? tr('ui.ladder.open') : st === 'won' ? '✓ ' + tr('ui.ladder.beaten') : st === 'soon' ? tr('ui.ladder.soon') : short[i]}</small>
                    {st === 'now' && <Dots last={L.last} />}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </Page>
  );
}

export function LadderCoach() {
  const { s, lang, tr, start, update, coachN: n, openCoach } = useApp();
  const [ask, setAsk] = useState(false);
  const L = ladderOf(s), names = useCoachNames(), name = names[n]!, st = coachState(s, n), g = L.game;
  const lesson = COACH_LESSON[n], canPlay = st === 'won' || st === 'now';
  return (
    <Page here="ladder-coach">
      <div className="lone">
        <LadderFace n={n} />
        <h1>{name}</h1>
        <p>{raw<string[]>(lang, 'ui.ladder.how')[n]}</p>
      </div>
      <div className="lstack">
        {st === 'now' && <section className="lbox">
          <h2>{tr('ui.ladder.need', { n: winsIn(L.last) })}</h2>
          <Dots last={L.last} />
          <p className="small">{tr('ui.ladder.rules')}</p>
        </section>}
        {st === 'later' && <section className="lbox"><h2>{tr('ui.ladder.locked')}</h2><p>{tr('ui.ladder.lockedN', { name: names[n - 1] })}</p></section>}
        {st === 'soon' && <section className="lbox"><h2>{tr('ui.ladder.soon')}</h2><p>{tr('ui.ladder.soonN')}</p></section>}
        {canPlay && (!g ? <button className="main wide" onClick={() => start({ mode: 'free', ladder: n, from: 'ladder-coach' })}>{tr(st === 'won' ? 'ui.ladder.again' : 'ui.ladder.play', { name })}</button>
          : g.ladder !== n ? <section className="lbox"><p>{tr('ui.ladder.otherOpen', { name: names[g.ladder!] })}</p><button onClick={() => openCoach(g.ladder!)}>{tr('ui.ladder.goOther')}</button></section>
          : <>
            <button className="main wide" onClick={() => start({ mode: 'free', resume: g, from: 'ladder-coach' })}>{tr('ui.ladder.cont')}</button>
            {!ask ? <button onClick={() => setAsk(true)}>{tr('ui.ladder.resign')}</button>
              : <section className="lbox" role="group" aria-labelledby="resign-q">
                <h2 id="resign-q">{tr('ui.ladder.resignQ')}</h2>
                <div className="row">
                  <button autoFocus onClick={() => setAsk(false)}>{tr('ui.ladder.resignNo')}</button>
                  <button onClick={() => { update(x => { resignLadder(x); }); setAsk(false); }}>{tr('ui.ladder.resignYes')}</button>
                </div>
              </section>}
          </>)}
        {st === 'now' && !g && L.lost && <WorstMove x={L.lost} />}
        {lesson && (st === 'now' || st === 'later') && <section className="lbox">
          <h2>{tr('ui.ladder.help')}</h2>
          <button onClick={() => start({ mode: 'learn', id: lesson })}>{tr('ui.ladder.lesson', { title: LESSONS[lesson]!.text[lang].title })}</button>
        </section>}
      </div>
    </Page>
  );
}
