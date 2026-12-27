// The coach's class (spec 2026-12-27 login and coach, sections 5 and 6): the invite, then the students.
import { useEffect, useState } from 'react';
import { PUBLIC_URL } from '../../core/card.ts';
import { inviteLink, inviteText, waLink } from '../../core/invite.ts';
import type { ClassInfo, Member } from '../../cloud/Cloud.ts';
import { header, rowLine, weekTotals } from '../../core/classView.ts';
import { weakestPart } from '../../core/card.ts';
import { today } from '../../core/srs.ts';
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

type Tr = (p: string, v?: Record<string, string | number | undefined>) => string;

/** "आज खेला · 1 सबक", "3 दिन से नहीं", or the week's counts. */
export function lineText(m: Member, d: number, week: boolean, tr: Tr): string {
  const counts = (x: { lessons: number; games: number; puzzles: number }) => [
    x.lessons && tr('ui.klass2.lessonsN', { n: x.lessons }), x.games && tr('ui.klass2.gamesN', { n: x.games }), x.puzzles && tr('ui.klass2.puzzlesN', { n: x.puzzles })
  ].filter(Boolean) as string[];
  if (week) { const w = counts(weekTotals(m)); return w.length ? w.join(' · ') : tr('ui.klass2.never'); }
  const r = rowLine(m, d);
  if (r.key === 'never') return tr('ui.klass2.never');
  if (r.key === 'away') return tr('ui.klass2.away', { n: r.n });
  return [tr('ui.klass2.todayLine'), ...counts(r)].join(' · ');
}

function Row({ m, d, week, open }: { m: Member; d: number; week: boolean; open(): void }) {
  const { tr } = useApp();
  const r = rowLine(m, d), part = m.summary && weakestPart(m.summary.parts);
  return (
    <li>
      <button className="klass-row" onClick={open}>
        <Avatar a={m.avatar} size={40} />
        <span className="n"><b>{m.nickname}</b><small><i className={'dot' + (r.key === 'today' ? '' : ' off')} aria-hidden="true" /> {lineText(m, d, week, tr)}</small></span>
        {part && <span className="chip">{tr('ui.stages.' + part)}</span>}
        {m.summary?.rating != null && <span className="rt">{m.summary.rating}</span>}
      </button>
    </li>
  );
}

export function ClassView() {
  const { tr, go } = useApp();
  const { cloud, mine, openClassId, setOpenClassId, setOpenStudentId } = useCloud();
  const [week, setWeek] = useState(false);
  const d = today();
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
        <p className="k2-head">{tr('ui.klass2.head', { n: header(members, d).n, k: header(members, d).today })}</p>
        <div className="chips" role="group">
          <button aria-pressed={!week} onClick={() => setWeek(false)}>{tr('ui.klass2.chipToday')}</button>
          <button aria-pressed={week} onClick={() => setWeek(true)}>{tr('ui.klass2.chipWeek')}</button>
        </div>
        <ul className="klass-list">
          {members.map(m => <Row key={m.profileId} m={m} d={d} week={week} open={() => { setOpenStudentId(m.profileId); go('coach-student'); }} />)}
        </ul>
        <Invite k={k} />
      </>}
    </Page>
  );
}
