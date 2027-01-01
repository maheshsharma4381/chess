// Home is today's class (specs 2026-12-27 coaching room, 2027-01-01 levels): what the coach plans today, the class with one
// main button and its steps, then the learner's place on the path.
import { useMemo } from 'react';
import type { StepKind } from '../../core/types.ts';
import { LESSONS, LESSON_IDS, lesson } from '../../core/lessons.ts';
import { levelOf } from '../../core/levels.ts';
import { ASK_N, PRACTICE_N, linePositions, nextClass, tomorrow } from '../../core/klass.ts';
import { weekOf } from '../../core/gift.ts';
import { raw } from '../../content/i18n/index.ts';
import { due, streak, today } from '../../core/srs.ts';
import { coachLine, lastWeakness } from '../../core/plan.ts';
import { checking } from '../../core/check.ts';
import { useApp } from '../ctx.tsx';
import { Check } from './Check.tsx';
import { homeworkText, useClass } from '../useClass.ts';
import { CoachFace } from '../CoachFace.tsx';
import { Page } from '../bits.tsx';
import { RouteLines } from '../RouteLines.tsx';
import { examDue } from '../../core/exam.ts';
import { ExamCard } from '../ExamCard.tsx';
import { LevelTrack } from '../LevelTrack.tsx';
import { Envelope, Sealed, giftText } from '../Envelope.tsx';
import { HomeworkCards } from '../account/HomeworkCards.tsx';

/** Until the coach knows the learner's level, Home is about finding it. */
export function Home() {
  const { s } = useApp();
  return checking(s) ? <Check /> : <Today />;
}

function Today() {
  const { s, lang, tr, me, start, go, update } = useApp();
  const { view, run, homework, busy, note, stepName: name } = useClass();
  const d = today(), k = streak(s);
  // Building the last game's review is not free: do it again only when that game or its analysis changes.
  const g = s.games[0];
  const weak = useMemo(() => lastWeakness(s), [g?.id, g?.evals?.length, s.games.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const title = LESSONS[view.id]!.text[lang].title;
  const idea = tr('ideas.' + view.id);
  const sub = (x: StepKind) =>
    x === 'warm' ? tr('ui.cls.sub.warm', { n: Math.min(3, due(s, d).length) || 1 })
    : x === 'learn' ? tr('ui.cls.sub.learn', { title })
    : x === 'ask' ? tr('ui.cls.sub.ask', { n: view.line ? linePositions(lesson(view.id)).length : ASK_N })
    : x === 'practice' ? tr('ui.cls.sub.practice', { theme: tr('ui.pzThemes.' + view.theme), n: PRACTICE_N })
    : x === 'game' && view.small ? giftText(view.small, tr).line
    : x === 'game' ? tr(view.resume ? 'ui.cls.sub.resume' : 'ui.cls.sub.game')
    : tr(view.small ? 'ui.cls.sub.wrapSmall' : 'ui.cls.sub.wrap');
  const left = view.steps.filter(x => !x.done).reduce((a, x) => a + x.minutes, 0);
  const doneN = view.steps.filter(x => x.done).length;
  const more = () => start(s.game ? { mode: 'free', resume: s.game } : { mode: 'free' });

  const L = coachLine(s, d, weak, view);
  const said = L.key === 'weak' || L.key === 'weakPractice' ? tr('ui.coachLine.' + L.key, { text: tr('review.weak.' + L.weak) })
    : L.key === 'due' ? tr('ui.coachLine.due', { n: L.n })
    : L.key === 'done' ? tr(view.small ? 'ui.coachLine.doneSmall' : 'ui.coachLine.done')
    : L.key === 'next' ? tr('ui.coachLine.next', { title, step: name(L.now) })
    : tr('ui.coachLine.ready', { title, n: levelOf(view.id), stage: tr(`ui.path6.${levelOf(view.id)}.t`) });
  const learnt = LESSON_IDS.filter(id => s.done[id]).length;
  const day = new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'long' }).format(new Date());
  const hwOpen = s.hw && (s.hw.kind === 'puzzles' ? s.hw.left > 0 : !s.hw.done);

  const hwCard = s.hw && <section className="hw">
    <p>{homeworkText(s.hw, tr, lang)}</p>
    {hwOpen && <button onClick={() => void homework()} aria-busy={busy === 'hw'} disabled={!!busy}>{tr('ui.cls.hwGo')}</button>}
  </section>;

  const exam = examDue(s);
  const nextId = tomorrow(s, view, d), wd = raw<string[]>(lang, 'ui.wd');
  const onward = () => { let id = ''; update(x => { id = nextClass(x, d); }); start({ mode: 'learn', id, cls: 'learn' }); };
  const clue = nextId && <section className="clue" aria-labelledby="clue-h">
    <h2 id="clue-h">{tr('ui.day.clue')}</h2>
    <p>{tr('clues.' + nextId)}</p>
    <small>{tr('ui.day.may')}</small>
  </section>;

  const mine = <section className="mine" aria-labelledby="mine-h">
    <h2 id="mine-h">{tr('ui.path6.mine')}</h2>
    <LevelTrack state={s} />
    <RouteLines state={s} />
    <button className="all-lessons" onClick={() => go('learn')}>
      {tr('ui.cls.pathN', { done: learnt, total: LESSON_IDS.length })}<span aria-hidden="true">→</span>
    </button>
  </section>;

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
      {/* The coach's homework comes before today's lesson (spec 2026-12-27 login and coach). */}
      <HomeworkCards />
      {/* Before the next stage, the test of the one just finished. */}
      {exam && <ExamCard n={exam} />}
      {/* The class is done: its envelope is the next thing to do, so it comes first. */}
      {view.finished && <Envelope />}
      <section className="idea" aria-labelledby="idea-h">
        <p className="kicker">{tr('ui.cls.idea')}</p>
        <h2 id="idea-h">{title}</h2>
        {/* A lesson without its idea line leaves the line out (the key comes back unchanged). */}
        {idea !== 'ideas.' + view.id && <p>{idea}</p>}
        <p className="meta">
          {!view.finished && <span>{tr('ui.cls.about', { m: left })}</span>}
          <span>{tr('ui.cls.progress', { k: doneN, n: view.steps.length })}</span>
        </p>
        {!view.finished && <Sealed left={view.steps.length - doneN} />}
      </section>
      <p className="note" role="status">{note}</p>
      {view.finished ? <>
        <section className="class-done">
          <span className="pmark" aria-hidden="true">✓</span>
          <div><h2>{tr('ui.cls.doneTitle')}</h2><p>{tr(view.small ? 'ui.cls.doneSmall' : 'ui.cls.doneSub', { title })}</p></div>
        </section>
        {/* Someone still learning the pieces goes on to the next one when they like; a whole game would be too early. */}
        {view.small && nextId ? <button className="main wide" onClick={onward}>{tr('ui.cls.nextLesson', { title: LESSONS[nextId]!.text[lang].title })}</button> : clue}
        {s.hw && hwCard}
        {!view.small && <button className="main wide" onClick={more}>{tr(s.game ? 'ui.cls.resume' : 'ui.cls.more')}</button>}
      </> : <>
        {/* The next step's button comes right under the idea, so it is on screen on a small phone however long the class is. */}
        {view.now && <button className="main wide" onClick={() => void run(view.now!)} aria-busy={busy === view.now} disabled={!!busy}>
          {view.now === 'game' && view.resume ? tr('ui.cls.resume') : doneN ? tr('ui.cls.next', { step: name(view.now) }) : tr('ui.cls.first')}
        </button>}
        <ol className="cls-steps" aria-label={tr('ui.cls.steps')}>
          {view.steps.map((x, i) => {
            const st = x.done ? 'done' : x.kind === view.now ? 'now' : 'later';
            return (
              <li key={x.kind} data-kind={x.kind} data-st={st}>
                <button aria-current={st === 'now' ? 'step' : undefined} onClick={() => void run(x.kind)} aria-busy={busy === x.kind} disabled={!!busy}>
                  <span className="pmark" aria-hidden="true">{x.done ? '✓' : i + 1}</span>
                  <span className="txt">
                    <strong>{name(x.kind)}</strong>
                    <small>{x.done ? tr('ui.cls.stepDone') : `${sub(x.kind)} · ${tr('ui.cls.about', { m: x.minutes })}`}</small>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        {/* Homework from the last class stays until it is done, also beside the next day's class. */}
        {hwOpen && hwCard}
        {/* One from an earlier class waits here until it is opened and played. */}
        <Envelope />
        {clue}
      </>}
      {mine}
      <ol className="wkdays" aria-label={tr('ui.day.week')}>
        {weekOf(d).map(x => <li key={x} data-on={s.log[x] ? '' : undefined} aria-current={x === d ? 'date' : undefined}>
          {wd[(x + 4) % 7]}<b aria-hidden="true">{s.log[x] ? '✓' : ''}</b>{s.log[x] && <span className="sr">{tr('ui.day.on')}</span>}
        </li>)}
      </ol>
    </Page>
  );
}
