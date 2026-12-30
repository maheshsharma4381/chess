// One student, for the coach (spec 2026-12-27 login and coach, section 6). Only the summary row: never the saved state.
import { useEffect, useState } from 'react';
import type { GamePhase } from '../../core/types.ts';
import type { Member } from '../../cloud/Cloud.ts';
import { weekTotals } from '../../core/classView.ts';
import { weakestPart } from '../../core/card.ts';
import { today } from '../../core/srs.ts';
import { raw } from '../../content/i18n/index.ts';
import { useApp } from '../ctx.tsx';
import { Avatar, Page } from '../bits.tsx';
import { useCloud } from './useCloud.ts';
import type { CoachHw } from '../../core/homework.ts';
import { HomeworkList } from './ClassView.tsx';
import { GiveHomework } from './GiveHomework.tsx';

const PARTS: GamePhase[] = ['opening', 'middlegame', 'endgame'];

export function StudentView() {
  const { tr, lang, go } = useApp();
  const { cloud, mine, openClassId, openStudentId } = useCloud();
  const k = mine.find(x => x.id === openClassId) ?? mine[0];
  const [m, setM] = useState<Member | null | undefined>(undefined);
  const [asking, setAsking] = useState(false);
  const [failed, setFailed] = useState(false);
  const [hws, setHws] = useState<CoachHw[]>([]);
  const [giving, setGiving] = useState(false);
  const [note, setNote] = useState('');
  const [bump, setBump] = useState(0);
  useEffect(() => {
    if (!cloud || !k) return;
    let live = true;
    void Promise.all([cloud.members(k.id), cloud.classHomework(k.id)]).then(([ms, h]) => {
      if (!live) return;
      const x = ms.find(y => y.profileId === openStudentId) ?? null;
      setM(x); setHws(x ? h.filter(hw => x.hw.some(p => p.id === hw.id)) : []);
    }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [cloud, k, openStudentId, bump]);
  if (!k || m === null) return <Page here="coach-student"><h1>{tr('ui.klass2.mine')}</h1><p>{tr('ui.klass.notFound')}</p></Page>;
  if (!m) return <Page here="coach-student"><h1>{tr('ui.klass2.mine')}</h1>{failed ? <p role="alert">{tr('ui.klass2.fail')}</p> : <p aria-busy="true">{tr('ui.loading')}</p>}</Page>;
  const s = m.summary, d = today(), wd = raw<string[]>(lang, 'ui.wd'), levels = raw<string[]>(lang, 'ui.strs');
  const remove = async () => {
    try { await cloud!.removeMember(k.id, m.profileId); go('coach-class'); } catch { setFailed(true); }
  };
  const ago = (x: number) => x >= d ? tr('ui.klass.today') : x === d - 1 ? tr('ui.klass.yesterday') : tr('ui.klass.days', { n: d - x });
  const fmt = new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const t = weekTotals(m), max = Math.max(3, ...(s?.days ?? []).map(x => x.lessons + x.games + x.puzzles + x.fixed));
  const part = s && weakestPart(s.parts);
  return (
    <Page here="coach-student">
      <div className="me">
        <Avatar a={m.avatar} size={64} />
        <div className="me-txt">
          <h1>{m.nickname}</h1>
          {s && <p>{[s.rating != null && tr('ui.klass2.rating', { n: s.rating }), `${tr('ui.puzzleRating')} ${s.puzzle}`].filter(Boolean).join(' · ')}</p>}
          {s?.lastActive != null && <p className="k2-when">{tr('ui.klass2.last', { when: ago(s.lastActive) })}</p>}
        </div>
      </div>
      {!s ? <p>{tr('ui.klass2.noSummary')}</p> : <>
        <section aria-labelledby="k2-wk">
          <h2 id="k2-wk">{tr('ui.klass2.week')}</h2>
          <div className="days" role="img" aria-label={tr('ui.klass2.chart') + ': ' + s.days.map(x => x.lessons + x.games + x.puzzles + x.fixed).join(', ')}>
            {s.days.map(x => (
              <div key={x.d} aria-hidden="true"><b style={{ height: `${Math.round(100 * (x.lessons + x.games + x.puzzles + x.fixed) / max)}%` }} /><span>{wd[(x.d + 4) % 7]}</span></div>
            ))}
          </div>
          <dl className="week3 four k2-counts">
            {([['cLessons', t.lessons], ['cGames', t.games], ['cPuzzles', t.puzzles], ['cFixed', t.fixed]] as const).map(([key, n]) => (
              <div key={key}><dt>{tr('ui.klass2.' + key)}</dt><dd>{n}</dd></div>
            ))}
          </dl>
        </section>
        <section aria-labelledby="k2-parts">
          <h2 id="k2-parts">{tr('ui.klass.parts')}</h2>
          {PARTS.map((p, i) => {
            const v = s.parts[i] ?? null, name = tr('ui.stages.' + p);
            return (
              <div className="bar" key={p}>
                <span>{name}</span>
                {v == null ? <em>{tr('ui.few')}</em> : <><div role="img" aria-label={`${name}: ${v}%`}><b style={{ width: `${v}%` }} /></div><strong>{v}%</strong></>}
              </div>
            );
          })}
          {part && <p>{tr('ui.klass2.weakPart', { part: tr('ui.stages.' + part), n: s.parts[PARTS.indexOf(part)]! })}</p>}
        </section>
        {s.weak && <section><h2>{tr('ui.klass.weak', { n: s.weakN })}</h2><p>{tr('review.weak.' + s.weak)}</p></section>}
        <section aria-labelledby="k2-games">
          <h2 id="k2-games">{tr('ui.klass2.lastGames')}</h2>
          {!s.last.length ? <p>{tr('ui.klass2.noGames')}</p> : <ul className="list games">
            {s.last.map((g, i) => (
              <li key={i}><span>{g.ladder !== undefined ? raw<string[]>(lang, 'ui.ladder.names')[g.ladder] : tr('review.vsCoach', { level: typeof g.opp === 'number' ? levels[g.opp] : '' })} · {tr(g.result === 'win' ? 'ui.won' : g.result === 'loss' ? 'ui.lost' : 'ui.draw')}</span>
                <small>{[fmt.format(g.date * 864e5), g.acc != null && tr('review.accuracy', { n: g.acc })].filter(Boolean).join(' · ')}</small></li>
            ))}
          </ul>}
        </section>
      </>}
      <section aria-labelledby="k2-hw-h">
        <h2 id="k2-hw-h">{tr('ui.homework.chip')}</h2>
        <HomeworkList hws={hws} members={[m]} only={m.profileId} />
        <p className="acct-note" role="status">{note}</p>
        <button className="main" onClick={() => { setNote(''); setGiving(true); }}>{tr('ui.homework.giveTo', { name: m.nickname })}</button>
      </section>
      {giving && <GiveHomework k={k} members={[m]} only={m.profileId} onClose={sent => { setGiving(false); if (sent) { setNote(tr('ui.homework.sent')); setBump(b => b + 1); } }} />}
      {failed && <p role="alert">{tr('ui.klass2.fail')}</p>}
      {asking ? <div className="acct-ask" role="alertdialog" aria-labelledby="k2-rm">
        <p id="k2-rm">{tr('ui.klass2.removeQ', { name: m.nickname })}</p>
        <div className="row"><button className="red" onClick={() => void remove()}>{tr('ui.klass2.removeY')}</button><button onClick={() => setAsking(false)}>{tr('ui.account.cancel')}</button></div>
      </div> : <div className="row"><button onClick={() => setAsking(true)}>{tr('ui.klass2.remove')}</button></div>}
    </Page>
  );
}
