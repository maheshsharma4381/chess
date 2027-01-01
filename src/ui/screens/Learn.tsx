// One stage of the path at a time, as a short list of lessons with the next one open (specs 2026-12-29 coach picks, 2027-01-01
// simple tabs). No lesson is locked. How the learner is playing is on Profile.
import { useState } from 'react';
import { STAGE_PIECE, LESSONS } from '../../core/lessons.ts';
import { LEVELS, known } from '../../core/levels.ts';
import { routeOf } from '../../core/route.ts';
import { shownPicks } from '../../core/picks.ts';
import { EXAM_N, examOpen, passed } from '../../core/exam.ts';
import { ExamCard } from '../ExamCard.tsx';
import { CoachFace } from '../CoachFace.tsx';
import { useApp } from '../ctx.tsx';
import { Page, Stars } from '../bits.tsx';

/** The opening explorer is for someone who can already play a game: from this stage on. */
const OPENINGS_FROM = 4;

export function Learn() {
  const { s, lang, tr, start, go } = useApp();
  // Once every lesson is done the goal is a word, not a stage: the last stage is shown.
  const g = routeOf(s).goal, goal = typeof g === 'number' ? g : LEVELS.length;
  const [n, setN] = useState(goal);
  const ids = LEVELS[n - 1]!, done = ids.filter(id => s.done[id]).length, isKnown = n <= known(s);
  // The one lesson to do next, only in the learner's own stage: the coach's pick when it is here, or the first not done.
  const todo = ids.filter(id => !s.done[id]);
  const next = n === goal ? shownPicks(s).find(p => todo.includes(p.id))?.id ?? todo[0] : undefined;
  const test = examOpen(s, n) && !passed(s, n), about = tr(`ui.path6.${n}.goal`);
  const said = n === goal && todo.length ? tr('ui.simple.mine', { goal: about, n: todo.length })
    : isKnown && done < ids.length ? tr('ui.simple.known')
    : test ? tr('ui.simple.test')
    : done === ids.length ? tr('ui.simple.ok')
    : tr('ui.simple.later', { goal: about, n: goal });
  const step = (by: number, label: string, d: string) => <button onClick={() => setN(n + by)} disabled={!LEVELS[n + by - 1]} aria-label={tr(label)}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>
  </button>;
  return (
    <Page here="learn">
      {/* The h1 comes first: arriving on the tab focuses it, so a screen reader starts at the top. */}
      <h1 id="path-h">{tr('ui.path')}</h1>
      <section className="stage" aria-labelledby="stage-h">
        <header>
          {step(-1, 'ui.simple.prev', 'M15 5l-7 7 7 7')}
          <div aria-live="polite">
            <small>{tr('ui.simple.stage', { n, of: LEVELS.length })}{n === goal && ` · ${tr('ui.simple.mineT')}`}</small>
            <h2 id="stage-h">{tr(`ui.path6.${n}.t`)}</h2>
          </div>
          {step(1, 'ui.simple.after', 'M9 5l7 7-7 7')}
          <div className="dots" role="img" aria-label={tr('ui.path6.count', { done, total: ids.length })}>{ids.map((id, i) => <i key={id} data-on={i < done ? '' : undefined} />)}</div>
        </header>
        <div className="say">
          <CoachFace state="" label={tr('ui.coach.face')} />
          <p className="bubble">{said}</p>
        </div>
        {n !== goal && <button className="link" onClick={() => setN(goal)}>{tr('ui.simple.back')}</button>}
        {test && <ExamCard n={n} />}
        {/* Above the list, so that its button is on the first screen however far along the learner is. */}
        {next && <section className="nx" aria-labelledby="nx-h">
          <div>
            <small>{tr('ui.simple.next')}</small>
            <h3 id="nx-h">{LESSONS[next]!.text[lang].title}</h3>
            <p>{tr('ideas.' + next)}</p>
          </div>
          <i className={LESSONS[next]!.piece || STAGE_PIECE[LESSONS[next]!.stage]} aria-hidden="true" />
          <button className="main wide" onClick={() => start({ mode: 'learn', id: next })}>{tr('ui.simple.go')}</button>
        </section>}
        <ol className="steps2">
          {ids.map((id, i) => {
            const title = LESSONS[id]!.text[lang].title, stars = s.done[id], open = () => start({ mode: 'learn', id });
            const mark = <span className="pmark" aria-hidden="true">{stars ? '✓' : i + 1}</span>;
            return <li key={id} data-st={stars ? 'done' : id === next ? 'now' : undefined}>
              <button aria-current={id === next ? 'step' : undefined} onClick={open} aria-label={[title, stars ? tr('ui.starsLabel', { n: stars }) : tr('ui.notDone'), tr('short.' + id)].join(', ')}>
                {mark}<span className="txt"><strong>{title}</strong><small>{tr('short.' + id)}</small></span>{!!stars && <Stars n={stars} label={tr('ui.starsLabel', { n: stars })} />}
              </button>
            </li>;
          })}
          {/* The end of the stage, so that it is clear what the lessons lead to. */}
          {!test && !isKnown && <li className="end" data-st={passed(s, n) ? 'done' : undefined}>
            <span className="pmark" aria-hidden="true">{passed(s, n) ? '✓' : <svg viewBox="0 0 24 24"><path d="M6 21V4h12l-3 4 3 4H6" /></svg>}</span>
            <span className="txt"><strong>{tr('ui.simple.exam')}</strong><small>{passed(s, n) ? tr('ui.exam.ok') : tr('ui.simple.examN', { n: EXAM_N })}</small></span>
          </li>}
        </ol>
      </section>
      <div className="duo">
        <button className="tile" onClick={() => go('games')}><i className="wn" aria-hidden="true" /><span><strong>{tr('ui.fun.title')}</strong>{tr('ui.simple.fun')}</span></button>
        {goal >= OPENINGS_FROM && <button className="tile" onClick={() => go('openings')}><i className="bb" aria-hidden="true" /><span><strong>{tr('ui.openings')}</strong>{tr('ui.simple.open')}</span></button>}
      </div>
    </Page>
  );
}
