// "पासवर्ड भूल गए?" (spec 2026-12-29 login first): a code by email, then the code and a new password. It logs in when done.
import { useEffect, useState } from 'react';
import { useApp } from '../ctx.tsx';
import { MIN_PASSWORD, type Cloud } from '../../cloud/Cloud.ts';
import { PasswordField } from './PasswordField.tsx';
import { clearPending, markPending } from './pending.ts';

interface Props {
  cloud: Cloud;
  email: string;
  onEmail(v: string): void;
  busy: boolean;
  /** Runs a server call with the login's own busy and error lines. */
  run(f: () => Promise<void>): Promise<void>;
  onError(text: string): void;
  /** Logged in with the new password: finish as any other login. */
  finish(): Promise<void>;
  onBack(): void;
}

export function ResetPassword({ cloud, email, onEmail, busy, run, onError, finish, onBack }: Props) {
  const { tr, lang } = useApp();
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [show, setShow] = useState(false);
  useEffect(() => { document.getElementById(sent ? 'reset-code' : 'login-email')?.focus(); }, [sent]);
  const send = () => {
    const e = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(e)) { onError(tr('ui.account.badEmail')); return; }
    void run(async () => {
      try { await cloud.sendReset(e, lang); } catch (x) {
        if ((x as Error).message !== 'wait') throw x;
        onError(tr('ui.account.codeWait')); return;
      }
      setCode(''); setSent(true);
    });
  };
  const save = () => {
    // Checked before the server is asked, since a code works only once.
    if (pw.length < MIN_PASSWORD) { onError(tr('ui.account.weak')); return; }
    if (pw !== pw2) { onError(tr('ui.account.pwMismatch')); return; }
    void run(async () => {
      markPending();
      try { await cloud.resetPassword(email.trim(), code, pw); } catch (x) {
        clearPending();
        const why = (x as Error).message;
        if (why === 'bad code') { onError(tr('ui.account.badCode')); return; }
        if (why === 'code used') { setSent(false); onError(tr('ui.account.resetAgain')); return; }
        throw x;
      }
      await finish();
    });
  };
  if (!sent) return (
    <form className="login-form" onSubmit={e => { e.preventDefault(); send(); }}>
      <p className="hint">{tr('ui.account.resetN')}</p>
      <label htmlFor="login-email">{tr('ui.account.email')}</label>
      <input id="login-email" type="email" inputMode="email" autoComplete="email" value={email} onChange={e => onEmail(e.target.value)} />
      <button className="main" disabled={busy || !email.trim()}>{tr('ui.account.sendCode')}</button>
      <button type="button" className="plain" disabled={busy} onClick={onBack}>{tr('ui.account.backToLogin')}</button>
    </form>
  );
  return (
    <form className="login-form" onSubmit={e => { e.preventDefault(); save(); }}>
      {/* The same words whether or not the email has an account, so nobody can find out who has one. */}
      <p className="hint" role="status">{tr('ui.account.resetSent', { email: email.trim() })}</p>
      <label htmlFor="reset-code">{tr('ui.account.code')}</label>
      <input id="reset-code" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} />
      <input type="email" autoComplete="username" value={email.trim()} readOnly hidden />
      <PasswordField id="reset-pw" label={tr('ui.account.pwNew')} value={pw} onChange={setPw} autoComplete="new-password" show={show} onShow={setShow} />
      <p className="hint">{tr('ui.account.pwHint')}</p>
      <PasswordField id="reset-pw2" label={tr('ui.account.pwAgain')} value={pw2} onChange={setPw2} autoComplete="new-password" show={show} />
      <button className="main" disabled={busy || code.length !== 6 || !pw || !pw2}>{tr('ui.account.resetDo')}</button>
      <button type="button" className="plain" disabled={busy} onClick={() => { setSent(false); onError(''); }}>{tr('ui.account.codeNew')}</button>
    </form>
  );
}
