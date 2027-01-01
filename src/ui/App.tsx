import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AppState } from '../core/types.ts';
import { erased, fresh, replaceState, today } from '../core/srs.ts';
import { takeGame } from '../core/check.ts';
import { takeExam } from '../core/exam.ts';
import { markFromResult } from '../core/klass.ts';
import { gameById } from '../core/games.ts';
import { t } from '../content/i18n/index.ts';
import { idbStore, newProfile, MAX_PROFILES, type Avatar, type Profile as Child, type ProfileList, type Store } from '../data/store.ts';
import { Session, type Options, type Result } from '../play/session.ts';
import type { Engine } from '../engine/engine.ts';
import type { Listener, Voice } from '../voice/voice.ts';
import { openingName } from '../content/openings.ts';
import { loadExplorer, replies } from '../content/explorer.ts';
import { AppCtx, type Ctx, type Route } from './ctx.tsx';
import { Welcome } from './screens/Welcome.tsx';
import { Home } from './screens/Home.tsx';
import { Wrap } from './screens/Wrap.tsx';
import { Ladder, LadderCoach } from './screens/Ladder.tsx';
import { Trial } from './screens/Trial.tsx';
import { ladderOf, OPEN } from '../core/ladder.ts';
import { Games } from './screens/Games.tsx';
import { Cards } from './screens/Cards.tsx';
import { Notebook } from './screens/Notebook.tsx';
import { Learn } from './screens/Learn.tsx';
import { Play } from './screens/Play.tsx';
import { Profile } from './screens/Profile.tsx';
import { BoardScreen } from './screens/BoardScreen.tsx';
import { ResultScreen } from './screens/Result.tsx';
import { Settings } from './screens/Settings.tsx';
import { Licences, Privacy } from './screens/Info.tsx';
import { Puzzles } from './screens/Puzzles.tsx';
import { OpeningsMissing } from './screens/OpeningsMissing.tsx';
import { ReviewMissing } from './screens/ReviewMissing.tsx';
import type { View } from './review/coach.ts';
import { afterDelete, backFrom, tabOf, type Tab } from './nav.ts';
import { loadMoreSets, needsMoreSets } from './pieceSets.ts';
import { friendGame } from '../cloud/load.ts';
import { PLAY_HASH } from '../core/friendGame.ts';
import { PLAY, readSeat } from './friend/seat.ts';
import { coachHash, type CoachHash } from './coach/coachHash.ts';
import { ClassApp } from './coach/ClassApp.tsx';
import { CloudCtx, JOIN, useCloudSetup } from './account/useCloud.ts';
import { resumePending } from './account/pending.ts';
import { Live } from './account/useLive.ts';
import { PROTO } from '../proto/flag.ts';
import type { Deps as ProtoDeps } from '../proto/useProto.ts';
import { useAutoAnalysis } from './useAutoAnalysis.ts';
import { Offline } from './screens/Offline.tsx';

// Loaded when first opened, so it adds nothing to the first load. It can fail to load, offline on the web.
// Openings carry their own data (spec 2026-12-29 opening explorer): loaded only when opened.
const Openings = lazy(() => import('./screens/Openings.tsx').then(m => ({ default: m.Openings }), () => ({ default: OpeningsMissing })));
const Review = lazy(() => import('./screens/Review.tsx').then(m => ({ default: m.Review }), () => ({ default: ReviewMissing })));
// The account screens (spec 2026-12-27 login and coach): only people who log in load them.
const offline = () => ({ default: Offline });
const Login = lazy(() => import('./account/Login.tsx').then(m => ({ default: m.Login }), offline));
const AccountPage = lazy(() => import('./account/AccountPage.tsx').then(m => ({ default: m.AccountPage }), offline));
const ClassMenu = lazy(() => import('./account/ClassMenu.tsx').then(m => ({ default: m.ClassMenu }), offline));
const NewClass = lazy(() => import('./account/NewClass.tsx').then(m => ({ default: m.NewClass }), offline));
const Join = lazy(() => import('./account/Join.tsx').then(m => ({ default: m.Join }), offline));
const StudentView = lazy(() => import('./account/StudentView.tsx').then(m => ({ default: m.StudentView }), offline));
const LiveView = lazy(() => import('./account/LiveView.tsx').then(m => ({ default: m.LiveView }), offline));
const FriendLive = lazy(() => import('./friend/FriendLive.tsx').then(m => ({ default: m.FriendLive }), offline));
const ClassView = lazy(() => import('./account/ClassView.tsx').then(m => ({ default: m.ClassView }), offline));

const ROUTES: Route[] = ['home', 'learn', 'play', 'puzzles', 'profile', 'board', 'result', 'prefs', 'licences', 'privacy', 'openings', 'review', 'notebook', 'wrap', 'games', 'cards', 'login', 'account', 'class-menu', 'join', 'class-new', 'coach-class', 'coach-student', 'live', 'ladder', 'ladder-coach', 'trial', ...(friendGame() ? ['friend' as const] : [])];
const readHash = (): Route => {
  // An invite link (#join=CODE): the code is kept for the join screen, through a login if need be.
  if (location.hash.startsWith('#join=')) { sessionStorage.setItem(JOIN, location.hash.slice('#join='.length)); history.replaceState(null, '', '#join'); }
  // A friend's link to a live game (#play=KEY). Its key is taken out of the address at once, so it is not shared by accident.
  if (location.hash.startsWith(PLAY_HASH) && friendGame()) { sessionStorage.setItem(PLAY, location.hash.slice(PLAY_HASH.length)); history.replaceState(null, '', '#friend'); }
  const h = location.hash.slice(1) as Route;
  return ROUTES.includes(h) ? h : 'home';
};

export interface Platform {
  engine: Engine; voice: Voice; listener: Listener; store?: Store;
  /** Android back button: f returns false when there is nowhere to go back to. Returns a cleanup. */
  onBack?(f: () => boolean): () => void;
  /** Only the prototype build: opens any page with sample data. */
  proto?(deps: ProtoDeps): void;
}

export function App({ platform }: { platform: Platform }) {
  const store = useMemo(() => platform.store ?? idbStore(), [platform]);
  const state = useRef<AppState>(fresh());
  const [loaded, setLoaded] = useState(false);
  const [, setVersion] = useState(0);
  const [tick, setTick] = useState(0);
  const [hash, setHash] = useState<Route>(readHash);
  // The coach's class (coach card) has its own addresses and screens; it leaves the student state alone.
  const [coach, setCoach] = useState<CoachHash | null>(() => coachHash(location.hash));
  const coachRef = useRef(coach);
  coachRef.current = coach;
  const [result, setResult] = useState<Result | null>(null);
  const [reviewId, setReviewId] = useState<string | null>(null);
  const reviewFrom = useRef<'result' | 'profile' | 'friend'>('profile');
  const reviewView = useRef<View | null>(null);
  // Set while the browser is on its way back to the review, so that a second Escape does not go back twice.
  const returning = useRef(false);
  const [voiceOk, setVoiceOk] = useState(false);
  const [micOk, setMicOk] = useState(false);
  const s = state.current;
  // Empty until the profile's state has been read, so nothing is written over progress we could not read.
  const profileId = useRef('');
  const [profiles, setProfiles] = useState<ProfileList>({ current: '', list: [] });
  // One add, switch or delete at a time, so a double tap cannot mix two children's progress.
  const moving = useRef(false);
  const routeRef = useRef<Route>('home');
  const origin = useRef<Tab>('home');
  // The profile that was open before "new profile", so cancelling its welcome flow goes back there.
  const prevId = useRef('');
  // A profile erased in this run goes through the welcome flow on purpose, so it gets no cancel.
  const erasedId = useRef('');
  const cancelRef = useRef<(() => Promise<void>) | null>(null);

  // Set below, once the account is known: saves the open profile online a few seconds later, if it is linked.
  const touch = useRef<() => void>(() => {});
  const save = useCallback((quiet = false) => {
    if (!profileId.current) return;
    if (!quiet) state.current.updated = Date.now();
    void store.save(profileId.current, state.current);
    touch.current();
  }, [store]);
  const update = useCallback((f?: (x: AppState) => void, quiet = false) => { f?.(state.current); save(quiet); setVersion(v => v + 1); }, [save]);
  const go = useCallback((r: Route) => {
    if (location.hash.slice(1) === r) { setHash(r); return; }
    // "Try it yourself" goes back over its history entry, so the browser's back needs no extra press afterwards.
    if (r === 'review' && location.hash === '#board') { if (!returning.current) { returning.current = true; history.back(); } }
    else if (r === 'board' && location.hash.slice(1) === 'result') location.replace('#board');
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
    done: r => {
      // "Try it yourself" goes back to its review, not to a result screen.
      if (r.kind === 'fix' && r.reviewId) { setReviewId(r.reviewId); go('review'); return; }
      if (r.kind === 'game' && r.trial) { go('trial'); return; }
      // A class step's result moves today's class on (and homework counts down) before the result screen reads it.
      markFromResult(state.current, r, today()); takeGame(state.current, r); takeExam(state.current, r); save();
      setResult(r); go('result');
    },
    leave: () => go('home'),
    openingName,
    bookReplies: async (level, sans) => replies(await loadExplorer(level), sans),
  }), [platform, save, go]);

  // The session keeps the same state object; after a reset we copy into it.
  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const p = await store.ensureProfile(() => newProfile(t(state.current.lang, 'ui.player', { n: 1 })));
        const x = await store.load(p.current);
        if (!live) return;
        profileId.current = p.current;
        setProfiles(p);
        replaceState(state.current, x);
      } catch { /* storage blocked or unreadable: play without saving */ }
      if (live) { setLoaded(true); setVersion(v => v + 1); }
    })();
    return () => { live = false; };
  }, [store]);

  useEffect(() => {
    const on = () => { const r = readHash(); returning.current = false; setHash(r); setCoach(coachHash(location.hash)); if (r !== 'board') session.stop(); };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, [session]);

  const back = useCallback(() => {
    if (coachRef.current) { location.hash = coachRef.current.kind === 'student' ? 'class' : 'home'; return true; }
    if (routeRef.current === 'welcome' && cancelRef.current) { void cancelRef.current(); return true; }
    // Giving up on "try it yourself" also goes back to the review.
    const board = routeRef.current === 'board';
    const to = board && session.opts.reviewId ? 'review' : board && session.opts.from ? session.opts.from : backFrom(routeRef.current, origin.current, reviewFrom.current);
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
    platform.voice.choose(s.voiceName); // empty is "best available", so one profile's choice does not stay for the next
    document.documentElement.lang = s.lang;
    return () => { live = false; };
  }, [platform, s.lang, s.voiceName]);

  useEffect(() => {
    document.documentElement.dataset.wood = s.wood;
    document.documentElement.dataset.set = s.set;
    document.documentElement.dataset.look = s.theme ?? 'dark';
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', s.theme === 'light' ? '#EEF3F1' : '#0B2426');
    if (needsMoreSets(s.set)) void loadMoreSets();
    document.documentElement.dataset.board = s.board3d ? '3d' : 'flat';
  });

  // Warm up the engine in the background (PRD 13 "Size"), but not during the Welcome flow: its first lesson needs no engine,
  // and on a slow phone the 2 MB file would compete with the first screen.
  const warm = s.ready && hash !== 'welcome';
  useEffect(() => {
    if (!warm) return;
    const h = setTimeout(() => { void platform.engine.analyse('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', { lines: 1, ms: 10 }); }, 1200);
    return () => clearTimeout(h);
  }, [platform, warm]);

  // The Session holds the state object, so another child's progress is copied into it.
  const open = useCallback((p: ProfileList, x: AppState) => {
    session.stop();
    profileId.current = p.current;
    replaceState(state.current, x);
    setProfiles(p); setResult(null); setReviewId(null); setCoachN(null); setVersion(v => v + 1);
    origin.current = 'home'; go('home');
  }, [session, go]);
  // Storage that fails leaves the child on the current profile, with nothing overwritten.
  const move = useCallback(async (f: () => Promise<void>) => {
    // No profile id means the progress could not be read, so the stored list and its pointer are left alone.
    if (moving.current || !profileId.current) return;
    moving.current = true;
    try { await f(); } catch { /* stay */ } finally { moving.current = false; }
  }, []);
  const addProfile = useCallback(() => move(async () => {
    const { list } = await store.profiles();
    if (list.length >= MAX_PROFILES) return;
    const name = (n: number) => t(state.current.lang, 'ui.player', { n });
    let n = list.length + 1;
    while (list.some(x => x.name === name(n))) n++;
    const made = newProfile(name(n)), p = { current: made.id, list: [...list, made] };
    await store.saveProfiles(p);
    prevId.current = profileId.current;
    open(p, fresh());
  }), [store, move, open]);
  // Cancel the welcome flow of a profile that is not ready: it has no progress, so it is deleted, and the
  // previous profile (or, after a restart, the first other one) opens again.
  const cancelAdd = useCallback(() => move(async () => {
    const { list } = await store.profiles();
    const cur = profileId.current, rest = list.filter(x => x.id !== cur);
    if (!rest.length) return;
    const to = rest.some(x => x.id === prevId.current) ? prevId.current : rest[0]!.id;
    const x = await store.load(to), p = { current: to, list: rest };
    await store.saveProfiles(p);
    open(p, x);
    // Last, so that a failure above leaves everything where it was.
    await store.remove(cur);
  }), [store, move, open]);
  const switchProfile = useCallback((id: string) => move(async () => {
    const { list } = await store.profiles();
    if (id === profileId.current || !list.some(x => x.id === id)) return;
    const x = await store.load(id), p = { current: id, list };
    await store.saveProfiles(p);
    open(p, x);
  }), [store, move, open]);
  const editProfile = useCallback((id: string, name: string, avatar: Avatar) => {
    if (!profileId.current) return;
    void (async () => {
      try {
        const { list } = await store.profiles();
        const p = { current: profileId.current, list: list.map(x => x.id === id ? { ...x, name, avatar } : x) };
        await store.saveProfiles(p);
        setProfiles(p);
      } catch { /* not saved: keep the old name */ }
    })();
  }, [store]);
  const deleteProfile = useCallback((id: string) => move(async () => {
    const { list } = await store.profiles();
    const rest = list.filter(x => x.id !== id), next = afterDelete(list, id, profileId.current);
    if (next === null) {
      const made = newProfile(t(state.current.lang, 'ui.player', { n: 1 })), p = { current: made.id, list: [made] };
      await store.saveProfiles(p);
      open(p, fresh());
    } else {
      const x = next === profileId.current ? null : await store.load(next), p = { current: next, list: rest };
      await store.saveProfiles(p);
      if (x) open(p, x); else setProfiles(p);
    }
    // Last, so that a failure above leaves the progress where it was.
    await store.remove(id);
  }), [store, move, open]);

  const reload = useCallback((x: AppState) => { replaceState(state.current, x); setVersion(v => v + 1); }, []);
  const cloud = useCloudSetup({ store, state, profileId, profiles, setProfiles, open, reload });
  touch.current = cloud.touch;
  // A login cut short (Android closed the app during Google's page, or the internet dropped): the login screen finishes it.
  // Never in the middle of a game: it waits until the board is left.
  const acct = cloud.api.account, resumed = useRef(false), onBoard = hash === 'board';
  useEffect(() => {
    if (!loaded || !acct || resumed.current || onBoard) return;
    resumed.current = true;
    if (routeRef.current !== 'login' && resumePending(acct.id)) go('login');
  }, [loaded, acct, onBoard, go]);

  const start = useCallback((o: Options) => { origin.current = tabOf(routeRef.current) ?? origin.current; if (!o.reviewId) setResult(null); void session.begin(o); go('board'); }, [session, go]);
  const erase = useCallback(async () => { erasedId.current = profileId.current; replaceState(state.current, erased(state.current)); update(); origin.current = 'home'; go('home'); }, [update, go]);

  const openReview = useCallback((id: string, from: 'result' | 'profile' | 'friend') => { reviewFrom.current = from; reviewView.current = null; setReviewId(id); go('review'); }, [go]);
  // None opened yet (a reload): the coach whose turn it is.
  const [coachN, setCoachN] = useState<number | null>(null);
  const openCoach = useCallback((n: number) => { setCoachN(n); go('ladder-coach'); }, [go]);
  const pin = useCallback(() => {
    const id = profileId.current, same = () => profileId.current === id;
    return { same, save: () => { if (same()) update(); } };
  }, [update]);

  // A screen with nothing to show (a reload, or a typed address) is the home screen.
  const empty = (hash === 'board' && !session.active) || (hash === 'result' && !result) || (hash === 'review' && !(reviewId && gameById(s, reviewId)));
  // Before set-up only the welcome shows, the board for its placement test, and the coach test with its games.
  const testing = hash === 'board' && session.active && (session.opts.mode === 'test' || session.trial);
  // Login can come before set-up: on a new phone, the progress comes back instead.
  const route: Route = !loaded ? 'home' : !s.ready ? (testing ? 'board' : hash === 'trial' ? hash : (hash === 'login' || hash === 'join') && cloud.api.cloud ? hash
    // A friend from a link plays first, and can go through that game, before any question.
    : hash === 'friend' && (sessionStorage.getItem(PLAY) || readSeat(profileId.current)) ? hash : hash === 'review' && reviewFrom.current === 'friend' && !empty ? hash : 'welcome') : empty ? 'home' : hash;
  routeRef.current = route;
  const canCancel = route === 'welcome' && !!profileId.current && profiles.list.length > 1 && erasedId.current !== profileId.current;
  cancelRef.current = canCancel ? cancelAdd : null;
  const me: Child = profiles.list.find(p => p.id === profiles.current) ?? { id: '', name: t(s.lang, 'ui.player', { n: 1 }), avatar: { piece: 'n', colour: 'gold' } };
  const ctx: Ctx = {
    s, update, lang: s.lang, tr: (p, v) => t(s.lang, p, v), voice: platform.voice, listener: platform.listener,
    voiceOk, micOk, engine: platform.engine, reviewId, openReview, reviewView, pin, route, go, back, origin: origin.current, profiles, me, addProfile, cancelAdd: canCancel ? cancelAdd : null, switchProfile, editProfile, deleteProfile, session, start, result, tick, erase,
    coachN: coachN ?? Math.min(ladderOf(s).won.length, OPEN - 1), openCoach
  };

  platform.proto?.({ store, state, loaded, cloud: cloud.api, open, go, start, setResult, openReview, openCoach });
  useAutoAnalysis({ on: !PROTO && s.ready && !coach && (route === 'home' || route === 'learn'), s, engine: platform.engine, busy: () => session.active, pin });

  useEffect(() => { document.body.classList.toggle('playing', route === 'board'); }, [route]);
  useEffect(() => {
    if (route === 'board') return;
    scrollTo(0, 0);
    const h = document.querySelector<HTMLElement>('#main h1');
    if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  }, [route]);

  if (coach) return <ClassApp store={store} appLang={s.lang} hash={coach} onLeave={() => { location.hash = 'home'; }} />;
  if (!loaded) return <p className="page" aria-busy="true">{t(s.lang, 'ui.loading')}</p>;
  const Screen = { welcome: Welcome, home: Home, learn: Learn, play: Play, profile: Profile, board: BoardScreen, result: ResultScreen, prefs: Settings, licences: Licences, privacy: Privacy, puzzles: Puzzles, openings: Openings, review: Review, notebook: Notebook, wrap: Wrap, games: Games, cards: Cards, login: Login, account: AccountPage, 'class-menu': ClassMenu, join: Join, 'class-new': NewClass, 'coach-class': ClassView, 'coach-student': StudentView, live: LiveView, ladder: Ladder, 'ladder-coach': LadderCoach, trial: Trial, friend: FriendLive }[route];
  return (
    <AppCtx.Provider value={ctx}><CloudCtx.Provider value={cloud.api}>
      {route !== 'board' && <a className="skip" href="#main" onClick={e => { e.preventDefault(); document.querySelector<HTMLElement>('#main h1')?.focus(); }}>{ctx.tr('ui.skip')}</a>}
      <Suspense fallback={<p className="page" aria-busy="true">{ctx.tr('ui.loading')}</p>}><Screen /></Suspense>
      <Live />
    </CloudCtx.Provider></AppCtx.Provider>
  );
}
