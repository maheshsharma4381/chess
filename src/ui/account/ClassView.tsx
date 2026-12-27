// The coach's class (spec 2026-12-27 login and coach, sections 5 and 6): the invite, then the students.
import { useEffect, useState } from 'react';
import { PUBLIC_URL } from '../../core/card.ts';
import { inviteLink, inviteText, waLink } from '../../core/invite.ts';
import type { ClassInfo, LiveState, Member } from '../../cloud/Cloud.ts';
import { activityText, busy } from '../../core/live.ts';
import { header, rowLine, weekTotals } from '../../core/classView.ts';
import { weakestPart } from '../../core/card.ts';
import { today } from '../../core/srs.ts';
import type { CoachHw } from '../../core/homework.ts';
import { hwDue, hwWhat } from './useCoachHomework.ts';
import { GiveHomework } from './GiveHomework.tsx';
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

function Row({ m, d, week, live, open }: { m: Member; d: number; week: boolean; live?: LiveState; open(): void }) {
  const { tr, lang } = useApp();
  const r = rowLine(m, d), part = m.summary && weakestPart(m.summary.parts);
  return (
    <li>
      <button className="klass-row" onClick={open}>
        <Avatar a={m.avatar} size={40} />
        <span className="n"><b>{m.nickname} {live && <span className="live-pill">{tr('ui.live.pill')}</span>}</b>
          {/* In the app but off the board says little: the day's line stays, after the pill. */}
          <small>{busy(live) ? activityText(live!, tr, lang) : <><i className={'dot' + (r.key === 'today' ? '' : ' off')} aria-hidden="true" /> {lineText(m, d, week, tr)}</>}</small></span>
        {part && <span className="chip">{tr('ui.stages.' + part)}</span>}
        {m.summary?.rating != null && <span className="rt">{m.summary.rating}</span>}
      </button>
    </li>
  );
}

/** The coach's view of each homework: how many finished, are on it, have not started; and a reminder. */
export function HomeworkList({ hws, members, only }: { hws: CoachHw[]; members: Member[]; only?: string }) {
  const { tr, lang } = useApp();
  const { cloud } = useCloud();
  const [reminded, setReminded] = useState<string[]>([]);
  if (!hws.length) return <p className="k2-none">{tr('ui.homework.none')}</p>;
  const remind = async (hw: string, pid: string) => { try { await cloud!.nudge(hw, pid); setReminded(x => [...x, hw + ':' + pid]); } catch { /* the button stays */ } };
  return (
    <ul className="k2-hw">
      {hws.map(h => {
        const rows = members.filter(m => !only || m.profileId === only).flatMap(m => {
          const p = m.hw.find(x => x.id === h.id);
          return p ? [{ m, p, st: p.done >= p.total ? 'done' : p.done > 0 ? 'going' : 'not' } as const] : [];
        });
        const n = (st: string) => rows.filter(r => r.st === st).length;
        const due = hwDue(h, lang);
        return (
          <li key={h.id} className="card">
            <h3>{hwWhat(h, lang)}</h3>
            <p className="k2-when">{'late' in due ? tr('ui.klass2.away', { n: due.late }) : tr('ui.homework.dueOn', { due: due.due })}</p>
            {!only && <p className="k2-hw-n">{tr('ui.homework.counts', { a: n('done'), b: n('going'), c: n('not') })}</p>}
            <ul className="k2-hw-who">
              {rows.map(({ m, p, st }) => (
                <li key={m.profileId}>
                  <span>{!only && <b>{m.nickname}</b>} {st === 'done' ? tr('ui.homework.sDone') : st === 'going' ? tr('ui.homework.sGoing', { done: p.done, total: p.total }) : tr('ui.homework.sNot')}</span>
                  {st === 'not' && (reminded.includes(h.id + ':' + m.profileId)
                    ? <small className="acct-ok">{tr('ui.homework.reminded')}</small>
                    : <button className="link" onClick={() => void remind(h.id, m.profileId)}>{tr('ui.homework.remind')}</button>)}
                </li>
              ))}
            </ul>
          </li>
        );
      })}
    </ul>
  );
}

export function ClassView() {
  const { tr, go } = useApp();
  const { cloud, mine, openClassId, setOpenClassId, setOpenStudentId } = useCloud();
  const [view, setView] = useState<'today' | 'week' | 'hw'>('today');
  const [giving, setGiving] = useState(false);
  const [note, setNote] = useState('');
  const [bump, setBump] = useState(0);
  const d = today();
  const k = mine.find(x => x.id === openClassId) ?? mine[0];
  const [members, setMembers] = useState<Member[] | null>(null);
  const [hws, setHws] = useState<CoachHw[]>([]);
  const [failed, setFailed] = useState(false);
  const [live, setLive] = useState<Record<string, LiveState>>({});
  useEffect(() => { if (!cloud || !k) return; setLive({}); return cloud.watchClass(k.id, setLive); }, [cloud, k]);
  useEffect(() => {
    if (!cloud || !k) return;
    let live = true;
    setFailed(false);
    void Promise.all([cloud.members(k.id), cloud.classHomework(k.id)]).then(([m, h]) => { if (live) { setMembers(m); setHws(h); } }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [cloud, k, bump]);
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
        {mine.map(x => <button key={x.id} aria-pressed={x.id === k.id} onClick={() => { setMembers(null); setOpenClassId(x.id); }}>{x.name}</button>)}
      </div>}
      {failed && <p role="alert">{tr('ui.klass2.fail')}</p>}
      {members && !members.length && <><Invite k={k} /><p className="k2-none">{tr('ui.klass2.empty')}</p></>}
      {members && !!members.length && <>
        <p className="k2-head">{tr('ui.klass2.head', { n: header(members, d).n, k: header(members, d).today })}</p>
        <div className="chips" role="group">
          <button aria-pressed={view === 'today'} onClick={() => setView('today')}>{tr('ui.klass2.chipToday')}</button>
          <button aria-pressed={view === 'week'} onClick={() => setView('week')}>{tr('ui.klass2.chipWeek')}</button>
          <button aria-pressed={view === 'hw'} onClick={() => setView('hw')}>{tr('ui.homework.chip')}</button>
        </div>
        <p className="acct-note" role="status">{note}</p>
        <button className="main" onClick={() => { setNote(''); setGiving(true); }}>{tr('ui.homework.give')}</button>
        {view === 'hw' ? <HomeworkList hws={hws} members={members} />
          : <ul className="klass-list">
            {members.map(m => <Row key={m.profileId} m={m} d={d} week={view === 'week'} live={live[m.profileId]} open={() => { setOpenStudentId(m.profileId); go(busy(live[m.profileId]) ? 'live' : 'coach-student'); }} />)}
          </ul>}
        <Invite k={k} />
        {giving && <GiveHomework k={k} members={members} onClose={sent => { setGiving(false); if (sent) { setNote(tr('ui.homework.sent')); setBump(b => b + 1); } }} />}
      </>}
    </Page>
  );
}
