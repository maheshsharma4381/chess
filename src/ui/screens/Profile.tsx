import { useState, type ReactNode } from 'react';
import type { GamePhase, GameRecord } from '../../core/types.ts';
import { accuracyOf } from '../../core/review.ts';
import { due, strength, today, week } from '../../core/srs.ts';
import { learntDays } from '../../core/gift.ts';
import { firm, trend } from '../../core/picks.ts';
import { LESSONS } from '../../core/lessons.ts';
import { BADGE_IDS, levelOf } from '../../core/rewards.ts';
import { raw } from '../../content/i18n/index.ts';
import { MAX_PROFILES, NAME_MAX, type Avatar as Look } from '../../data/store.ts';
import { Habit } from '../Habit.tsx';
import { useApp } from '../ctx.tsx';
import { CoachCard } from './CoachCard.tsx';
import { AccountCard } from '../account/AccountCard.tsx';
import { useCloud } from '../account/useCloud.ts';
import { Avatar, AvatarPicker, BadgeIcon, Page } from '../bits.tsx';

const PARTS: GamePhase[] = ['opening', 'middlegame', 'endgame'];

/** How sure each part of the game is: the share of good moves in it. */
function Skills() {
  const { s, tr } = useApp();
  return (
    <>
      <p>{tr('ui.skillN')}</p>
      {PARTS.map(p => {
        const name = tr('ui.stages.' + p), v = strength(s, p);
        return (
          <div className="bar" key={p}>
            <span>{name}</span>
            {v == null ? <em>{tr('ui.few')}</em> : <><div role="img" aria-label={`${name}: ${v}%`}><b style={{ width: `${v}%` }} /></div><strong>{v}%</strong></>}
          </div>
        );
      })}
    </>
  );
}

/** The week so far, and a message for parents. */
function ParentReport() {
  const { s, lang, tr } = useApp();
  const [copied, setCopied] = useState(false);
  const w = week(s), wd = raw<string[]>(lang, 'ui.wd'), max = Math.max(10, ...w.days.map(x => x.moves));
  const parts = PARTS.map(p => [tr('ui.stages.' + p), strength(s, p)] as const);
  const known = parts.filter(([, v]) => v != null).sort((a, b) => b[1]! - a[1]!);
  const report = tr('ui.report', { active: w.active, lessons: w.lessons, games: w.games, fixed: w.fixed }) +
    (known.length > 1 ? tr('ui.reportPart', { best: known[0]![0], worst: known.at(-1)![0] }) : '');
  const copy = async () => {
    try { await navigator.clipboard.writeText(report); setCopied(true); }
    catch { const el = document.getElementById('rep'); if (el) getSelection()?.selectAllChildren(el); }
  };
  return (
    <>
      <h3>{tr('ui.pt')}</h3>
      <dl className="week3 four">
        {([['act', w.active], ['les', w.lessons], ['gam', w.games], ['fx', w.fixed]] as const).map(([k, n]) => (
          <div key={k}><dt>{tr('ui.' + k)}</dt><dd>{n}</dd></div>
        ))}
      </dl>
      <div className="days" role="img" aria-label={tr('ui.chartLabel') + ': ' + w.days.map(x => x.moves).join(', ')}>
        {w.days.map(x => (
          <div key={x.d} aria-hidden="true"><b style={{ height: `${Math.round(100 * x.moves / max)}%` }} /><span>{wd[(x.d + 4) % 7]}</span></div>
        ))}
      </div>
      <p>{tr('ui.repN')}</p>
      <p id="rep" className="rep">{report}</p>
      <div className="row">
        <button onClick={() => void copy()} aria-live="polite">{copied ? tr('ui.copied') : tr('ui.copy')}</button>
        <a className="btn" href={'https://wa.me/?text=' + encodeURIComponent(report)} target="_blank" rel="noopener noreferrer">{tr('ui.wa')}</a>
      </div>
    </>
  );
}

/** Name, picture and delete for the current profile. */
function Edit({ done }: { done(): void }) {
  const { tr, me, editProfile, deleteProfile } = useApp();
  const { cloud, account } = useCloud();
  // A profile saved with this account can go from the phone only, or online too (spec 2026-12-27 login and coach).
  const linked = !!cloud && !!account && me.owner === account.id;
  const [failed, setFailed] = useState(false);
  const online = async () => {
    setFailed(false);
    try { await cloud!.deleteProfile(me.id); } catch { setFailed(true); return; }
    await deleteProfile(me.id);
  };
  const [name, setName] = useState(me.name);
  const [avatar, setAvatar] = useState<Look>(me.avatar);
  const [asking, setAsking] = useState(false);
  return (
    <form className="card who" onSubmit={e => { e.preventDefault(); editProfile(me.id, name.trim() || me.name, avatar); done(); }}>
      <label htmlFor="name">{tr('ui.nameLabel')}</label>
      <input id="name" type="text" value={name} maxLength={NAME_MAX} autoComplete="off" aria-describedby="name-hint" onChange={e => setName(e.target.value)} />
      <p id="name-hint">{tr('ui.nameN')}</p>
      <AvatarPicker value={avatar} onPick={setAvatar} />
      <button className="main">{tr('ui.saveName')}</button>
      {asking && <p role="alert">{tr('ui.delQ', { name: me.name })}</p>}
      {asking && linked && <p>{tr('ui.account.delWhere')}</p>}
      {failed && <p className="err">{tr('ui.account.fail')}</p>}
      <div className="row">
        {asking && linked ? <><button type="button" className="red" onClick={() => void deleteProfile(me.id)}>{tr('ui.account.delPhone')}</button><button type="button" className="red" onClick={() => void online()}>{tr('ui.account.delOnline')}</button><button type="button" onClick={() => setAsking(false)}>{tr('ui.no')}</button></>
        : asking ? <><button type="button" className="red" onClick={() => void deleteProfile(me.id)}>{tr('ui.resetY')}</button><button type="button" onClick={() => setAsking(false)}>{tr('ui.no')}</button></>
          : <button type="button" onClick={() => setAsking(true)}>{tr('ui.delProfile')}</button>}
      </div>
    </form>
  );
}

/** The rating after each rated game, as a line from the oldest to the newest. */
function Graph() {
  const { s, tr } = useApp();
  const r = s.rating.history.map(x => x.r);
  if (r.length < 2) return <p>{tr('ui.graphFew')}</p>;
  const lo = Math.min(...r), span = Math.max(...r) - lo || 1;
  const points = r.map((v, i) => `${(4 + 292 * i / (r.length - 1)).toFixed(1)},${(86 - 72 * (v - lo) / span).toFixed(1)}`).join(' ');
  const ends = { from: r[0], to: r.at(-1) };
  return (
    <div className="graph">
      <svg viewBox="0 0 300 100" role="img" aria-label={tr('ui.graph', ends)}><polyline points={points} /></svg>
      <p aria-hidden="true"><span>{ends.from}</span><span>{ends.to}</span></p>
    </div>
  );
}

/** The kept games, newest first; each opens its review. */
function PastGames() {
  const { s, lang, tr, openReview } = useApp();
  const levels = raw<string[]>(lang, 'ui.strs'), names = raw<string[]>(lang, 'ui.ladder.names');
  // `date` is a day number in local time, so it is read back as UTC.
  const day = new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const result = (g: GameRecord) => g.result === 'draw' ? tr('ui.draw')
    : g.side ? tr(g.result === g.side ? 'ui.won' : 'ui.lost')
    : tr('ui.friendWin', { side: tr('coach.' + (g.result === 'w' ? 'white' : 'black')) });
  const accuracy = (g: GameRecord) => {
    const a = accuracyOf(g);
    if (!a) return '';
    if (g.side) return a[g.side] == null ? '' : tr('review.accuracy', { n: a[g.side]! });
    return (['w', 'b'] as const).filter(c => a[c] != null)
      .map(c => `${tr(c === 'w' ? 'review.white' : 'review.black')}: ${tr('review.accuracy', { n: a[c]! })}`).join(' · ');
  };
  return (
    <>
      {!!s.games.length && (
        <ul className="list games">
          {s.games.map(g => (
            <li key={g.id}>
              <button onClick={() => openReview(g.id, 'profile')}>
                <span>{g.opp === 'friend' ? tr('review.vsFriend') : g.opp === 'ladder' ? names[g.ladder!] : tr('review.vsCoach', { level: levels[g.opp] })} · {result(g)}</span>
                <small>{[day.format(g.date * 864e5), accuracy(g)].filter(Boolean).join(' · ')}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** The lessons learnt, day by day, and whether each is firm yet. */
function Learnt() {
  const { s, lang, tr } = useApp();
  const days = learntDays(s), d = today();
  if (!days.length) return null;
  // A day number is in local time, so it is read back as UTC.
  const date = new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' });
  return (
    <section className="card learnt" aria-labelledby="ln-h">
      <h2 id="ln-h">{tr('ui.day.learnt')}</h2>
      <ol>
        {days.map(x => <li key={x.d}>
          <span>{x.d === d ? tr('ui.day.today') : x.d === d - 1 ? tr('ui.day.yesterday') : date.format(x.d * 864e5)}</span>
          <ul>{x.ids.map(id => <li key={id}><strong>{LESSONS[id]!.text[lang].title}</strong><em data-firm={firm(s, id) ? '' : undefined}>{tr(firm(s, id) ? 'ui.picks.firm' : 'ui.picks.did')}</em></li>)}</ul>
        </li>)}
      </ol>
    </section>
  );
}

/** Whether the last games were played better than the ones before. */
function Trend() {
  const { s, tr } = useApp();
  const c = trend(s);
  return c && <p>{tr('ui.picks.' + (c.now > c.before ? 'up' : c.now < c.before ? 'down' : 'same'), c)}</p>;
}

/** A folded row on Profile: closed until asked for. */
function Fold({ title, children }: { title: string; children: ReactNode }) {
  return <details className="fold card"><summary>{title}</summary><div className="fold-in">{children}</div></details>;
}

export function Profile() {
  const { s, tr, go, me, profiles, addProfile, switchProfile } = useApp();
  const [editing, setEditing] = useState(false);
  const { level, from, to } = levelOf(s.xp);
  const w = week(s);
  const next = BADGE_IDS.find(id => !(id in s.badges));
  return (
    <Page here="profile">
      <div className="me">
        <Avatar a={me.avatar} size={72} />
        <div className="me-txt">
          <h1>{me.name}</h1>
          <p id="lv-h">{tr('ui.levelN', { n: level })} · {tr('ui.xp', { xp: s.xp, from, to })}</p>
          <div className="xp" role="progressbar" aria-labelledby="lv-h" aria-valuemin={from} aria-valuemax={to} aria-valuenow={s.xp}><b style={{ width: `${100 * (s.xp - from) / (to - from)}%` }} /></div>
        </div>
        <button aria-expanded={editing} onClick={() => setEditing(!editing)}>{tr('ui.edit')}</button>
      </div>
      {editing && <Edit key={me.id} done={() => setEditing(false)} />}
      <div className="cols"><div>
      <button className="nb-row card" onClick={() => go('notebook')}>
        <span><strong>{tr('ui.nb.title')}</strong>{s.slips.length ? tr('ui.nb.row', { n: due(s, today()).length, total: s.slips.length }) : tr('ui.nb.rowEmpty')}</span>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
      </button>
      <AccountCard />
      <section aria-labelledby="wk-h">
        <h2 id="wk-h">{tr('ui.thisWeek')}</h2>
        <dl className="week3">
          {([['act', w.active], ['les', w.lessons], ['gam', w.games]] as const).map(([k, n]) => (
            <div key={k}><dd>{n}</dd><dt>{tr('ui.' + k)}</dt></div>
          ))}
        </dl>
      </section>
      <Learnt />
      <Habit />
      {next && <section className="card next-badge" aria-labelledby="nb-h">
        <h2 id="nb-h">{tr('ui.nextBadge')}</h2>
        <div className="nb"><BadgeIcon id={next} earned={false} /><span><strong>{tr(`badges.${next}.name`)}</strong>{tr(`badges.${next}.how`)}</span></div>
      </section>}
      </div><aside>
      <Fold title={tr('ui.allBadges')}>
        <ul className="badges">
          {BADGE_IDS.map(id => {
            const earned = id in s.badges;
            return (
              <li key={id}>
                <BadgeIcon id={id} earned={earned} />
                <strong>{tr(`badges.${id}.name`)}</strong>
                <span>{tr(`badges.${id}.how`)}</span>
                {earned && <em>{tr('ui.earned')}</em>}
              </li>
            );
          })}
        </ul>
      </Fold>
      {!!s.games.length && <Fold title={`${tr('ui.pastGames')} (${s.games.length})`}><PastGames /></Fold>}
      {s.rating.games > 0 && <Fold title={tr('ui.gameRating')}><strong className="big">{s.rating.value}</strong><Graph /></Fold>}
      {s.puzzles.tried > 0 && <Fold title={tr('ui.puzzleRating')}><strong className="big">{s.puzzles.rating}</strong></Fold>}
      <Fold title={tr('ui.skill')}><Skills /><Trend /></Fold>
      <Fold title={tr('ui.rep')}><ParentReport /></Fold>
      <Fold title={tr('ui.card.title')}><CoachCard /></Fold>
      <Fold title={tr('ui.profiles')}>
        <ul className="list people">
          {profiles.list.map(p => (
            <li key={p.id}>
              <button aria-current={p.id === me.id ? 'true' : undefined} onClick={() => void switchProfile(p.id)}>
                <Avatar a={p.avatar} size={40} /><span>{p.name}</span>{p.id === me.id && <small>{tr('ui.playingNow')}</small>}
              </button>
            </li>
          ))}
        </ul>
        {/* No id: the progress could not be read, and adding a profile would do nothing. */}
        <button onClick={() => void addProfile()} disabled={!me.id || profiles.list.length >= MAX_PROFILES}>{tr('ui.addProfile')}</button>
        {profiles.list.length >= MAX_PROFILES && <p>{tr('ui.maxProfiles', { max: MAX_PROFILES })}</p>}
      </Fold>
      <div className="row"><button onClick={() => go('prefs')}>{tr('ui.prefs')}</button></div>
      </aside></div>
    </Page>
  );
}
