// "मेरी क्लास बनाइए" (spec 2026-12-27 login and coach, section 5).
import { useState } from 'react';
import { useApp } from '../ctx.tsx';
import { Page } from '../bits.tsx';
import { useCloud } from './useCloud.ts';

export function NewClass() {
  const { tr, go } = useApp();
  const { cloud, refresh, setOpenClassId } = useCloud();
  const [name, setName] = useState('');
  const [coach, setCoach] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const make = async () => {
    if (!cloud || !name.trim() || !coach.trim()) return;
    setBusy(true); setErr('');
    try {
      const k = await cloud.makeClass(name.trim(), coach.trim());
      setOpenClassId(k.id); refresh(); go('coach-class');
    } catch (e) { setErr(tr((e as Error).message === 'limit' ? 'ui.klass2.limit' : 'ui.klass2.fail')); }
    finally { setBusy(false); }
  };
  return (
    <Page here="class-new">
      <h1>{tr('ui.klass2.newTitle')}</h1>
      <form className="login-form" onSubmit={e => { e.preventDefault(); void make(); }}>
        <label htmlFor="k2-name">{tr('ui.klass2.className')}</label>
        <input id="k2-name" type="text" maxLength={40} autoComplete="off" value={name} onChange={e => setName(e.target.value)} />
        <label htmlFor="k2-coach">{tr('ui.klass2.coachName')}</label>
        <input id="k2-coach" type="text" maxLength={30} autoComplete="name" value={coach} onChange={e => setCoach(e.target.value)} />
        <button className="main" disabled={busy || !name.trim() || !coach.trim()}>{tr('ui.klass2.make')}</button>
      </form>
      {err && <p className="err" role="alert">{err}</p>}
    </Page>
  );
}
