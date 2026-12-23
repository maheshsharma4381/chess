import { useState } from 'react';
import { LANGS, type Lang } from '../../core/types.ts';
import { nextLesson } from '../../core/srs.ts';
import { START_RATING } from '../../core/rating.ts';
import { NAME_MAX, type Avatar as Look } from '../../data/store.ts';
import { raw } from '../../content/i18n/index.ts';
import { useApp } from '../ctx.tsx';
import { AvatarPicker, MiniBoard } from '../bits.tsx';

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
  const { s, lang, tr, update, start, micOk, voiceOk, me, profiles, editProfile, cancelAdd } = useApp();
  const [step, setStep] = useState(0);
  const [suggested, setSuggested] = useState('');
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState<Look>(me.avatar);
  const test = useTestVoice();
  const levels = raw<{ t: string; n: string }[]>(lang, 'ui.levels');
  const talk = raw<string[]>(lang, micOk ? 'ui.talk' : 'ui.talkNoMic');
  const pickLevel = (i: number) => {
    const expert = i === 3;
    update(x => {
      x.start = i; x.level = Math.min(i, 3); x.talk = expert ? 'less' : 'normal'; x.noHelp = expert;
      if (!x.rating.games) x.rating.value = START_RATING[i]!;
    });
    const used = profiles.list.map(p => p.name), free = raw<string[]>(lang, 'ui.funNames').filter(n => !used.includes(n));
    const one = free[Math.floor(Math.random() * free.length)] ?? me.name;
    setSuggested(one); setName(one); setStep(2);
  };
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
              <button key={i} onClick={() => pickLevel(i)}>
                <i className={['wp', 'wn', 'wq', 'wk'][i]} aria-hidden="true" /><span><strong>{v.t}</strong>{v.n}</span>
              </button>
            ))}
          </div>
          <button onClick={() => setStep(0)}>{tr('ui.back')}</button>
        </>}
        {step === 2 && <form className="who" onSubmit={e => { e.preventDefault(); editProfile(me.id, name.trim() || suggested, avatar); setStep(3); }}>
          <h1>{tr('ui.nameQ')}</h1>
          <p id="name-hint">{tr('ui.nameN')}</p>
          <label htmlFor="name">{tr('ui.nameLabel')}</label>
          <input id="name" type="text" value={name} maxLength={NAME_MAX} autoComplete="off" aria-describedby="name-hint" onChange={e => setName(e.target.value)} />
          <AvatarPicker value={avatar} onPick={setAvatar} />
          <div className="row">
            <button className="main">{tr('ui.go')}</button>
            <button type="button" onClick={() => setStep(1)}>{tr('ui.back')}</button>
          </div>
        </form>}
        {step === 3 && <>
          <h1>{tr('ui.w3')}</h1>
          <ol>{talk.map((x, i) => <li key={i}>{x}</li>)}</ol>
          <div className="row">
            <button className="main" onClick={() => { update(x => { x.ready = true; }); const id = nextLesson(s); start(id ? { mode: 'learn', id } : { mode: 'free' }); }}>{tr('ui.begin')}</button>
            <button onClick={test}>{tr('ui.hear')}</button>
          </div>
          {!voiceOk && <p>{tr('ui.vcNone')}</p>}
        </>}
        {cancelAdd && <button type="button" onClick={() => void cancelAdd()}>{tr('ui.cancelAdd')}</button>}
      </div>
      <MiniBoard />
    </main>
  );
}
