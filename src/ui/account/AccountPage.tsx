// मेरा खाता: the phone's profiles, the password, the other phones and delete (spec 2026-12-28 account page).
import { useEffect, useState } from 'react';
import { MIN_PASSWORD } from '../../cloud/Cloud.ts';
import { useApp } from '../ctx.tsx';
import { Avatar, Page } from '../bits.tsx';
import { maskEmail } from './AccountCard.tsx';
import { useCloud } from './useCloud.ts';

/** The password errors the Cloud names, and what this page says for each. */
const PW_ERRORS: Record<string, string> = { 'bad login': 'ui.account.pwWrong', weak: 'ui.account.weak', same: 'ui.account.pwSame' };

function Password() {
  const { tr } = useApp();
  const { cloud } = useCloud();
  const [now, setNow] = useState('');
  const [next, setNext] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);
  const change = async () => {
    setErr(''); setDone(false);
    if (next.length < MIN_PASSWORD) { setErr(tr('ui.account.weak')); return; }
    if (next === now) { setErr(tr('ui.account.pwSame')); return; }
    setBusy(true);
    try {
      await cloud!.changePassword(now, next);
      setNow(''); setNext(''); setDone(true);
    } catch (x) {
      setErr(tr(PW_ERRORS[(x as Error).message] ?? 'ui.account.netFail'));
    } finally { setBusy(false); }
  };
  const type = show ? 'text' : 'password';
  return (
    <section className="card" aria-labelledby="pw-h">
      <h2 id="pw-h">{tr('ui.account.pwH')}</h2>
      <form className="login-form" onSubmit={e => { e.preventDefault(); void change(); }}>
        <label htmlFor="pw-now">{tr('ui.account.pwNow')}</label>
        <input id="pw-now" type={type} autoComplete="current-password" value={now} onChange={e => setNow(e.target.value)} />
        <label htmlFor="pw-new">{tr('ui.account.pwNew')}</label>
        <input id="pw-new" type={type} autoComplete="new-password" value={next} onChange={e => setNext(e.target.value)} />
        <p className="hint">{tr('ui.account.pwHint')}</p>
        <label className="tick"><input type="checkbox" checked={show} onChange={e => setShow(e.target.checked)} /><span>{tr('ui.account.showPw')}</span></label>
        <button className="main" disabled={busy || !now || !next}>{tr('ui.account.pwDo')}</button>
        {busy && <p aria-live="polite">{tr('ui.account.busy')}</p>}
        {err && <p className="err" role="alert">{err}</p>}
        {done && <p className="acct-note" role="status">{tr('ui.account.pwDone')}</p>}
      </form>
    </section>
  );
}

function Others() {
  const { tr } = useApp();
  const { cloud } = useCloud();
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<'' | 'done' | 'fail'>('');
  const run = async () => {
    setBusy(true); setSaid('');
    try { await cloud!.signOutOthers(); setSaid('done'); } catch { setSaid('fail'); } finally { setBusy(false); }
  };
  return (
    <section className="card" aria-labelledby="others-h">
      <h2 id="others-h">{tr('ui.account.othersH')}</h2>
      <p>{tr('ui.account.othersN')}</p>
      <button disabled={busy} onClick={() => void run()}>{tr('ui.account.othersDo')}</button>
      {said && <p className={said === 'done' ? 'acct-note' : 'err'} role="status">{tr(said === 'done' ? 'ui.account.othersDone' : 'ui.account.netFail')}</p>}
    </section>
  );
}

function Profiles() {
  const { tr, profiles } = useApp();
  const { account, linkProfile } = useCloud();
  const [busy, setBusy] = useState('');
  const [fail, setFail] = useState(false);
  const save = async (id: string, name: string) => {
    setBusy(id); setFail(false);
    try { await linkProfile(id, name); } catch { setFail(true); } finally { setBusy(''); }
  };
  return (
    <section className="card" aria-labelledby="pp-h">
      <h2 id="pp-h">{tr('ui.profiles')}</h2>
      <ul className="acct-profiles" aria-labelledby="pp-h">
        {profiles.list.map(p => (
          <li key={p.id}>
            <Avatar a={p.avatar} size={36} />
            <span className="who"><b>{p.name}</b>
              <small className={p.owner === account?.id ? 'acct-ok' : undefined}>{tr(!p.owner ? 'ui.account.pPhone' : p.owner === account?.id ? 'ui.account.pOnline' : 'ui.account.pOther')}</small>
            </span>
            {!p.owner && <button disabled={!!busy} onClick={() => void save(p.id, p.name)}>{tr('ui.account.pSave')}</button>}
          </li>
        ))}
      </ul>
      {fail && <p className="err" role="alert">{tr('ui.account.netFail')}</p>}
    </section>
  );
}

function Delete() {
  const { tr, go } = useApp();
  const { deleteAll, setNote } = useCloud();
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState(false);
  const run = async () => {
    setBusy(true); setFail(false);
    try { await deleteAll(); setNote(tr('ui.account.deleted')); go('profile'); }
    catch { setAsk(false); setFail(true); /* nothing changed; the account is still here */ }
    finally { setBusy(false); }
  };
  return (
    <section className="card" aria-labelledby="del-h">
      <h2 id="del-h">{tr('ui.account.dangerH')}</h2>
      {ask ? <div className="acct-ask" role="alertdialog" aria-labelledby="del-q">
        <p id="del-q">{tr('ui.account.deleteQ')}</p>
        <div className="row">
          <button className="red" disabled={busy} onClick={() => void run()}>{tr('ui.account.deleteY')}</button>
          <button disabled={busy} onClick={() => setAsk(false)}>{tr('ui.account.cancel')}</button>
        </div>
      </div> : <button className="link coral" onClick={() => setAsk(true)}>{tr('ui.account.delete')}</button>}
      {fail && <p className="err" role="alert">{tr('ui.account.netFail')}</p>}
    </section>
  );
}

export function AccountPage() {
  const { tr, go } = useApp();
  const { cloud, account } = useCloud();
  // Logged out (here, or by delete): the login lives on the card.
  useEffect(() => { if (cloud && !account) go('profile'); }, [cloud, account, go]);
  if (!cloud || !account) return <Page here="account"><h1>{tr('ui.account.manage')}</h1></Page>;
  return (
    <Page here="account">
      <h1>{tr('ui.account.manage')}</h1>
      <p className="acct-mail">{maskEmail(account.email)}</p>
      <Profiles />
      <Password />
      <Others />
      <Delete />
    </Page>
  );
}
