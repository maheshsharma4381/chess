import { useEffect, useRef, useState } from 'react';
import { LANGS, type Lang } from '../../core/types.ts';
import { today } from '../../core/srs.ts';
import { classFor } from '../../core/klass.ts';
import { START_RATING } from '../../core/rating.ts';
import { PLACEMENT, placementFrom } from '../../core/placement.ts';
import { raw, t } from '../../content/i18n/index.ts';
import { startCheck } from '../../core/check.ts';
import { useApp } from '../ctx.tsx';
import { CoachFace } from '../CoachFace.tsx';
import { RouteLines } from '../RouteLines.tsx';
import { DemoBoard } from '../DemoBoard.tsx';
import { LOGIN_MODE, useCloud } from '../account/useCloud.ts';
import { hasServer } from '../../cloud/load.ts';
import { maskEmail } from '../account/mask.ts';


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
  const { s, lang, tr, update, start, voice, me, profiles, editProfile, cancelAdd, result, go } = useApp();
  const { cloud, account } = useCloud();
  // The placement test's result comes back here; leaving the test comes back to the choice.
  // A login from here marks the profile greeted, so the welcome goes on at the choice too.
  const tested = result?.kind === 'test' ? result.right : null;
  const [step, setStep] = useState<0 | 'choice' | 'games' | 'level' | 'placed'>(tested ? 'placed' : s.greeted ? 'choice' : 0);
  const login = (mode: 'in' | 'new') => { if (mode === 'new') sessionStorage.setItem(LOGIN_MODE, 'new'); else sessionStorage.removeItem(LOGIN_MODE); go('login'); };
  // The buttons wait until it is known who is logged in, so they never change under a finger. Offline or slow, 2 seconds is enough.
  const [server] = useState(hasServer);
  const [waited, setWaited] = useState(false);
  useEffect(() => { const id = setTimeout(() => setWaited(true), 2000); return () => clearTimeout(id); }, []);
  const known = !server || !!cloud || waited;
  const [pick, setPick] = useState<number | null>(null);
  // The answer to the choice comes under the four levels: on a small phone it is brought into view with its button.
  const levelEnd = useRef<HTMLDivElement>(null);
  useEffect(() => { if (pick !== null) levelEnd.current?.scrollIntoView({ block: 'end' }); }, [pick]);
  const levels = raw<{ t: string; n: string }[]>(lang, 'ui.levels');
  const hello = () => {
    // A tap is a user gesture, so the browser lets the coach speak here (PRD 13: it says it is a computer program).
    voice.stop(); void voice.speak(t(lang, 'coach.hello'), { lang, rate: s.rate }).catch(() => {});
    update(x => { x.greeted = true; });
    setStep('choice');
  };
  /** Everyone starts with a fun name. */
  const named = () => {
    const used = profiles.list.map(p => p.name), free = raw<string[]>(lang, 'ui.funNames').filter(n => !used.includes(n));
    editProfile(me.id, free[Math.floor(Math.random() * free.length)] ?? me.name, me.avatar);
  };
  /** Set up, and the first class's learn step, so finishing that lesson moves the class on. */
  const firstClass = (set: (x: typeof s) => void) => {
    named();
    let id = '';
    update(x => { set(x); x.ready = true; delete x.cls; id = classFor(x, today()).id; });
    start({ mode: 'learn', id, cls: 'learn' });
  };
  const begin = () => {
    if (pick === null) return;
    const i = pick, expert = i === 3;
    firstClass(x => {
      x.start = i; x.level = Math.min(i, 3); x.talk = expert ? 'less' : 'normal'; x.noHelp = expert;
      if (!x.rating.games) x.rating.value = START_RATING[i]!;
    });
  };
  const placed = tested && placementFrom(tested);
  // The test sets where to start; "no help" is left for the learner to turn on in Play.
  const fromTest = () => placed && firstClass(x => {
    x.start = placed.start; x.level = placed.level; x.talk = placed.talk;
    if (!x.puzzles.tried) x.puzzles.rating = placed.pz;
    if (!x.rating.games) x.rating.value = START_RATING[placed.level]!;
  });
  const cancel = cancelAdd && <button type="button" className="plain" onClick={() => void cancelAdd()}>{tr('ui.cancelAdd')}</button>;
  return (
    <main id="main" className={step === 0 ? 'page wlc wlc-home' : 'page wlc'}>
      {step === 0 && <>
        <div className="wlc-top"><LangButtons /></div>
        <DemoBoard />
        <div className="wlc-hi">
          <h1>{tr('ui.wlc.title')}</h1>
          <p className="lead">{tr('ui.wlc.lead')}</p>
        </div>
        {/* With a server, an account comes first (spec 2026-12-29 login first): an adult at home logs in once on the child's phone. */}
        {server && !account ? <div className={known ? 'wlc-end' : 'wlc-end wait'}>
          <button className="main" onClick={() => login('new')}>{tr('ui.wlc.signUp')}</button>
          <button className="wlc-in" onClick={() => login('in')}>{tr('ui.wlc.logIn')}</button>
          <button type="button" className="link" onClick={hello}>{tr('ui.wlc.noAccount')}</button>
          {cancel}
        </div> : <div className="wlc-end">
          <button className="main" onClick={hello}>{tr('ui.wlc.start')}</button>
          <p className="small">{account ? tr('ui.wlc.as', { email: maskEmail(account.email) }) : tr('ui.wlc.local')}</p>
          {cancel}
        </div>}
      </>}
      {step === 'choice' && <>
        <div className="wlc-top">
          <button className="plain" onClick={() => setStep(0)} aria-label={tr('ui.back')}>←</button>
          <span className="dots" aria-hidden="true"><i /><i className="on" /></span>
        </div>
        <div className="say">
          <CoachFace state="" label={tr('ui.coach.face')} />
          <h1 className="bubble">{tr('ui.wlc.newQ')}</h1>
        </div>
        <div className="opts two">
          <button onClick={() => firstClass(x => { x.start = 0; x.level = 0; x.talk = 'normal'; x.noHelp = false; if (!x.rating.games) x.rating.value = START_RATING[0]!; })}>
            <i className="wp" aria-hidden="true" /><span><strong>{tr('ui.wlc.newYes')}</strong>{tr('ui.wlc.newYesN')}</span>
          </button>
          <button onClick={() => setStep('games')}>
            <i className="wn" aria-hidden="true" /><span><strong>{tr('ui.wlc.newNo')}</strong>{tr('ui.wlc.newNoN')}</span>
          </button>
        </div>
        {cancel && <div className="wlc-end">{cancel}</div>}
      </>}
      {step === 'games' && <>
        <div className="wlc-top">
          <button className="plain" onClick={() => setStep('choice')} aria-label={tr('ui.back')}>←</button>
          <span className="dots" aria-hidden="true"><i /><i className="on" /></span>
        </div>
        <div className="say">
          <CoachFace state="" label={tr('ui.coach.face')} />
          <h1 className="bubble">{tr('ui.wlc.gamesT')}</h1>
        </div>
        <ol className="how3">{raw<string[]>(lang, 'ui.wlc.gamesHow').map((x, i) => <li key={i}><span className="pmark" aria-hidden="true">{i + 1}</span>{x}</li>)}</ol>
        <div className="wlc-end">
          <button className="main" onClick={() => { named(); update(startCheck); start({ mode: 'free' }); }}>{tr('ui.wlc.gamesGo')}</button>
          <button className="plain" onClick={() => start({ mode: 'test', test: PLACEMENT })}>{tr('ui.wlc.testGo')}</button>
          <button className="plain" onClick={() => setStep('level')}>{tr('ui.wlc.know')}</button>
          {cancel}
        </div>
      </>}
      {step === 'placed' && placed && <>
        <div className="say">
          <CoachFace state="" label={tr('ui.coach.face')} />
          <h1 className="bubble">{tr('ui.wlc.placed', { stage: tr(`ui.path6.${placed.start + 1}.t`) })}</h1>
        </div>
        <p className="lead">{tr('ui.wlc.placedN', { n: tested.filter(Boolean).length })}</p>
        <div className="card"><RouteLines state={{ ...s, start: placed.start }} first /></div>
        <div className="wlc-end">
          <button className="main" onClick={fromTest}>{tr('ui.wlc.firstClass')}</button>
          <button className="plain" onClick={() => setStep('level')}>{tr('ui.wlc.know')}</button>
        </div>
      </>}
      {step === 'level' && <>
        <div className="wlc-top">
          <button className="plain" onClick={() => setStep('games')} aria-label={tr('ui.back')}>←</button>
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
        {/* The coach answers the choice at once: where we are, the goal and how. */}
        <div aria-live="polite">{pick !== null && <div className="card"><RouteLines state={{ ...s, start: pick }} first /></div>}</div>
        <div className="wlc-end" ref={levelEnd}>
          <button className="main" disabled={pick === null} onClick={begin}>{tr('ui.wlc.first')}</button>
          {cancel}
        </div>
      </>}
    </main>
  );
}
