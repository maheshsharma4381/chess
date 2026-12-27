// Joining a coach's class from an invite link or a typed code (spec 2026-12-27 login and coach, section 5).
import { useEffect, useState } from 'react';
import { joinCode } from '../../core/invite.ts';
import { NAME_MAX } from '../../data/store.ts';
import type { ClassInfo } from '../../cloud/Cloud.ts';
import { useApp } from '../ctx.tsx';
import { Avatar, Page } from '../bits.tsx';
import { AFTER_LOGIN, JOIN, useCloud } from './useCloud.ts';

type Found = 'looking' | 'none' | 'fail' | { name: string; coachName: string };

export function Join() {
  const { tr, go, me, profiles } = useApp();
  const { cloud, account, linkProfile, refresh, setNote } = useCloud();
  const [code, setCode] = useState(() => sessionStorage.getItem(JOIN) ?? '');
  const [typed, setTyped] = useState('');
  const [found, setFound] = useState<Found | null>(code ? 'looking' : null);
  const [step, setStep] = useState<'card' | 'who' | 'switch'>('card');
  const [old, setOld] = useState<ClassInfo | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  // A profile saved with another account cannot join for this one.
  const choices = profiles.list.filter(p => !p.owner || p.owner === account?.id);
  const [who, setWho] = useState(() => (choices.find(p => p.id === me.id) ?? choices[0])?.id ?? '');
  const [nick, setNick] = useState(() => (choices.find(p => p.id === who))?.name ?? '');

  useEffect(() => {
    if (!code || !cloud) return;
    const c = joinCode(code);
    if (!c) { setFound('none'); return; }
    let live = true;
    setFound('looking');
    void cloud.classByCode(c).then(k => { if (live) setFound(k ?? 'none'); }, () => { if (live) setFound('fail'); });
    return () => { live = false; };
  }, [code, cloud]);

  const home = () => { sessionStorage.removeItem(JOIN); go('home'); };
  const join = async (pid: string, name: string, confirmed = false) => {
    const c = joinCode(code);
    if (!cloud || !c || typeof found !== 'object' || !found) return;
    setBusy(true); setErr('');
    try {
      await linkProfile(pid, name);
      const was = await cloud.classOf(pid);
      if (was && was.code !== c && !confirmed) { setOld(was); setStep('switch'); return; }
      await cloud.join(c, pid);
      sessionStorage.removeItem(JOIN);
      refresh();
      setNote(tr('ui.klass2.joined', { coach: found.coachName }));
      go('profile');
    } catch (e) {
      // The class went away after its card showed (archived or removed): the same calm line as a wrong code.
      if ((e as Error).message === 'no class') { sessionStorage.removeItem(JOIN); setFound('none'); }
      else setErr(tr('ui.klass2.fail'));
    }
    finally { setBusy(false); }
  };

  const typeCode = (
    <form className="login-form" onSubmit={e => { e.preventDefault(); const c = typed.trim().toUpperCase(); sessionStorage.setItem(JOIN, c); setCode(c); }}>
      <label htmlFor="k2-code">{tr('ui.klass2.code')}</label>
      <input id="k2-code" className="k2-typed" type="text" maxLength={5} autoCapitalize="characters" autoComplete="off" value={typed} onChange={e => setTyped(e.target.value)} />
      <button className="main" disabled={typed.trim().length !== 5}>{tr('ui.klass2.find')}</button>
    </form>
  );
  return (
    <Page here="join">
      {found === null ? <><h1>{tr('ui.klass2.enterCode')}</h1>{typeCode}</>
        : found === 'looking' ? <><h1>{tr('ui.klass2.menuTitle')}</h1><p aria-busy="true">{tr('ui.klass2.checking')}</p></>
        : found === 'none' || found === 'fail' ? <>
          <h1>{tr('ui.klass2.menuTitle')}</h1>
          <p role="alert">{tr(found === 'none' ? 'ui.klass2.noCode' : 'ui.klass2.fail')}</p>
          <div className="row"><button className="main" onClick={home}>{tr('ui.klass2.ok')}</button></div>
        </>
        : <>
          <h1>{tr('ui.klass2.invited', { coach: found.coachName })}</h1>
          <section className="card k2-invite">
            <h2>{found.name}</h2>
            <p>{tr('ui.klass2.sees')}</p>
            {step === 'card' && (!account ? <div className="row">
              <button className="main" onClick={() => { sessionStorage.setItem(AFTER_LOGIN, 'join'); go('login'); }}>{tr('ui.klass2.loginJoin')}</button>
              <button className="plain" onClick={home}>{tr('ui.klass2.notNow')}</button>
            </div> : !choices.length ? <p className="err">{tr('ui.account.otherOwner')}</p> : <div className="row">
              <button className="main" disabled={busy} onClick={() => choices.length > 1 ? setStep('who') : void join(choices[0]!.id, choices[0]!.name)}>{tr('ui.klass2.join')}</button>
              <button className="plain" onClick={home}>{tr('ui.klass2.notNow')}</button>
            </div>)}
            {step === 'who' && <form className="k2-who" onSubmit={e => { e.preventDefault(); void join(who, nick); }}>
              <fieldset>
                <legend>{tr('ui.klass2.who')}</legend>
                {choices.map(p => (
                  <label key={p.id}><input type="radio" name="k2-who" checked={who === p.id} onChange={() => { setWho(p.id); setNick(p.name); }} /><Avatar a={p.avatar} size={36} /><span>{p.name}</span></label>
                ))}
              </fieldset>
              <label htmlFor="k2-nick">{tr('ui.klass2.nick')}</label>
              <input id="k2-nick" type="text" maxLength={NAME_MAX} value={nick} onChange={e => setNick(e.target.value)} />
              <button className="main" disabled={busy || !who}>{tr('ui.klass2.join')}</button>
            </form>}
            {step === 'switch' && old && <div className="acct-ask" role="alertdialog" aria-labelledby="k2-sw">
              <p id="k2-sw">{tr('ui.klass2.switchQ', { old: old.coachName, new: found.coachName })}</p>
              <div className="row">
                <button className="main" disabled={busy} onClick={() => void join(who || choices[0]!.id, nick || choices[0]!.name, true)}>{tr('ui.klass2.switchY')}</button>
                <button className="plain" onClick={home}>{tr('ui.klass2.notNow')}</button>
              </div>
            </div>}
            {err && <p className="err" role="alert">{err}</p>}
          </section>
        </>}
    </Page>
  );
}
