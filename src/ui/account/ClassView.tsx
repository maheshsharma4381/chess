// The coach's class (spec 2026-12-27 login and coach, sections 5 and 6): the invite, then the students.
import { useEffect, useState } from 'react';
import { PUBLIC_URL } from '../../core/card.ts';
import { inviteLink, inviteText, waLink } from '../../core/invite.ts';
import type { ClassInfo, Member } from '../../cloud/Cloud.ts';
import { useApp } from '../ctx.tsx';
import { Avatar, Page } from '../bits.tsx';
import { useCloud } from './useCloud.ts';

/** The code and the two ways to send it. */
function Invite({ k }: { k: ClassInfo }) {
  const { tr, lang } = useApp();
  const [copied, setCopied] = useState(false);
  const link = inviteLink(PUBLIC_URL, k.code);
  const copy = async () => { try { await navigator.clipboard.writeText(link); setCopied(true); } catch { /* the code is on screen to read out */ } };
  return (
    <section className="card k2-inv" aria-labelledby="k2-inv-h">
      <h2 id="k2-inv-h">{tr('ui.klass2.invite')}</h2>
      <p className="k2-code-row"><span>{tr('ui.klass2.code')}</span> <strong className="k2-code">{k.code}</strong></p>
      <div className="row">
        <a className="btn main" href={waLink(inviteText(lang, PUBLIC_URL, k.code))} target="_blank" rel="noopener noreferrer">{tr('ui.klass2.wa')}</a>
        <button onClick={() => void copy()} aria-live="polite">{copied ? tr('ui.klass2.copied') : tr('ui.klass2.copy')}</button>
      </div>
    </section>
  );
}

export function ClassView() {
  const { tr, go } = useApp();
  const { cloud, mine, openClassId, setOpenClassId } = useCloud();
  const k = mine.find(x => x.id === openClassId) ?? mine[0];
  const [members, setMembers] = useState<Member[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!cloud || !k) return;
    let live = true;
    setMembers(null); setFailed(false);
    void cloud.members(k.id).then(m => { if (live) setMembers(m); }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [cloud, k]);
  if (!k) return (
    <Page here="coach-class">
      <h1>{tr('ui.klass2.mine')}</h1>
      <div className="row"><button className="main" onClick={() => go('class-new')}>{tr('ui.klass2.makeClass')}</button></div>
    </Page>
  );
  return (
    <Page here="coach-class">
      <h1>{k.name}</h1>
      {mine.length > 1 && <div className="chips" role="group">
        {mine.map(x => <button key={x.id} aria-pressed={x.id === k.id} onClick={() => setOpenClassId(x.id)}>{x.name}</button>)}
      </div>}
      {failed && <p role="alert">{tr('ui.klass2.fail')}</p>}
      {members && !members.length && <><Invite k={k} /><p className="k2-none">{tr('ui.klass2.empty')}</p></>}
      {members && !!members.length && <>
        <ul className="klass-list">
          {members.map(m => (
            <li key={m.profileId}><div className="klass-row"><Avatar a={m.avatar} size={40} /><strong>{m.nickname}</strong></div></li>
          ))}
        </ul>
        <Invite k={k} />
      </>}
    </Page>
  );
}
