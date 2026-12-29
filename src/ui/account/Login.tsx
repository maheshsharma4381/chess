// Login for adults (spec 2026-12-27 login and coach, section 3). Both ways in stay off until the 18+ tick.
import { useEffect, useRef, useState } from 'react';
import { raw } from '../../content/i18n/index.ts';
import type { Profile } from '../../data/store.ts';
import { useApp } from '../ctx.tsx';
import { Avatar, Page, Seg } from '../bits.tsx';
import { AFTER_LOGIN, JOIN, LOGIN_MODE, useCloud } from './useCloud.ts';
import { PasswordField } from './PasswordField.tsx';
import { ResetPassword } from './ResetPassword.tsx';
import { joinCode } from '../../core/invite.ts';
import type { Route } from '../ctx.tsx';
import { bindPending, clearPending, markPending, resumePending } from './pending.ts';
import { emailLogin, googleLogin, passwordReset } from '../../cloud/load.ts';
import { MIN_PASSWORD } from '../../cloud/Cloud.ts';

/** The password errors the Cloud names, and what the login says for each. */
const PW_ERRORS: Record<string, string> = { taken: 'ui.account.taken', weak: 'ui.account.weak', 'bad login': 'ui.account.badLogin', 'bad email': 'ui.account.badEmail' };

const MODES: ('in' | 'new')[] = ['in', 'new'];

interface Asking { choices: Profile[]; room: number; done(ids: string[]): void }

/** More than four would be on the phone: the adult picks which stay. */
function PickProfiles({ ask }: { ask: Asking }) {
  const { tr } = useApp();
  const [on, setOn] = useState<string[]>(ask.choices.slice(0, ask.room).map(p => p.id));
  const flip = (id: string) => setOn(x => x.includes(id) ? x.filter(y => y !== id) : x.length < ask.room ? [...x, id] : x);
  return (
    <section className="card" aria-labelledby="pick-h">
      <h2 id="pick-h">{tr('ui.account.pickQ', { max: ask.room })}</h2>
      <ul className="list pick">
        {ask.choices.map(p => (
          <li key={p.id}><label><input type="checkbox" checked={on.includes(p.id)} onChange={() => flip(p.id)} /><Avatar a={p.avatar} size={36} /><span>{p.name}</span></label></li>
        ))}
      </ul>
      <p>{tr('ui.account.pickN')}</p>
      <button className="main" disabled={!on.length} onClick={() => ask.done(on)}>{tr('ui.account.pickDo')}</button>
    </section>
  );
}

export function Login() {
  const { tr, lang, go, s, update } = useApp();
  const { cloud, account, afterLogin, setNote } = useCloud();
  const [adult, setAdult] = useState(false);
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  // Email and password, while codes by email are off: logging in, or making a new account.
  const [mode, setMode] = useState<'in' | 'new'>(() => {
    const m = sessionStorage.getItem(LOGIN_MODE);
    sessionStorage.removeItem(LOGIN_MODE);
    return m === 'new' ? 'new' : 'in';
  });
  // A new account is made in two short steps: the email (or Google) first, then the password.
  const [step, setStep] = useState<'email' | 'pw'>('email');
  const moved = useRef(false);
  const toStep = (x: 'email' | 'pw') => { moved.current = true; setStep(x); setErr(''); };
  useEffect(() => { if (moved.current) document.getElementById(step === 'pw' ? 'login-pw' : 'login-email')?.focus(); }, [step]);
  const [pw, setPw] = useState('');
  // A new account asks for the password twice: with no reset by email yet, a typo would lock the adult out.
  const [pw2, setPw2] = useState('');
  const [showPw, setShowPw] = useState(false);
  // The server wants the new account's email confirmed before it logs in.
  const [mailed, setMailed] = useState('');
  // "पासवर्ड भूल गए?" was asked: a code by email, or the honest answer while the server has no mailer.
  const [forgot, setForgot] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState<Asking | null>(null);
  // Logged in, but the saving after it failed (offline): only a retry is offered.
  const [stuck, setStuck] = useState(false);
  const codeBox = useRef<HTMLInputElement>(null);
  // Set while a login runs here, so the account arriving mid-way does not start a second one.
  const doing = useRef(false);
  // From an invite: whose class this login is for.
  const [coach, setCoach] = useState('');
  useEffect(() => {
    const c = joinCode(sessionStorage.getItem(JOIN) ?? '');
    if (!cloud || !c) return;
    let live = true;
    void cloud.classByCode(c).then(k => { if (live && k) setCoach(k.coachName); }, () => {});
    return () => { live = false; };
  }, [cloud]);
  const next = () => {
    // A login from the Welcome with no ready profile: the welcome goes on at its test-or-level step.
    if (!s.ready) update(x => { x.greeted = true; });
    const to = (sessionStorage.getItem(AFTER_LOGIN) ?? 'profile') as Route; sessionStorage.removeItem(AFTER_LOGIN); go(to);
  };

  const finish = async () => {
    try {
      await afterLogin((choices, room) => new Promise(done => setAsking({ choices, room, done: ids => { setAsking(null); done(ids); } })));
    } catch (e) {
      setAsking(null); setStuck(true);
      // The account is in: it finishes on its next open however long the internet is gone, and only for this account.
      const a = cloud?.account();
      if (a) bindPending(a.id);
      throw e;
    }
    // Only now: until here a closed app or a lost connection finishes the login on the next open.
    clearPending();
    setStuck(false);
    setNote(tr('ui.account.done'));
    next();
  };
  const run = async (f: () => Promise<void>, fail = 'ui.account.fail') => {
    doing.current = true; setBusy(true); setErr('');
    try { await f(); } catch { setErr(tr(fail)); } finally { doing.current = false; setBusy(false); }
  };

  // Back from Google's page: logged in, so finish here. Arriving logged in for no reason goes to the account.
  useEffect(() => {
    if (!cloud || !account || doing.current) return;
    if (resumePending(account.id)) void run(finish);
    else next();
  }, [cloud, account]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (sent) codeBox.current?.focus(); }, [sent]);

  if (!cloud) return <Page here="login"><h1>{tr('ui.account.login')}</h1><p role="alert">{tr('ui.account.fail')}</p></Page>;
  const google = () => run(async () => {
    markPending();
    await cloud.signInGoogle(location.href.split('#')[0] + '#login');
    // The fake logs in at once; the real one has left the page by now.
    if (cloud.account()) await finish();
  });
  const send = () => {
    const e = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(e)) { setErr(tr('ui.account.badEmail')); return; }
    void run(async () => { await cloud.sendCode(e); setSent(true); });
  };
  const verify = () => run(async () => {
    markPending();
    try { await cloud.verifyCode(email.trim(), code.trim()); } catch { clearPending(); setErr(tr('ui.account.badCode')); return; }
    await finish();
  });
  // Codes by email wait for the server's mailer (owner setup step 4): until then, email and password.
  const withEmail = emailLogin();
  // Google waits for its provider on the server (owner setup step 1): a button that leads to an error page is worse than none.
  const withGoogle = googleLogin();
  const byPassword = () => {
    const e = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(e)) { setErr(tr('ui.account.badEmail')); return; }
    if (mode === 'new' && step === 'email') { toStep('pw'); return; }
    if (mode === 'new' && pw.length < MIN_PASSWORD) { setErr(tr('ui.account.weak')); return; }
    if (mode === 'new' && pw !== pw2) { setErr(tr('ui.account.pwMismatch')); return; }
    void run(async () => {
      markPending();
      try {
        if (mode === 'in') await cloud.signIn(e, pw);
        else if (!await cloud.signUp(e, pw)) { clearPending(); setMode('in'); setStep('email'); setPw(''); setMailed(e); return; }
      } catch (x) {
        const known = PW_ERRORS[(x as Error).message];
        if (!known) throw x;
        clearPending(); setErr(tr(known)); return;
      }
      await finish();
    });
  };
  const pickMode = (m: 'in' | 'new') => { setMode(m); setStep('email'); setErr(''); setMailed(''); setForgot(false); setPw2(''); };
  // The 18+ tick only where an account can be made: a new account, Google, and email codes. A password login is an account made with it.
  const making = mode === 'new' && !withEmail, second = making && step === 'pw';
  // It sits under the email, before every button that needs it; a password login needs it only for Google, below the form.
  const tickInForm = (making && !second) || (withEmail && !sent);
  const tick = <label className="tick">
    <input type="checkbox" checked={adult} onChange={e => setAdult(e.target.checked)} />
    <span>{tr('ui.account.adult')}</span>
  </label>;
  const resetting = forgot && passwordReset() && !withEmail;
  const what = raw<string[]>(lang, 'ui.account.whatList');
  return (
    <Page here="login" onBack={resetting ? () => pickMode('in') : second ? () => toStep('email') : undefined}>
      <div className="login">
      <h1>{tr(resetting ? 'ui.account.resetH' : making ? 'ui.account.newAccount' : 'ui.account.login')}</h1>
      {coach && <p className="k2-for">{tr('ui.klass2.forClass', { coach })}</p>}
      {asking ? <PickProfiles ask={asking} /> : account && stuck ? <>
        {err && <p className="err" role="alert">{err}</p>}
        <button className="main wide" disabled={busy} onClick={() => void run(finish)}>{tr('ui.account.retry')}</button>
        {busy && <p aria-live="polite">{tr('ui.account.busy')}</p>}
      </> : resetting ? <>
        <ResetPassword cloud={cloud} email={email} onEmail={setEmail} busy={busy} run={run} onError={setErr} finish={finish} onBack={() => pickMode('in')} />
        {busy && <p aria-live="polite">{tr('ui.account.busy')}</p>}
        {err && <p className="err" role="alert">{err}</p>}
      </> : <>
        {!withEmail && <Seg value={mode} values={MODES} labels={[tr('ui.account.tabIn'), tr('ui.account.tabNew')]} label={tr('ui.account.tabs')} onPick={pickMode} />}
        {coach && !second && <p className="k2-parent">{tr('ui.klass2.parent')}</p>}
        {!withEmail ? (
          <form className="login-form" onSubmit={e => { e.preventDefault(); byPassword(); }}>
            {mailed && <p role="status">{tr('ui.account.checkMail', { email: mailed })}</p>}
            {second ? <>
              <p className="login-as"><span>{email.trim()}</span><button type="button" className="link" disabled={busy} onClick={() => toStep('email')}>{tr('ui.account.change')}</button></p>
              {/* Lets a password manager save the new password with its email. */}
              <input type="email" autoComplete="username" value={email.trim()} readOnly hidden />
            </> : <>
              <label htmlFor="login-email">{tr('ui.account.email')}</label>
              <input id="login-email" type="email" inputMode="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} />
              {tickInForm && tick}
            </>}
            {(!making || second) && <PasswordField id="login-pw" label={tr('ui.account.password')} value={pw} onChange={setPw} autoComplete={mode === 'new' ? 'new-password' : 'current-password'} show={showPw} onShow={setShowPw} />}
            {second && <p className="hint">{tr('ui.account.pwHint')}</p>}
            {second && <PasswordField id="login-pw2" label={tr('ui.account.pwAgain')} value={pw2} onChange={setPw2} autoComplete="new-password" show={showPw} />}
            <button className="main" disabled={(making && !adult) || busy || !email.trim() || ((!making || second) && !pw) || (second && !pw2)}>{tr(making && !second ? 'ui.account.next' : making ? 'ui.account.create' : 'ui.account.verify')}</button>
            {mode === 'in' && <button type="button" className="plain" onClick={() => { setForgot(true); setErr(''); }}>{tr('ui.account.forgot')}</button>}
            {mode === 'in' && forgot && <p className="hint" role="status">{tr('ui.account.forgotN')}</p>}
            {second && <p className="hint">{tr('ui.account.pwKeep')}</p>}
          </form>
        ) : !sent ? (
          <form className="login-form" onSubmit={e => { e.preventDefault(); send(); }}>
            <label htmlFor="login-email">{tr('ui.account.email')}</label>
            <input id="login-email" type="email" inputMode="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} />
            {tickInForm && tick}
            <button className="main" disabled={!adult || busy || !email.trim()}>{tr('ui.account.sendCode')}</button>
          </form>
        ) : (
          <form className="login-form" onSubmit={e => { e.preventDefault(); void verify(); }}>
            <p>{tr('ui.account.codeSent', { email: email.trim() })}</p>
            <label htmlFor="login-code">{tr('ui.account.code')}</label>
            <input id="login-code" ref={codeBox} type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} />
            <div className="row">
              <button className="main" disabled={!adult || busy || code.length !== 6}>{tr('ui.account.verify')}</button>
              <button type="button" className="plain" disabled={busy} onClick={() => { setSent(false); setCode(''); setErr(''); }}>{tr('ui.account.otherEmail')}</button>
            </div>
          </form>
        )}
        {busy && <p aria-live="polite">{tr('ui.account.busy')}</p>}
        {err && <p className="err" role="alert">{err}</p>}
        {withGoogle && !second && <>
          <p className="or" aria-hidden="true">{tr('ui.account.or')}</p>
          {!tickInForm && tick}
          <button className="wide google" disabled={!adult || busy} onClick={() => void google()}>{tr('ui.account.google')}</button>
        </>}
        <details className="fold what">
          <summary>{tr('ui.account.what')}</summary>
          <ul>{what.map((x, k) => <li key={k}>{x}</li>)}</ul>
        </details>
      </>}
      </div>
    </Page>
  );
}
