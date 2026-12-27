// The account on the "मैं" tab (spec 2026-12-27 login and coach, section 2). Hidden when the build has no server.
import { useState } from 'react';
import { useApp } from '../ctx.tsx';
import { useCloud } from './useCloud.ts';

/** r•••@gmail.com: the coach and anyone looking over a shoulder never see the whole address. */
export const maskEmail = (e: string) => { const at = e.indexOf('@'); return at < 1 ? '•••' : `${e[0]}•••${e.slice(at)}`; };

export function AccountCard() {
  const { tr, lang, go, me, profiles } = useApp();
  const { cloud, account, saveState, savedAt, note, setNote, linkCurrent, logout, deleteAll, klass, mine, refresh } = useCloud();
  const [ask, setAsk] = useState<null | 'logout' | 'delete' | 'leave'>(null);
  const [busy, setBusy] = useState(false);
  if (!cloud) return null;
  const run = async (f: () => Promise<void>, done: string) => { setBusy(true); try { await f(); setAsk(null); setNote(done ? tr(done) : ''); } catch { setAsk(null); setNote(tr('ui.account.netFail')); /* nothing changed; the card still shows the account */ } finally { setBusy(false); } };
  const status = note && <p className="acct-note" role="status">{note}</p>;
  if (!account) return (
    <section className="card acct" aria-labelledby="acct-h">
      <h2 id="acct-h">{tr('ui.account.title')}</h2>
      {status}
      <p>{tr('ui.account.cardN')}</p>
      {!profiles.list.some(p => p.owner) && <p>{tr('ui.account.before')}</p>}
      <button className="main" onClick={() => go('login')}>{tr('ui.account.login')}</button>
      <div className="acct-links"><button className="link" onClick={() => go('class-menu')}>{tr('ui.klass2.menuTitle')}</button></div>
    </section>
  );
  const when = savedAt && new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', { hour: 'numeric', minute: '2-digit' }).format(savedAt);
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  const saved = me.owner !== account.id ? null : saveState === 'later' || offline ? <p className="acct-later">{tr('ui.account.later')}</p>
    : saveState === 'saved' ? <p className="acct-ok">{when ? tr('ui.account.saved', { when }) : tr('ui.account.savedNow')}</p> : null;
  return (
    <section className="card acct" aria-labelledby="acct-h">
      <h2 id="acct-h">{tr('ui.account.account')}</h2>
      {status}
      <p className="acct-mail">{maskEmail(account.email)}</p>
      {saved}
      {!me.owner && <div className="acct-ask">
        <p>{tr('ui.account.saveToo')}</p>
        <button className="main" disabled={busy} onClick={() => void run(linkCurrent, '')}>{tr('ui.account.saveDo')}</button>
      </div>}
      {me.owner && me.owner !== account.id && <p className="acct-later">{tr('ui.account.otherOwner')}</p>}
      {klass && <div className="k2-mine">
        <p>{tr('ui.klass2.inClass', { name: klass.name, coach: klass.coachName })}</p>
        {ask !== 'leave' && <button className="link" onClick={() => setAsk('leave')}>{tr('ui.klass2.leave')}</button>}
      </div>}
      {ask === 'leave' && klass && <div className="acct-ask" role="alertdialog" aria-labelledby="acct-q">
        <p id="acct-q">{tr('ui.klass2.leaveQ', { coach: klass.coachName })}</p>
        <div className="row">
          <button className="main" disabled={busy} onClick={() => void run(async () => { await cloud.leave(me.id); refresh(); }, 'ui.klass2.left')}>{tr('ui.klass2.leaveY')}</button>
          <button disabled={busy} onClick={() => setAsk(null)}>{tr('ui.account.cancel')}</button>
        </div>
      </div>}
      {!!mine.length && <button className="main" onClick={() => go('coach-class')}>{tr('ui.klass2.mine')}</button>}
      {ask === 'logout' && <div className="acct-ask" role="alertdialog" aria-labelledby="acct-q">
        <p id="acct-q">{tr('ui.account.logoutQ')}</p>
        <div className="row">
          <button className="main" disabled={busy} onClick={() => void run(() => logout(true), 'ui.account.loggedOut')}>{tr('ui.account.keep')}</button>
          <button disabled={busy} onClick={() => void run(() => logout(false), 'ui.account.loggedOut')}>{tr('ui.account.drop')}</button>
        </div>
      </div>}
      {ask === 'delete' && <div className="acct-ask" role="alertdialog" aria-labelledby="acct-q">
        <p id="acct-q">{tr('ui.account.deleteQ')}</p>
        <div className="row">
          <button className="red" disabled={busy} onClick={() => void run(deleteAll, 'ui.account.deleted')}>{tr('ui.account.deleteY')}</button>
          <button disabled={busy} onClick={() => setAsk(null)}>{tr('ui.account.cancel')}</button>
        </div>
      </div>}
      {!ask && <div className="acct-links">
        <button className="link" onClick={() => go('class-menu')}>{tr('ui.klass2.menuTitle')}</button>
        <button className="link" onClick={() => setAsk('logout')}>{tr('ui.account.logout')}</button>
        <button className="link coral" onClick={() => setAsk('delete')}>{tr('ui.account.delete')}</button>
      </div>}
    </section>
  );
}
