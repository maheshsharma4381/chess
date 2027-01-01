// The coach's next picks with their reasons, the seven stages of the path with the learner's own open, then how the learner
// is playing (specs 2026-12-29 coach picks, 2027-01-01 levels). No lesson is locked.
import { useState } from 'react';
import type { GamePhase } from '../../core/types.ts';
import { STAGE_PIECE, LESSONS } from '../../core/lessons.ts';
import { LEVELS, known, levelOf } from '../../core/levels.ts';
import { routeOf } from '../../core/route.ts';
import { strength } from '../../core/srs.ts';
import { analysed, firm, shownPicks, trend } from '../../core/picks.ts';
import { examOpen, passed } from '../../core/exam.ts';
import { ExamCard } from '../ExamCard.tsx';
import { Habit } from '../Habit.tsx';
import { useApp } from '../ctx.tsx';
import { usePickReason } from '../usePickReason.ts';
import { Page, Stars } from '../bits.tsx';

const PARTS: GamePhase[] = ['opening', 'middlegame', 'endgame'];

export function Learn() {
  const { s, lang, tr, start, go } = useApp();
  const chosen = shownPicks(s), here = chosen[0]?.id, goal = routeOf(s).goal;
  const [open] = useState(() => new Set([goal, here && levelOf(here)]));
  const reason = usePickReason();

  const row = (id: string, no: number, line: string, now: boolean) => {
    const L = LESSONS[id]!, title = L.text[lang].title, stars = s.done[id], solid = firm(s, id);
    return (
      <li key={id}>
        <button className={now ? 'here' : undefined} onClick={() => start({ mode: 'learn', id })}
          aria-label={[title, stars ? tr('ui.starsLabel', { n: stars }) : tr('ui.notDone'), solid && tr('ui.picks.firm'), now && tr('ui.route.here'), line].filter(Boolean).join(', ')}>
          <span className="no">{no}</span>
          <i className={L.piece || STAGE_PIECE[L.stage]} aria-hidden="true" />
          <span className="txt">
            {now && <em>{tr('ui.route.here')}</em>}
            <strong>{title}</strong>
            <small>{line}</small>
          </span>
          {!!stars && <span className="got">
            <Stars n={stars} label={tr('ui.starsLabel', { n: stars })} />
            <small className={solid ? 'firm' : undefined}>{tr(solid ? 'ui.picks.firm' : 'ui.picks.did')}</small>
          </span>}
        </button>
      </li>
    );
  };

  const games = analysed(s).length, change = trend(s);
  const parts = PARTS.map(p => [p, strength(s, p)] as const);
  return (
    <Page here="learn">
      {/* The h1 comes first: arriving on the tab focuses it, so a screen reader starts at the top. */}
      <h1 id="path-h">{tr('ui.path')}</h1>
      {chosen.length > 0 && <section className="picks" aria-labelledby="picks-h">
        <h2 id="picks-h">{tr('ui.picks.title')}</h2>
        <ol className="lessons">{chosen.map((p, i) => row(p.id, i + 1, reason(p), false))}</ol>
        <p className="small">{games ? tr('ui.picks.from', { n: Math.min(games, 5) }) : tr('ui.picks.noGames')}</p>
      </section>}
      <Habit />
      <section className="path" aria-labelledby="all-h">
        <h2 id="all-h">{tr('ui.path6.all')}</h2>
        {LEVELS.map((ids, i) => {
          const n = i + 1, count = ids.filter(id => s.done[id]).length, st = n === goal ? 'now' : count === ids.length ? 'done' : n <= known(s) ? 'known' : undefined;
          return (
            <details key={n} className="lvl" data-st={st} open={open.has(n)}>
              <summary>
                <span className="pmark" aria-hidden="true">{st === 'done' || st === 'known' ? '✓' : n}</span>
                <span className="txt">
                  {st === 'now' && <em>{tr('ui.route.here')}</em>}
                  <strong><span className="sr">{tr('ui.path6.no', { n })}: </span>{tr(`ui.path6.${n}.t`)}</strong>
                  <small>{tr(`ui.path6.${n}.goal`)}</small>
                  <small>{st === 'known' && !count ? tr('ui.path6.known') : tr('ui.path6.count', { done: count, total: ids.length })}{passed(s, n) && ` · ✓ ${tr('ui.exam.ok')}`}</small>
                </span>
              </summary>
              {n <= known(s) && <p className="small">{tr('ui.route.extra')}</p>}
              {examOpen(s, n) && !passed(s, n) && <ExamCard n={n} />}
              <ol className="lessons">{ids.map((id, x) => row(id, x + 1, tr('ideas.' + id), id === here))}</ol>
            </details>
          );
        })}
      </section>
      {parts.some(([, v]) => v !== null) && <section className="perf" aria-labelledby="perf-h">
        <h2 id="perf-h">{tr('ui.picks.perf')}</h2>
        <p className="small">{tr('ui.skillN')}</p>
        {parts.map(([p, v]) => (
          <div className="bar" key={p}>
            <span>{tr('ui.stages.' + p)}</span>
            {v === null ? <em>{tr('ui.few')}</em> : <><div role="img" aria-label={`${tr('ui.stages.' + p)}: ${v}%`}><b style={{ width: `${v}%` }} /></div><strong>{v}%</strong></>}
          </div>
        ))}
        {change && <p>{tr('ui.picks.' + (change.now > change.before ? 'up' : change.now < change.before ? 'down' : 'same'), change)}</p>}
      </section>}
      <button className="tile" onClick={() => go('openings')}><i className="bb" aria-hidden="true" /><span><strong>{tr('ui.openings')}</strong>{tr('ui.openingsN')}</span></button>
      <button className="tile" onClick={() => go('games')}><i className="wn" aria-hidden="true" /><span><strong>{tr('ui.fun.title')}</strong>{tr('ui.fun.sub')}</span></button>
    </Page>
  );
}
