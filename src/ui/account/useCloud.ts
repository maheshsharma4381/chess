// The account, as the screens see it (spec 2026-12-27 login and coach, sections 3 and 4).
// App owns the profiles and the store, so the work that changes them lives here and App passes them in.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import type { AppState } from '../../core/types.ts';
import type { Account, ClassInfo, Cloud } from '../../cloud/Cloud.ts';
import { friendGame, loadCloud } from '../../cloud/load.ts';
import { makeSyncer } from '../../cloud/syncer.ts';
import { decide, forget, planLogin, type OnlineProfile } from '../../core/sync.ts';
import { fresh, restore } from '../../core/srs.ts';
import { raw, t } from '../../content/i18n/index.ts';
import { MAX_PROFILES, newProfile, type Profile, type ProfileList, type Store } from '../../data/store.ts';
import { clearPending } from './pending.ts';

export type SaveState = 'saved' | 'later' | 'idle';
/** sessionStorage keys: the class code from an invite, and where to go once a login is done. Both survive Google's round trip. */
export const JOIN = 'join', AFTER_LOGIN = 'after-login';
/** sessionStorage key: the Welcome's "नया खाता बनाइए" opens the login on its new-account tab. */
export const LOGIN_MODE = 'login-mode';
/** Which profiles stay on the phone when more than four would: the choices, how many fit, and the answer. */
export type Pick = (choices: Profile[], room: number) => Promise<string[]>;

export interface CloudApi {
  /** Null when the build has no server and no fake: every account and class screen is hidden. */
  cloud: Cloud | null;
  account: Account | null;
  saveState: SaveState;
  savedAt: number | null;
  /** A one-time line for the account card ("✓ लॉगिन हो गया…"). */
  note: string;
  setNote(s: string): void;
  /** Right after a login: accept the terms, then link, remove and download profiles as planLogin says. */
  afterLogin(pick: Pick): Promise<void>;
  /** Link the open profile to the account and save it online: only when the adult asks. */
  linkCurrent(): Promise<void>;
  logout(keep: boolean): Promise<void>;
  deleteAll(): Promise<void>;
  /** The open profile's class, and the classes this account owns (spec section 5). */
  klass: ClassInfo | null;
  mine: ClassInfo[];
  /** Read both again, after joining, leaving or making a class. */
  refresh(): void;
  /** Link one profile of this phone (not only the open one) and save it online, under the name the coach will see. */
  linkProfile(id: string, name: string): Promise<void>;
  /** The class open on the coach's screen. */
  openClassId: string | null;
  setOpenClassId(id: string | null): void;
  /** The student open on the coach's student page. */
  openStudentId: string | null;
  setOpenStudentId(id: string | null): void;
}

const nothing = async () => {};
export const CloudCtx = createContext<CloudApi>({ cloud: null, account: null, saveState: 'idle', savedAt: null, note: '', setNote: () => {}, afterLogin: nothing, linkCurrent: nothing, logout: nothing, deleteAll: nothing, klass: null, mine: [], refresh: () => {}, linkProfile: nothing, openClassId: null, setOpenClassId: () => {}, openStudentId: null, setOpenStudentId: () => {} });
export const useCloud = () => useContext(CloudCtx);

export interface CloudDeps {
  store: Store;
  state: MutableRefObject<AppState>;
  profileId: MutableRefObject<string>;
  profiles: ProfileList;
  setProfiles(p: ProfileList): void;
  /** Open another profile (and go home). */
  open(p: ProfileList, x: AppState): void;
  /** Replace the open profile's state in place. */
  reload(x: AppState): void;
}

/** The online copy as this phone keeps it: it has seen that copy, and nothing has changed here since. */
function downloaded(o: OnlineProfile): AppState {
  return { ...restore(o.state), updated: o.updatedAt, synced: o.updatedAt };
}

export function useCloudSetup(deps: CloudDeps): { api: CloudApi; touch(): void } {
  const dep = useRef(deps);
  dep.current = deps;
  // Read by the syncer between renders, and set at once when a login changes the list.
  const list = useRef(deps.profiles);
  list.current = deps.profiles;
  const [cloud, setCloud] = useState<Cloud | null>(null);
  const [account, setAccount] = useState<Account | null>(null);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [note, setNote] = useState('');
  // The class with the profile it was read for: a class read for another profile is never this one's.
  const [klassOf, setKlassOf] = useState<{ pid: string; k: ClassInfo | null } | null>(null);
  const [mine, setMine] = useState<ClassInfo[]>([]);
  const [bump, setBump] = useState(0);
  const [openClassId, setOpenClassId] = useState<string | null>(null);
  const [openStudentId, setOpenStudentId] = useState<string | null>(null);
  // Bumped when a save was refused because another device wrote first: read the online copy again.
  const [stale, setStale] = useState(0);

  // A failed load (offline on the first visit) is tried again when the internet is back, and every 30 seconds.
  useEffect(() => {
    let live = true;
    const stop = () => { clearInterval(timer); removeEventListener('online', load); };
    const load = () => { void loadCloud().then(c => { if (live) { stop(); setCloud(c); setAccount(c?.account() ?? null); } }, () => {}); };
    const timer = setInterval(load, 30_000);
    addEventListener('online', load);
    load();
    return () => { live = false; stop(); };
  }, []);
  useEffect(() => { if (!cloud) return; setAccount(cloud.account()); return cloud.onAccount(setAccount); }, [cloud]);

  /** Keep the online time this phone has now seen, without counting it as a change (no new `updated`). */
  const markSynced = useCallback((id: string, at: number) => {
    const { state, profileId, store } = dep.current;
    if (profileId.current !== id) return;
    state.current.synced = at;
    void store.save(id, state.current);
  }, []);
  const syncer = useMemo(() => cloud && makeSyncer(cloud, () => ({
    profile: list.current.list.find(p => p.id === dep.current.profileId.current) ?? { id: '', name: '', avatar: { piece: 'n', colour: 'gold' } },
    state: dep.current.state.current,
  }), 3000, ok => { setSaveState(ok ? 'saved' : 'later'); if (ok) setSavedAt(Date.now()); },
  { synced: markSynced, stale: () => setStale(n => n + 1) }), [cloud, markSynced]);
  useEffect(() => () => syncer?.stop(), [syncer]);
  // Offline it waits; back online, the next save would do it, but there may be no next save soon.
  useEffect(() => {
    if (!syncer) return;
    const on = () => { void syncer.now(); };
    addEventListener('online', on);
    return () => removeEventListener('online', on);
  }, [syncer]);

  // On open, when the profile changes, and after a refused save: `decide` says which copy wins (core/sync.ts).
  const current = deps.profiles.current, accountId = account?.id;
  useEffect(() => {
    const cur = list.current.list.find(p => p.id === current);
    if (!cloud || !syncer || !accountId || !cur || cur.owner !== accountId) return;
    let live = true;
    void (async () => {
      try {
        const on = (await cloud.pullProfiles()).find(o => o.id === cur.id);
        if (!live || dep.current.profileId.current !== cur.id) return;
        const st = dep.current.state.current, what = decide(st.updated, st.synced, on ? on.updatedAt : null);
        if (what === 'pull' && on) {
          const x = downloaded(on);
          await dep.current.store.save(cur.id, x);
          if (!live || dep.current.profileId.current !== cur.id) return;
          dep.current.reload(x);
          setSaveState('saved'); setSavedAt(Date.now());
          return;
        }
        // This copy wins over the one just read: save it over that one.
        if (on) markSynced(cur.id, on.updatedAt);
        if (what === 'push') await syncer.now(); else { setSaveState('saved'); setSavedAt(Date.now()); }
      } catch { if (live) setSaveState('later'); }
    })();
    return () => { live = false; };
  }, [cloud, syncer, accountId, current, stale, markSynced]);

  // The open profile's class and the account's own classes. Offline they stay as they were.
  const curOwner = deps.profiles.list.find(p => p.id === current)?.owner;
  useEffect(() => {
    if (!cloud || !accountId) { setKlassOf(null); setMine([]); return; }
    let live = true;
    void cloud.myClasses().then(m => { if (live) setMine(m); }, () => {});
    if (curOwner !== accountId) { setKlassOf(null); return () => { live = false; }; }
    // Read again every minute, so a coach removing the student (or archiving the class) stops live soon.
    const read = () => { void cloud.classOf(current).then(k => { if (live) setKlassOf({ pid: current, k }); }, () => {}); };
    read();
    const timer = setInterval(read, 60_000);
    return () => { live = false; clearInterval(timer); };
  }, [cloud, accountId, current, curOwner, bump]);
  const klass = klassOf?.pid === current ? klassOf.k : null;
  const refresh = useCallback(() => setBump(b => b + 1), []);

  const linkProfile = useCallback(async (id: string, name: string) => {
    const a = cloud?.account();
    if (!cloud || !a || !syncer) return;
    const { store, profileId } = dep.current, was = await store.profiles(), x = was.list.find(p => p.id === id);
    if (!x || (x.owner && x.owner !== a.id)) throw new Error('denied');
    const linked = { ...x, owner: a.id, name: name.trim() || x.name };
    const p = { ...was, list: was.list.map(q => q.id === id ? linked : q) };
    await store.saveProfiles(p);
    list.current = p;
    dep.current.setProfiles(p);
    if (id === profileId.current) { await syncer.now(); return; }
    const st = await store.load(id), at = st.updated ?? Date.now();
    if (await cloud.pushProfile({ id, owner: a.id, nickname: linked.name, avatar: linked.avatar, state: st, updatedAt: at }, st.synced ?? null)) await store.save(id, { ...st, synced: at });
  }, [cloud, syncer]);

  const afterLogin = useCallback(async (pick: Pick) => {
    const a = cloud?.account();
    if (!cloud || !a || !syncer) return;
    const { store } = dep.current;
    await cloud.acceptTerms(raw<number>(dep.current.state.current.lang, 'ui.account.termsV') + (friendGame() ? 1 : 0)); // the friend game adds a line to the terms
    const was = await store.profiles();
    const local = await Promise.all(was.list.map(async p => ({ p, s: await store.load(p.id) })));
    const online = await cloud.pullProfiles();
    const plan = planLogin(local, was.current, online, a.id);
    const kept = was.list.filter(p => !plan.remove.includes(p.id)).map(p => p.id === plan.link ? { ...p, owner: a.id } : p);
    const down = online.filter(o => plan.download.includes(o.id)).map(o => ({ p: { id: o.id, name: o.nickname, avatar: o.avatar, owner: a.id } as Profile, s: downloaded(o) }));
    let keep = [...kept, ...down.map(x => x.p)].map(p => p.id);
    if (plan.mustPick) {
      // A profile that lives only on this phone always stays: leaving it out would lose its progress.
      const fixed = kept.filter(p => p.owner !== a.id), room = Math.max(1, MAX_PROFILES - fixed.length);
      const choices = [...kept.filter(p => p.owner === a.id), ...down.map(x => x.p)];
      const chosen = (await pick(choices, room)).filter(id => choices.some(p => p.id === id)).slice(0, room);
      keep = [...fixed.map(p => p.id), ...(chosen.length ? chosen : [choices[0]!.id])];
    }
    for (const x of down) if (keep.includes(x.p.id)) await store.save(x.p.id, x.s);
    const next = [...kept, ...down.map(x => x.p)].filter(p => keep.includes(p.id));
    const p = { current: keep.includes(was.current) ? was.current : next[0]!.id, list: next };
    await store.saveProfiles(p);
    list.current = p;
    if (p.current !== was.current) dep.current.open(p, await store.load(p.current)); else dep.current.setProfiles(p);
    // Last, so that a failure above leaves the phone as it was. Linked ones left out stay online.
    for (const q of was.list) if (!keep.includes(q.id)) await store.remove(q.id).catch(() => {});
    await syncer.now();
  }, [cloud, syncer]);

  const linkCurrent = useCallback(async () => {
    const a = cloud?.account();
    if (!a || !syncer) return;
    const { store, profileId } = dep.current, was = await store.profiles();
    const p = { ...was, list: was.list.map(x => x.id === profileId.current && !x.owner ? { ...x, owner: a.id } : x) };
    await store.saveProfiles(p);
    list.current = p;
    dep.current.setProfiles(p);
    await syncer.now();
  }, [cloud, syncer]);

  const logout = useCallback(async (keep: boolean) => {
    const a = cloud?.account();
    if (!cloud) return;
    syncer?.stop();
    await cloud.signOut();
    clearPending();
    setSaveState('idle'); setSavedAt(null);
    if (keep || !a) return;
    const { store } = dep.current;
    const was = await store.profiles(), rest = was.list.filter(p => p.owner !== a.id);
    const list2 = rest.length ? rest : [newProfile(t(dep.current.state.current.lang, 'ui.player', { n: 1 }))];
    const p = { current: list2.some(x => x.id === was.current) ? was.current : list2[0]!.id, list: list2 };
    await store.saveProfiles(p);
    list.current = p;
    if (p.current !== was.current) dep.current.open(p, rest.length ? await store.load(p.current) : fresh()); else dep.current.setProfiles(p);
    for (const q of was.list) if (q.owner === a.id) await store.remove(q.id).catch(() => {});
  }, [cloud, syncer]);

  const deleteAll = useCallback(async () => {
    const a = cloud?.account();
    if (!cloud) return;
    syncer?.stop();
    await cloud.deleteAccount();
    clearPending();
    setSaveState('idle'); setSavedAt(null);
    // The profiles stay on the phone as plain local profiles.
    const { store } = dep.current, was = await store.profiles();
    // Only this account's mark goes: a profile another account saved must never upload to whoever logs in next.
    const p = { current: was.current, list: a ? forget(was.list, a.id) : was.list };
    await store.saveProfiles(p);
    list.current = p;
    dep.current.setProfiles(p);
  }, [cloud, syncer]);

  const touch = useCallback(() => { syncer?.touch(); }, [syncer]);
  const api: CloudApi = { cloud, account, saveState, savedAt, note, setNote, afterLogin, linkCurrent, logout, deleteAll, klass, mine, refresh, linkProfile, openClassId, setOpenClassId, openStudentId, setOpenStudentId };
  return { api, touch };
}
