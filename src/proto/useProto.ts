// PROTOTYPE only (VITE_PROTO=1): "#p=<page>,<lang>,<look>" opens any page of the real app with sample data.
import { useEffect, useRef, type MutableRefObject } from 'react';
import type { AppState, Lang } from '../core/types.ts';
import { fresh, today } from '../core/srs.ts';
import { ORDER, classFor } from '../core/klass.ts';
import { startCheck } from '../core/check.ts';
import { LEVELS } from '../core/levels.ts';
import { PLACEMENT } from '../core/placement.ts';
import type { Profile, ProfileList, Store } from '../data/store.ts';
import type { Options, Result } from '../play/session.ts';
import type { Route } from '../ui/ctx.tsx';
import type { CloudApi } from '../ui/account/useCloud.ts';
import { LOGIN_MODE } from '../ui/account/useCloud.ts';
import { friendStart, type Stage } from '../ui/friend/sample.ts';
import { protoStore } from './store.ts';
import { buildCard } from '../core/card.ts';
import { learner, ME, nameOf, profile, serverRows } from './sample.ts';

export { PROTO } from './flag.ts';
export interface Deps {
  store: Store; state: MutableRefObject<AppState>; loaded: boolean; cloud: CloudApi;
  open(p: ProfileList, x: AppState): void; go(r: Route): void; start(o: Options): void; setResult(r: Result | null): void;
  openReview(id: string, from: 'result' | 'profile'): void; openCoach(n: number): void;
}
const MATE = 'rn1q1bnr/ppp1kB1p/3p2p1/3NN3/4P3/8/PPPP1PPP/R1BbK2R b KQ - 2 7';

export function useProto(deps: Deps) {
  const dep = useRef(deps); dep.current = deps;
  (window as unknown as { __proto: Deps }).__proto = deps;
  const ready = deps.loaded && !!deps.cloud.cloud;
  useEffect(() => {
    if (!ready) return;
    let run = 0, live: ReturnType<typeof setInterval> | undefined;
    const pause = (ms = 60) => new Promise(r => setTimeout(r, ms));
    const show = async () => {
      const m = /^#p=([\w-]+),(hi|en),(dark|light)$/.exec(location.hash);
      if (!m) return;
      const id = m[1]!, lang = m[2] as Lang, theme = m[3] as 'dark' | 'light', mine = ++run, d = today();
      clearInterval(live);
      const { store } = dep.current, cloud = dep.current.cloud.cloud!;
      const coach = ['coach-class', 'coach-student', 'live', 'class-new'].includes(id), member = ['home', 'home-done', 'home-exam', 'account', 'profile'].includes(id) || coach;
      const first = ['welcome', 'choice', 'games-q', 'login', 'signup', 'reset'].includes(id);
      await cloud.signOut();
      const s: AppState = first ? { ...fresh(), lang, theme, board3d: false, greeted: false } : learner(lang, theme);
      if (id === 'home-check') { s.games = []; s.log = {}; s.done = {}; startCheck(s); }
      if (id === 'learn-far') { for (const x of LEVELS.slice(0, 4).flat()) s.done[x] = 3; s.done.deflection = 3; s.exams = Object.fromEntries([1, 2, 3, 4].map(n => [n, { best: 5, at: d }])); }
      if (id === 'home-new' || id === 'learn-new') { s.games = []; s.log = {}; s.done = {}; s.slips = []; s.badges = {}; delete s.ladder; delete s.exams; }
      if (id === 'home-done') { const c = classFor(s, d); s.cls = { id: c.id, d, done: [...ORDER], end: d }; s.gift = { id: 'famous:greco', d }; s.hw = { kind: 'puzzles', theme: 'pin', left: 4 }; }
      if (id === 'wrap') { const c = classFor(s, d); s.cls = { id: c.id, d, done: ['warm', ...ORDER.filter(x => x !== 'wrap' && x !== 'warm')], gameId: s.games[0]!.id, moment: { fen: s.slips[0]!.fen, played: s.slips[0]!.played, best: s.slips[0]!.best } }; }
      s.updated = s.synced = Date.now() - 6e4; protoStore.setItem('cloud-fake-db', serverRows(lang, s));
      if (id === 'home-exam') delete s.exams;
      const p = profile(lang, member && !coach ? ME : undefined);
      const two: Profile = { id: 'p-2', name: lang === 'hi' ? 'नन्हा चीता' : 'Little Cheetah', avatar: { piece: 'q', colour: 'pink' } }, list: ProfileList = { current: p.id, list: first ? [p] : [p, two] };
      await store.saveClass({ lang, students: [[0, learner(lang, theme)], [1, { ...learner(lang, theme), puzzles: { rating: 1180, solved: 90, tried: 110, seen: [] } }], [2, { ...learner(lang, theme), log: {} }]].map(([i, x]) => ({ id: 'sample' + i + 'X', name: nameOf(lang, i as number), added: d - 9, cards: [buildCard(x as AppState, 'sample' + i + 'X', d - (i as number) * 2)] })) });
      await store.saveProfiles(list); await store.save(p.id, s); await store.save('p-2', { ...fresh(), lang, theme, ready: true });
      if (mine !== run) return;
      dep.current.setResult(null); dep.current.open(list, s);
      if (coach) await cloud.signIn('coach@example.com', 'sample-only'); else if (member) await cloud.signIn('player@example.com', 'sample-only');
      dep.current.cloud.refresh(); dep.current.cloud.setOpenClassId(coach ? 'class-1' : null); dep.current.cloud.setOpenStudentId(coach ? 's-2' : null);
      await pause(); if (mine !== run) return;
      const { go, start, setResult, openReview, openCoach } = dep.current;
      const result = (r: Result) => { setResult(r); go('result'); };
      const board: Record<string, Options> = {
        lesson: { mode: 'learn', id: 'skewer' }, game: { mode: 'free', resume: { pgn: '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d4 exd4 6. cxd4 Bb4+ 7. Nc3 Nxe4 8. O-O Nxc3 9. bxc3 Bxc3', side: 'w', rated: true } },
        'ladder-game': { mode: 'free', ladder: 1, from: 'ladder-coach' }, stars: { mode: 'mini', mini: { game: 'stars', piece: 'n', n: 2 }, from: 'games' }, pawns: { mode: 'mini', mini: { game: 'pawns', level: 1 }, from: 'games' },
        kinggame: { mode: 'mini', mini: { game: 'king', seed: 3 }, from: 'games' }, fix: { mode: 'fix', fen: s.slips[0]?.fen }, 'one-phone': { mode: 'friend' }, placement: { mode: 'test', test: PLACEMENT },
        puzzle: { mode: 'puzzle', puzzle: { id: 'sample', fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', moves: ['a7a6', 'h5f7'], rating: 800, theme: 'mateIn1' } }
      };
      if (id.startsWith('friend-')) { friendStart.set(id.slice(7) as Stage); go('friend'); }
      else if (board[id]) start(board[id]!);
      else if (id === 'review' || id === 'review-walk') { openReview(s.games[0]!.id, 'profile'); if (id === 'review-walk') { await pause(900); document.querySelector<HTMLElement>('.report .main')?.click(); await pause(300); document.querySelector('.movelist [data-mark=blunder]')?.closest('li')?.querySelector<HTMLElement>('button[data-mark=blunder]')?.click(); await pause(50); scrollTo(0, 0); } }
      else if (id === 'res-win') result({ kind: 'game', won: true, slips: [], fen: MATE, side: 'w', gameId: s.games[1]!.id, rating: { value: 640, delta: 38, helped: false }, badges: ['firstWin'] });
      else if (id === 'res-lesson') result({ kind: 'lesson', id: 'fork', stars: 3, slips: 0, text: lang === 'hi' ? 'एक चाल से दो मोहरों पर हमला। यही फोर्क है।' : 'One move attacks two pieces. That is a fork.', fen: 'r3k3/2N5/8/8/8/8/8/4K3 b - - 0 1', side: 'w' });
      else if (id === 'res-rush') result({ kind: 'rush', score: 12, best: 12, prev: 9, newBest: true, why: 'time' });
      else if (id === 'res-ladder') result({ kind: 'game', won: true, slips: [], fen: MATE, side: 'w', gameId: s.games[1]!.id, ladder: { n: 1, last: 'wlww', passed: true, counted: true } });
      else if (id === 'ladder-coach') openCoach(1);
      else if (id === 'login' || id === 'signup' || id === 'reset') { if (id === 'signup') sessionStorage.setItem(LOGIN_MODE, 'new'); else sessionStorage.removeItem(LOGIN_MODE); go('login'); await pause(350); if (id === 'signup') document.querySelectorAll<HTMLElement>('.login .seg button')[1]?.click(); if (id === 'reset') [...document.querySelectorAll<HTMLElement>('.login .plain, .login .link')].find(x => /भूल|Forgot/i.test(x.textContent ?? ''))?.click(); }
      else if (id === 'choice' || id === 'games-q') { go('welcome'); await pause(200); document.querySelector<HTMLElement>('.wlc-end .link')?.click(); if (id === 'games-q') { await pause(150); document.querySelectorAll<HTMLElement>('.opts button')[1]?.click(); } }
      else if (id === 'welcome') go('welcome');
      else if (id.startsWith('home')) go('home');
      else if (id.startsWith('learn')) go('learn');
      else if (id === 'klass') location.hash = 'class';
      else if (id === 'join') { sessionStorage.setItem('join', 'K7MQ4'); go('join'); }
      else go(id as Route);
      if (id === 'live') { // a student playing now
        const fens: [string, [string, string]][] = [['r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3', ['f1', 'c4']], ['r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', ['g8', 'f6']]];
        const bc = new BroadcastChannel('cloud-fake'); let i = 0;
        const send = () => { const [fen, last] = fens[i++ % 2]!; bc.postMessage({ t: 'live', owner: 'u:s1@example.com', profileId: 's-2', s: { profileId: 's-2', activity: 'game:' + (i % 2 ? 3 : 4), fen, last, slips: 1, side: 'w', friend: false } }); };
        for (const ms of [200, 600, 1200]) setTimeout(send, ms); live = setInterval(send, 2500);
      }
    };
    void show();
    const on = () => { void show(); };
    addEventListener('hashchange', on);
    return () => { clearInterval(live); removeEventListener('hashchange', on); };
  }, [ready]);
}
