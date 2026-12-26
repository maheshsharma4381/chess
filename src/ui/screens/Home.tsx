// Home is today's plan (PRD 6.2): the coach says what today holds, three steps, and one button for the next one.
import { useMemo } from 'react';
import { LESSONS, LESSON_IDS } from '../../core/lessons.ts';
import { due, streak, today } from '../../core/srs.ts';
import { lastWeakness, todayPlan, type PlanStep } from '../../core/plan.ts';
import { THEMES } from '../../content/puzzles.ts';
import { useApp } from '../ctx.tsx';
import { useOpenPuzzle } from '../useOpenPuzzle.ts';
import { CoachFace } from '../CoachFace.tsx';
import { Page } from '../bits.tsx';

export function Home() {
  const { s, lang, tr, me, start, go } = useApp();
  const { open, busy, missing } = useOpenPuzzle();
  const d = today(), k = streak(s);
  // Building the last game's review is not free: do it again only when that game or its analysis changes.
  const g = s.games[0];
  const weak = useMemo(() => lastWeakness(s), [g?.id, g?.evals?.length, s.games.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const plan = todayPlan(s, d, weak, THEMES[d % THEMES.length]!);

  const title = (x: PlanStep) =>
    // A lesson finished today: the step is "today's lesson", not the next one, which has not been played.
    x.kind === 'lesson' ? (x.done ? tr('ui.plan.lessonToday') : tr('ui.plan.lesson', { title: LESSONS[x.id]!.text[lang].title }))
    : x.kind === 'practice' ? (x.via === 'fix' ? tr('ui.plan.fix', { n: x.n })
      : tr(x.weak ? 'ui.plan.themeWeak' : 'ui.plan.theme', { theme: tr('ui.pzThemes.' + x.theme) }))
    : tr(x.resume ? 'ui.plan.resume' : 'ui.plan.game');
  const run = (x: PlanStep) => {
    if (x.kind === 'lesson') return start({ mode: 'learn', id: x.id });
    if (x.kind === 'practice') return x.via === 'fix' ? start({ mode: 'fix', fen: due(s, d)[0]!.fen }) : void open(x.theme);
    start(s.game ? { mode: 'free', resume: s.game } : { mode: 'free' });
  };
  // A puzzle that could not load (offline) passes the main button on to the next step still to do.
  const offline = (x: PlanStep) => x.kind === 'practice' && x.via === 'theme' && missing === x.theme;
  const next = plan.now && offline(plan.now) ? plan.steps.slice(plan.steps.indexOf(plan.now) + 1).find(x => !x.done) ?? null : plan.now;

  const L = plan.line;
  const said = L.key === 'weak' || L.key === 'weakPractice' ? tr('ui.coachLine.' + L.key, { text: tr('review.weak.' + L.weak) })
    : L.key === 'due' ? tr('ui.coachLine.due', { n: L.n })
    : L.key === 'ready' ? tr('ui.coachLine.ready', { m: L.m })
    : tr('ui.coachLine.done');
  const learnt = LESSON_IDS.filter(id => s.done[id]).length;
  const day = new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'long' }).format(new Date());

  return (
    <Page here="home">
      <header className="home-top">
        <div>
          <p className="day">{day}</p>
          <h1>{tr('ui.hello', { name: me.name })}</h1>
        </div>
        {k > 0 && <span className="streak">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 1.8 1.2 2.8 2.5 3-1-3 0-5.5 0-8z" /></svg>
          {tr('ui.streakDays', { n: k })}
        </span>}
      </header>
      <div className="say home-coach">
        <CoachFace state="" label={tr('ui.coach.face')} />
        <p className="bubble">{said}</p>
      </div>
      <section aria-labelledby="plan-h">
        <h2 id="plan-h">{tr('ui.plan.title', { m: plan.minutes })}</h2>
        <ol className="plan">
          {plan.steps.map((x, i) => {
            const st = x.done ? 'done' : x === next ? 'now' : 'later';
            return (
              <li key={i}>
                <button data-st={st} aria-current={st === 'now' ? 'step' : undefined} onClick={() => run(x)}
                  aria-busy={x.kind === 'practice' && x.via === 'theme' && busy === x.theme} disabled={!!busy}>
                  <span className="pmark" aria-hidden="true">{x.done ? '✓' : i + 1}</span>
                  <span className="txt">
                    <strong>{title(x)}</strong>
                    <small>{x.done ? tr('ui.plan.doneTag') : tr('ui.plan.min', { m: x.minutes })}</small>
                  </span>
                </button>
                {offline(x) && <p role="alert">{tr('ui.pzOffline')}</p>}
              </li>
            );
          })}
        </ol>
      </section>
      {next ? <button className="main wide" onClick={() => run(next)} disabled={!!busy}>{tr('ui.plan.next', { step: title(next) })}</button>
        : <button className="main wide" onClick={() => start(s.game ? { mode: 'free', resume: s.game } : { mode: 'free' })}>{tr(s.game ? 'ui.plan.resumeMore' : 'ui.plan.more')}</button>}
      <button className="path-line" onClick={() => go('learn')}>
        <span>{tr('ui.plan.pathN', { done: learnt, total: LESSON_IDS.length })}</span>
        <span className="lb-bar" aria-hidden="true"><i style={{ width: `${(100 * learnt) / LESSON_IDS.length}%` }} /></span>
      </button>
    </Page>
  );
}
