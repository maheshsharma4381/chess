// The coach gives homework (spec 2026-12-27 login and coach, section 7): to whom, what, by when.
import { useEffect, useRef, useState } from 'react';
import type { ClassInfo, Member } from '../../cloud/Cloud.ts';
import { dueDay, GAME_TARGET, type HwKind } from '../../core/homework.ts';
import { LESSONS, LESSON_IDS } from '../../core/lessons.ts';
import { THEMES } from '../../content/puzzles.ts';
import { today } from '../../core/srs.ts';
import { useApp } from '../ctx.tsx';
import { Seg } from '../bits.tsx';
import { useCloud } from './useCloud.ts';

const KINDS: HwKind[] = ['lesson', 'puzzles', 'game'];
const COUNTS = [5, 10, 20];
const DUES = ['tomorrow', 'friday', 'week'] as const;

export function GiveHomework({ k, members, only, onClose }: { k: ClassInfo; members: Member[]; only?: string; onClose(sent: boolean): void }) {
  const { tr, lang } = useApp();
  const { cloud } = useCloud();
  const [whole, setWhole] = useState(!only);
  const [who, setWho] = useState<string[]>(only ? [only] : []);
  const [kind, setKind] = useState<HwKind>('puzzles');
  const [lesson, setLesson] = useState(LESSON_IDS[0]!);
  const [theme, setTheme] = useState<string>('fork');
  const [count, setCount] = useState(10);
  const [due, setDue] = useState<(typeof DUES)[number]>('tomorrow');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.focus(); }, []);

  const send = async () => {
    if (!cloud) return;
    if (!whole && !who.length) { setErr(tr('ui.homework.pickOne')); return; }
    setBusy(true); setErr('');
    try {
      const target = kind === 'lesson' ? lesson : kind === 'puzzles' ? theme : GAME_TARGET;
      const base = { classId: k.id, kind, target, count: kind === 'puzzles' ? count : 1, due: dueDay(due, today()) };
      for (const profileId of whole ? [null] : who) await cloud.giveHomework({ ...base, profileId });
      onClose(true);
    } catch { setErr(tr('ui.homework.fail')); setBusy(false); }
  };
  return (
    <div className="pcard-veil" onClick={() => onClose(false)}>
      <div ref={box} tabIndex={-1} className="sheet" role="dialog" aria-modal="true" aria-labelledby="hw-h" onClick={e => e.stopPropagation()}
        onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); onClose(false); } }}>
        <h2 id="hw-h">{tr('ui.homework.sheet')}</h2>
        <fieldset>
          <legend>{tr('ui.homework.whom')}</legend>
          <label><input type="checkbox" checked={whole} onChange={e => setWhole(e.target.checked)} />{tr('ui.homework.whole')}</label>
          {!whole && members.map(m => (
            <label key={m.profileId}><input type="checkbox" checked={who.includes(m.profileId)} onChange={() => setWho(x => x.includes(m.profileId) ? x.filter(y => y !== m.profileId) : [...x, m.profileId])} />{m.nickname}</label>
          ))}
        </fieldset>
        <p className="sheet-l">{tr('ui.homework.what')}</p>
        <Seg value={kind} values={KINDS} labels={[tr('ui.homework.kLesson'), tr('ui.homework.kPuzzles'), tr('ui.homework.kGame')]} label={tr('ui.homework.what')} onPick={setKind} />
        {kind === 'lesson' && <label className="sheet-f">{tr('ui.homework.lesson')}
          <select value={lesson} onChange={e => setLesson(e.target.value)}>
            {LESSON_IDS.map(id => <option key={id} value={id}>{LESSONS[id]!.text[lang].title}</option>)}
          </select>
        </label>}
        {kind === 'puzzles' && <>
          <label className="sheet-f">{tr('ui.homework.theme')}
            <select value={theme} onChange={e => setTheme(e.target.value)}>
              {THEMES.map(x => <option key={x} value={x}>{tr('ui.pzThemes.' + x)}</option>)}
            </select>
          </label>
          <p className="sheet-l">{tr('ui.homework.count')}</p>
          <Seg value={count} values={COUNTS} labels={COUNTS.map(String)} label={tr('ui.homework.count')} onPick={setCount} />
        </>}
        <p className="sheet-l">{tr('ui.homework.due')}</p>
        <Seg value={due} values={[...DUES]} labels={[tr('ui.homework.dTomorrow'), tr('ui.homework.dFriday'), tr('ui.homework.dWeek')]} label={tr('ui.homework.due')} onPick={setDue} />
        {err && <p className="err" role="alert">{err}</p>}
        <div className="row">
          <button className="main" disabled={busy} onClick={() => void send()}>{tr('ui.homework.send')}</button>
          <button disabled={busy} onClick={() => onClose(false)}>{tr('ui.homework.close')}</button>
        </div>
      </div>
    </div>
  );
}
