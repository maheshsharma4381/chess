// The coach's next picks with their reasons, how the learner is playing, then all lessons in the learner's own order of
// parts (specs 2026-12-29 coach route and coach picks). No lesson is locked.
import type { GamePhase } from '../../core/types.ts';
import { STAGE_PIECE, LESSONS, lessonsIn } from '../../core/lessons.ts';
import { order, stagesFor, strength } from '../../core/srs.ts';
import { analysed, firm, shownPicks, trend, type Pick } from '../../core/picks.ts';
import { useApp } from '../ctx.tsx';
import { Page, Stars } from '../bits.tsx';

const PARTS: GamePhase[] = ['opening', 'middlegame', 'endgame'];

export function Learn() {
  const { s, lang, tr, start, go } = useApp();
  const route = order(s), stages = stagesFor(s);
  const all = stages.flatMap(lessonsIn), chosen = shownPicks(s), here = chosen[0]?.id;
  const reason = ({ why }: Pick) => why.key === 'weak' || why.key === 'again' ? tr('ui.picks.' + why.key, { n: why.n, of: why.of, text: tr('review.weak.' + why.weak) })
    : why.key === 'part' ? tr('ui.picks.part', { part: tr('ui.stages.' + why.part), pct: why.pct })
    : tr('ui.picks.' + why.key);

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
      <section className="path" aria-labelledby="all-h">
        <h2 id="all-h">{tr('ui.picks.all')}</h2>
        {stages.map(st => {
          const ids = lessonsIn(st);
          return (
            <div key={st}>
              <h3>{tr('ui.stages.' + st)}<span>{ids.filter(x => s.done[x]).length}/{ids.length}</span></h3>
              {!route.includes(ids[0]!) && <p className="small">{tr('ui.route.extra')}</p>}
              <ol className="lessons">{ids.map(id => row(id, all.indexOf(id) + 1, tr('ideas.' + id), id === here))}</ol>
            </div>
          );
        })}
      </section>
    </Page>
  );
}
