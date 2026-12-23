import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AppState } from '../core/types.ts';
import { fresh } from '../core/srs.ts';
import { t } from '../content/i18n/index.ts';
import { idbStore, newProfile, type Store } from '../data/store.ts';
import { Session, type Options, type Result } from '../play/session.ts';
import type { Engine } from '../engine/engine.ts';
import type { Listener, Voice } from '../voice/voice.ts';
import { openingName } from '../content/openings.ts';
import { AppCtx, type Ctx, type Route } from './ctx.tsx';
import { Welcome } from './screens/Welcome.tsx';
import { Home } from './screens/Home.tsx';
import { Learn } from './screens/Learn.tsx';
import { Play } from './screens/Play.tsx';
import { Profile } from './screens/Profile.tsx';
import { BoardScreen } from './screens/BoardScreen.tsx';
import { ResultScreen } from './screens/Result.tsx';
import { Settings } from './screens/Settings.tsx';
import { Licences, Privacy } from './screens/Info.tsx';
import { Puzzles } from './screens/Puzzles.tsx';
import { Openings } from './screens/Openings.tsx';
import { backFrom, tabOf, type Tab } from './nav.ts';

const ROUTES: Route[] = ['home', 'learn', 'play', 'puzzles', 'profile', 'board', 'result', 'prefs', 'licences', 'privacy', 'openings'];
const readHash = (): Route => { const h = location.hash.slice(1) as Route; return ROUTES.includes(h) ? h : 'home'; };

export interface Platform {
  engine: Engine; voice: Voice; listener: Listener; store?: Store;
  /** Android back button: f returns false when there is nowhere to go back to. Returns a cleanup. */
  onBack?(f: () => boolean): () => void;
}

export function App({ platform }: { platform: Platform }) {
  const store = useMemo(() => platform.store ?? idbStore(), [platform]);
  const state = useRef<AppState>(fresh());
  const [loaded, setLoaded] = useState(false);
  const [, setVersion] = useState(0);
  const [tick, setTick] = useState(0);
  const [hash, setHash] = useState<Route>(readHash);
  const [result, setResult] = useState<Result | null>(null);
  const [voiceOk, setVoiceOk] = useState(false);
  const [micOk, setMicOk] = useState(false);
  const s = state.current;
  // Empty until the profile's state has been read, so nothing is written over progress we could not read.
  const profileId = useRef('');
  const nickname = useRef('');
  const routeRef = useRef<Route>('home');
  const origin = useRef<Tab>('home');

  const save = useCallback(() => { if (profileId.current) void store.save(profileId.current, state.current); }, [store]);
  const update = useCallback((f?: (x: AppState) => void) => { f?.(state.current); save(); setVersion(v => v + 1); }, [save]);
  const go = useCallback((r: Route) => {
    if (location.hash.slice(1) === r) { setHash(r); return; }
    if (r === 'board' && location.hash.slice(1) === 'result') location.replace('#board');
    else location.hash = r;
  }, []);

  const session = useMemo(() => new Session({
    engine: platform.engine,
    state: state.current,
    save,
    changed: () => setTick(x => x + 1),
    speak: async (text, lang) => {
      const st = state.current;
      if (await platform.voice.ready(lang) === 'ok') {
        try { return await platform.voice.speak(text, { lang, rate: st.rate }); } catch { /* fall through to reading time */ }
      }
      await new Promise(r => setTimeout(r, Math.min(6000, 1200 + text.length * 35)));
    },
    stopSpeech: () => platform.voice.stop(),
    done: r => { setResult(r); go('result'); },
    leave: () => go('home'),
    openingName
  }), [platform, save, go]);

  // The session keeps the same state object; after a reset we copy into it.
  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const { current: id, list } = await store.ensureProfile(() => newProfile(t(state.current.lang, 'ui.player', { n: 1 })));
        const x = await store.load(id);
        if (!live) return;
        profileId.current = id;
        nickname.current = list.find(p => p.id === id)?.name ?? '';
        Object.assign(state.current, x);
      } catch { /* storage blocked or unreadable: play without saving */ }
      if (live) { setLoaded(true); setVersion(v => v + 1); }
    })();
    return () => { live = false; };
  }, [store]);

  useEffect(() => {
    const on = () => { const r = readHash(); setHash(r); if (r !== 'board') session.stop(); };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, [session]);

  const back = useCallback(() => {
    const to = backFrom(routeRef.current, origin.current);
    if (!to) return false;
    session.stop(); go(to); return true;
  }, [session, go]);
  useEffect(() => platform.onBack?.(back), [platform, back]);
  // Escape does the same. The board handles its own, and a form field keeps Escape for itself.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || routeRef.current === 'board' || (e.target as HTMLElement).closest?.('input, select, textarea')) return;
      back();
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [back]);

  useEffect(() => {
    let live = true;
    void platform.voice.ready(s.lang).then(r => live && setVoiceOk(r === 'ok'));
    void platform.listener.available(s.lang).then(r => live && setMicOk(r));
    if (s.voiceName) platform.voice.choose(s.voiceName);
    document.documentElement.lang = s.lang;
    return () => { live = false; };
  }, [platform, s.lang, s.voiceName]);

  useEffect(() => {
    document.documentElement.dataset.wood = s.wood;
    document.documentElement.dataset.set = s.set;
  });

  // Warm up the engine in the background after the first screen (PRD 13 "Size").
  useEffect(() => { const h = setTimeout(() => { void platform.engine.analyse('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', { lines: 1, ms: 10 }); }, 1200); return () => clearTimeout(h); }, [platform]);

  const start = useCallback((o: Options) => { origin.current = tabOf(routeRef.current) ?? origin.current; setResult(null); void session.begin(o); go('board'); }, [session, go]);
  const erase = useCallback(async () => { Object.assign(state.current, fresh()); update(); origin.current = 'home'; go('home'); }, [update, go]);

  const route: Route = !loaded ? 'home' : !s.ready ? 'welcome' : hash === 'board' && !session.active ? 'home' : hash === 'result' && !result ? 'home' : hash;
  routeRef.current = route;
  const ctx: Ctx = {
    s, update, lang: s.lang, tr: (p, v) => t(s.lang, p, v), voice: platform.voice, listener: platform.listener,
    voiceOk, micOk, route, go, back, origin: origin.current, name: nickname.current || t(s.lang, 'ui.player', { n: 1 }), session, start, result, tick, erase
  };

  useEffect(() => { document.body.classList.toggle('playing', route === 'board'); }, [route]);
  useEffect(() => {
    if (route === 'board') return;
    scrollTo(0, 0);
    const h = document.querySelector<HTMLElement>('#main h1');
    if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  }, [route]);

  if (!loaded) return <p className="page" aria-busy="true">{t(s.lang, 'ui.loading')}</p>;
  const Screen = { welcome: Welcome, home: Home, learn: Learn, play: Play, profile: Profile, board: BoardScreen, result: ResultScreen, prefs: Settings, licences: Licences, privacy: Privacy, puzzles: Puzzles, openings: Openings }[route];
  return (
    <AppCtx.Provider value={ctx}>
      {route !== 'board' && <a className="skip" href="#main" onClick={e => { e.preventDefault(); document.querySelector<HTMLElement>('#main h1')?.focus(); }}>{ctx.tr('ui.skip')}</a>}
      <Screen />
    </AppCtx.Provider>
  );
}
