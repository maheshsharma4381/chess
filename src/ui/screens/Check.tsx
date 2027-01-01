// Home while the coach is finding the learner's level (spec 2027-01-01 first games): three games, then the plan.
import { CHECK_N, endCheck, leaveCheck, startFrom } from '../../core/check.ts';
import { classFor } from '../../core/klass.ts';
import { LESSONS } from '../../core/lessons.ts';
import { levelOf } from '../../core/levels.ts';
import { picks } from '../../core/picks.ts';
import { accuracyOf } from '../../core/review.ts';
import { gameById } from '../../core/games.ts';
import { today } from '../../core/srs.ts';
import { raw } from '../../content/i18n/index.ts';
import { useState } from 'react';
import { useApp } from '../ctx.tsx';
import { CoachFace } from '../CoachFace.tsx';
import { LevelTrack } from '../LevelTrack.tsx';
import { Page } from '../bits.tsx';
import { RouteLines } from '../RouteLines.tsx';
import { usePickReason } from '../usePickReason.ts';

export function Check() {
  const { s, lang, tr, me, start, update } = useApp();
  const reason = usePickReason();
  const [early, setEarly] = useState(false);
  const games = s.check!.games, n = games.length, strs = raw<string[]>(lang, 'ui.strs');
  // Changing the answer drops the open game, so only while hardly anything has been played in it.
  const unplayed = !/\b2\./.test(s.game?.pgn ?? '');
  const list = <ol className="ck-games" aria-label={tr('ui.check.games')}>
    {Array.from({ length: CHECK_N }, (_, i) => {
      const g = games[i], r = g && gameById(s, g.id), acc = r?.side ? accuracyOf(r)?.[r.side] : null;
      return <li key={i} data-st={g ? 'done' : i === n ? 'now' : undefined}>
        <span className="pmark" aria-hidden="true">{g ? '✓' : i + 1}</span>
        <span className="txt"><strong>{tr('ui.check.game', { n: i + 1 })}</strong>
          {g && <small>{[tr('review.vsCoach', { level: strs[g.opp] }), tr(g.score === 1 ? 'ui.won' : g.score ? 'ui.draw' : 'ui.lost'), acc != null && tr('review.accuracy', { n: acc })].filter(Boolean).join(' · ')}</small>}
        </span>
      </li>;
    })}
  </ol>;

  if (n < CHECK_N && !(early && n)) return (
    <Page here="home">
      <h1>{tr('ui.hello', { name: me.name })}</h1>
      <div className="say"><CoachFace state="" label={tr('ui.coach.face')} /><p className="bubble">{tr(n ? 'ui.check.more' : 'ui.check.first')}</p></div>
      {list}
      <button className="main wide" onClick={() => start(s.game ? { mode: 'free', resume: s.game } : { mode: 'free' })}>
        {s.game ? tr('ui.cls.resume') : tr('ui.check.play', { n: n + 1 })}
      </button>
      {n ? <button className="link" onClick={() => setEarly(true)}>{tr('ui.check.early')}</button>
        : unplayed && <button className="link" onClick={() => update(leaveCheck)}>{tr('ui.check.back')}</button>}
    </Page>
  );

  // The plan as it would be, from the games as far as they are looked through.
  const at = { ...s, start: startFrom(games) }, chosen = picks(at);
  const looking = games.some(g => { const r = gameById(s, g.id); return r && !accuracyOf(r); });
  const go = () => {
    let id = '';
    update(x => { endCheck(x); id = classFor(x, today()).id; });
    start({ mode: 'learn', id, cls: 'learn' });
  };
  return (
    <Page here="home">
      <h1>{tr('ui.check.ready')}</h1>
      <div className="say"><CoachFace state={looking ? 'think' : ''} label={tr('ui.coach.face')} />
        <p className="bubble">{tr('ui.check.placed', { n: at.start + 1, stage: tr(`ui.path6.${at.start + 1}.t`) })}</p></div>
      <section className="mine"><LevelTrack state={at} /><RouteLines state={at} /></section>
      <section className="picks" aria-labelledby="plan-h">
        <h2 id="plan-h">{tr('ui.check.plan')}</h2>
        <p className="small" role="status">{looking ? tr('ui.check.looking') : ''}</p>
        <ol className="ck-plan">{chosen.map(p => <li key={p.id}><strong>{LESSONS[p.id]!.text[lang].title}</strong><small>{p.why.key === 'next' ? tr(`ui.path6.${levelOf(p.id)}.t`) : reason(p)}</small></li>)}</ol>
      </section>
      <button className="main wide" onClick={go}>{tr('ui.wlc.firstClass')}</button>
      {list}
    </Page>
  );
}
