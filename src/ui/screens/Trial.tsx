// The coach test for people with known ratings (spec 2026-12-30 coach ladder, step 2). Opened by its link (#trial) only, also before
// the profile is set up. Nothing is sent from here: the tester sends the results.
import { useState } from 'react';
import { raw } from '../../content/i18n/index.ts';
import { waLink } from '../../core/invite.ts';
import { COACHES } from '../../core/ladder.ts';
import { KINDS, TRIAL_N, readRating, resignTrial, suggest, trialCode, trialFor } from '../../core/trial.ts';
import { useApp } from '../ctx.tsx';
import { Page } from '../bits.tsx';
import { LangButtons } from './Welcome.tsx';
import { LadderFace } from '../LadderFace.tsx';
import { useCoachNames } from './Ladder.tsx';

export function Trial() {
  const { s, lang, tr, update, start } = useApp();
  const names = useCoachNames(), kinds = raw<string[]>(lang, 'ui.trial.kinds');
  const t = s.trial, rating = t?.rating;
  const [edit, setEdit] = useState(false);
  const [text, setText] = useState(String(rating ?? ''));
  const [kind, setKind] = useState(t?.kind ?? 'fide');
  const [bad, setBad] = useState(false);
  const [ask, setAsk] = useState(false);
  const [copied, setCopied] = useState(false);
  const play = (n: number) => start({ mode: 'free', ladder: n, trial: true, from: 'trial' });
  const row = (g: NonNullable<typeof t>['games'][0]) => tr('ui.trial.row', { name: names[g.n], res: tr('ui.trial.res.' + g.r), side: tr('coach.' + (g.side === 'w' ? 'white' : 'black')), moves: g.moves });
  const next = t ? suggest(t) : 0;
  const msg = t?.games.length ? [tr('ui.trial.msg'), tr('ui.trial.mine', { n: rating, kind: kinds[KINDS.indexOf(t.kind)] }), ...t.games.map((g, i) => `${i + 1}. ${row(g)}`), tr('ui.trial.code', { code: trialCode(t) })].join('\n') : '';
  const copy = async () => {
    try { await navigator.clipboard.writeText(msg); setCopied(true); }
    catch { const el = document.getElementById('trial-msg'); if (el) getSelection()?.selectAllChildren(el); }
  };
  return (
    <Page here="trial">
      <h1>{tr('ui.trial.title')}</h1>
      <div className="lstack trial">
        <LangButtons />
        <p>{tr('ui.trial.intro')}</p>
        {rating === undefined || edit ? <form className="lbox" noValidate onSubmit={e => {
          e.preventDefault();
          const r = readRating(text);
          setBad(r === null);
          if (r !== null) { update(x => { Object.assign(trialFor(x), { rating: r, kind }); }); setEdit(false); }
        }}>
          <ul>{raw<string[]>(lang, 'ui.trial.rules').map(x => <li key={x}>{x}</li>)}</ul>
          <label htmlFor="t-rating"><b>{tr('ui.trial.rating')}</b></label>
          <input id="t-rating" type="text" inputMode="numeric" autoComplete="off" maxLength={4} placeholder={tr('ui.trial.ratingN')} value={text} aria-invalid={bad} aria-describedby={bad ? 't-bad' : undefined} onChange={e => setText(e.target.value)} />
          {bad && <p id="t-bad" role="alert">{tr('ui.trial.bad')}</p>}
          <label htmlFor="t-kind"><b>{tr('ui.trial.kind')}</b></label>
          <select id="t-kind" value={kind} onChange={e => setKind(e.target.value as typeof kind)}>{KINDS.map((k, i) => <option key={k} value={k}>{kinds[i]}</option>)}</select>
          <button className="main">{tr('ui.trial.save')}</button>
        </form> : <>
          <div className="row"><p>{tr('ui.trial.mine', { n: rating, kind: kinds[KINDS.indexOf(t!.kind)] })}</p><button onClick={() => setEdit(true)}>{tr('ui.trial.change')}</button></div>
          {t!.games.length >= TRIAL_N && <p className="lbox">{tr('ui.trial.enough')}</p>}
          {t!.game ? <section className="lbox">
            <h2>{tr('ui.ladder.tileOpen', { name: names[t!.game.ladder!] })}</h2>
            {!ask ? <div className="row">
              <button className="main" onClick={() => start({ mode: 'free', resume: t!.game, trial: true, from: 'trial' })}>{tr('ui.ladder.cont')}</button>
              <button onClick={() => setAsk(true)}>{tr('ui.ladder.resign')}</button>
            </div> : <><p>{tr('ui.ladder.resignQ')}</p><div className="row">
              <button autoFocus onClick={() => setAsk(false)}>{tr('ui.ladder.resignNo')}</button>
              <button onClick={() => { update(x => { resignTrial(x); }); setAsk(false); setCopied(false); }}>{tr('ui.ladder.resignYes')}</button>
            </div></>}
          </section> : <>
            <section className="lbox tnext">
              <LadderFace n={next} />
              <h2>{tr('ui.trial.next', { name: names[next] })}</h2>
              <button className="main" onClick={() => play(next)}>{tr('ui.trial.play', { name: names[next] })}</button>
            </section>
            <details className="lbox"><summary>{tr('ui.trial.other')}</summary>
              <div className="row">{COACHES.map((_, i) => <button key={i} onClick={() => play(i)}>{names[i]}</button>)}</div>
            </details>
          </>}
          {msg && <section className="lbox">
            <h2>{tr('ui.trial.played', { n: t!.games.length, of: TRIAL_N })}</h2>
            <p id="trial-msg" className="rep">{msg}</p>
            <p className="small">{tr('ui.trial.sendN')}</p>
            <div className="row">
              <a className="btn main" href={waLink(msg)} target="_blank" rel="noopener noreferrer">{tr('ui.trial.send')}</a>
              <button onClick={() => void copy()} aria-live="polite">{tr(copied ? 'ui.copied' : 'ui.copy')}</button>
            </div>
          </section>}
        </>}
      </div>
    </Page>
  );
}
