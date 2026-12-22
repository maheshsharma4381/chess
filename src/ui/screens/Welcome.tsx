import { useState } from 'react';
import { LANGS, type Lang } from '../../core/types.ts';
import { nextLesson } from '../../core/srs.ts';
import { raw } from '../../content/i18n/index.ts';
import { useApp } from '../ctx.tsx';
import { MiniBoard } from '../bits.tsx';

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
  const { s, lang, tr, update, start, micOk, voiceOk } = useApp();
  const [step, setStep] = useState(0);
  const test = useTestVoice();
  const levels = raw<{ t: string; n: string }[]>(lang, 'ui.levels');
  const talk = raw<string[]>(lang, micOk ? 'ui.talk' : 'ui.talkNoMic');
  return (
    <main id="main" className="hero welcome">
      <div>
        {step === 0 && <>
          <h1>{tr('ui.w1')}</h1><p>{tr('ui.w1n')}</p>
          <LangButtons />
          <button className="main" onClick={() => setStep(1)}>{tr('ui.go')}</button>
        </>}
        {step === 1 && <>
          <h1>{tr('ui.w2')}</h1>
          <div className="opts">
            {levels.map((v, i) => (
              <button key={i} onClick={() => { update(x => { x.start = i; x.level = Math.min(i, 3); }); setStep(2); }}>
                <i className={['wp', 'wn', 'wq'][i]} aria-hidden="true" /><span><strong>{v.t}</strong>{v.n}</span>
              </button>
            ))}
          </div>
          <button onClick={() => setStep(0)}>{tr('ui.back')}</button>
        </>}
        {step === 2 && <>
          <h1>{tr('ui.w3')}</h1>
          <ol>{talk.map((x, i) => <li key={i}>{x}</li>)}</ol>
          <div className="row">
            <button className="main" onClick={() => { update(x => { x.ready = true; }); const id = nextLesson(s); start(id ? { mode: 'learn', id } : { mode: 'free' }); }}>{tr('ui.begin')}</button>
            <button onClick={test}>{tr('ui.hear')}</button>
          </div>
          {!voiceOk && <p>{tr('ui.vcNone')}</p>}
        </>}
      </div>
      <MiniBoard />
    </main>
  );
}
