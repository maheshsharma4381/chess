import { useState } from 'react';
import { LANGS, type Lang } from '../../core/types.ts';
import { today } from '../../core/srs.ts';
import { classFor } from '../../core/klass.ts';
import { START_RATING } from '../../core/rating.ts';
import { raw, t } from '../../content/i18n/index.ts';
import { useApp } from '../ctx.tsx';
import { CoachFace } from '../CoachFace.tsx';

export const LANG_NAME: Record<Lang, string> = { hi: 'हिंदी', en: 'English' };

export function LangButtons() {
  const { s, update } = useApp();
  return (
    <div className="langs" role="group">
      {LANGS.map(l => <button key={l} lang={l} aria-pressed={s.lang === l} onClick={() => update(x => { x.lang = l; })}>{LANG_NAME[l]}</button>)}
    </div>
  );
}

export function useTestVoice() {
  const { s, voice, tr } = useApp();
  return () => { voice.stop(); void voice.speak(tr('ui.test'), { lang: s.lang, rate: s.rate }).catch(() => {}); };
}

export function Welcome() {
  const { s, lang, tr, update, start, voice, me, profiles, editProfile, cancelAdd } = useApp();
  const [step, setStep] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const levels = raw<{ t: string; n: string }[]>(lang, 'ui.levels');
  const why = raw<string[]>(lang, 'ui.wlc.why');
  const hello = () => {
    // A tap is a user gesture, so the browser lets the coach speak here (PRD 13: it says it is a computer program).
    voice.stop(); void voice.speak(t(lang, 'coach.hello'), { lang, rate: s.rate }).catch(() => {});
    update(x => { x.greeted = true; });
    setStep(1);
  };
  const begin = () => {
    if (pick === null) return;
    const i = pick, expert = i === 3;
    const used = profiles.list.map(p => p.name), free = raw<string[]>(lang, 'ui.funNames').filter(n => !used.includes(n));
    editProfile(me.id, free[Math.floor(Math.random() * free.length)] ?? me.name, me.avatar);
    let id = '';
    update(x => {
      x.start = i; x.level = Math.min(i, 3); x.talk = expert ? 'less' : 'normal'; x.noHelp = expert;
      if (!x.rating.games) x.rating.value = START_RATING[i]!;
      // The first lesson is the first class's learn step, so finishing it moves that class on.
      x.ready = true; delete x.cls; id = classFor(x, today()).id;
    });
    start({ mode: 'learn', id, cls: 'learn' });
  };
  const cancel = cancelAdd && <button type="button" className="plain" onClick={() => void cancelAdd()}>{tr('ui.cancelAdd')}</button>;
  return (
    <main id="main" className="page wlc">
      {step === 0 && <>
        <div className="wlc-top"><LangButtons /></div>
        <div className="wlc-hi">
          <span className="big-face"><CoachFace state="" label={tr('ui.coach.face')} /></span>
          <h1>{tr('ui.wlc.title')}</h1>
          <p className="lead">{tr('ui.wlc.lead')}</p>
        </div>
        <ul className="why">{why.map((x, k) => <li key={k}><b aria-hidden="true">{k + 1}</b><span>{x}</span></li>)}</ul>
        <div className="wlc-end">
          <button className="main" onClick={hello}>{tr('ui.wlc.start')}</button>
          <p className="small">{tr('ui.wlc.local')}</p>
          {cancel}
        </div>
      </>}
      {step === 1 && <>
        <div className="wlc-top">
          <button className="plain" onClick={() => setStep(0)} aria-label={tr('ui.back')}>←</button>
          <span className="dots" aria-hidden="true"><i /><i className="on" /></span>
        </div>
        <div className="say">
          <CoachFace state="" label={tr('ui.coach.face')} />
          <p className="bubble">{tr('ui.wlc.levelQ')}</p>
        </div>
        <div className="opts">
          {levels.map((v, i) => (
            <button key={i} aria-pressed={pick === i} onClick={() => setPick(i)}>
              <i className={['wp', 'wn', 'wq', 'wk'][i]} aria-hidden="true" /><span><strong>{v.t}</strong>{v.n}</span>
            </button>
          ))}
        </div>
        <div className="wlc-end">
          <button className="main" disabled={pick === null} onClick={begin}>{tr('ui.wlc.first')}</button>
          {cancel}
        </div>
      </>}
    </main>
  );
}
