// A pretend server for unit and e2e tests (spec 2026-12-27 login and coach, section 9). It keeps the same access rules as the
// row-level security table in section 8: a call the real server would refuse throws Error('denied').
// The "server" is one JSON value in `store`, so two pages of one browser share it; live data goes over a BroadcastChannel.
import type { Account, ClassInfo, Cloud, LiveState, Member } from './Cloud.ts';
import { CODE_ALPHABET, MIN_PASSWORD } from './Cloud.ts';
import type { Summary } from '../core/summary.ts';
import { GAME_TARGET, type CoachHw } from '../core/homework.ts';
import type { OnlineProfile } from '../core/sync.ts';
import { today } from '../core/srs.ts';
import { act, GAMES_A_DAY, isKey, isNameCode, KEEP_MS, MINUTES, newGame, OPEN_INVITES, settle, sit, viewOf, type FriendGame } from '../core/friendGame.ts';

const DB = 'cloud-fake-db', SESSION = 'cloud-fake-session', GAMES = 'cloud-fake-games';
export const FAKE_CODE = '123456', FAKE_GOOGLE = 'google@test.local';
const MAX_CLASSES = 3;

interface Klass { id: string; owner: string; name: string; coachName: string; code: string; created: number; archived: boolean }
interface Db {
  consents: { user: string; kind: string; version: number; at: number }[];
  profiles: Record<string, Omit<OnlineProfile, 'id'>>;
  classes: Record<string, Klass>;
  members: Record<string, { classId: string; joined: number }>;
  stats: Record<string, { summary: Summary; updatedAt: number }>;
  homework: Record<string, CoachHw>;
  progress: Record<string, { done: number; total: number }>;
  nudges: Record<string, { hwId: string; profileId: string; at: number; seen: boolean }>;
  /** Test passwords by email, kept plain: only the pretend server has them. */
  passwords: Record<string, string>;
  friends: Record<string, FriendGame>;
}
const empty = (): Db => ({ consents: [], profiles: {}, classes: {}, members: {}, stats: {}, homework: {}, progress: {}, nudges: {}, passwords: {}, friends: {} });

type Msg = { t: 'live'; owner: string; profileId: string; s: LiveState | null } | { t: 'hello' } | { t: 'friend'; id: string };

let seq = 0;
const id = (p: string) => `${p}-${Date.now().toString(36)}-${(seq++).toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
const denied = () => new Error('denied');
const info = (k: Klass): ClassInfo => ({ id: k.id, name: k.name, coachName: k.coachName, code: k.code });
const hwTotal = (h: CoachHw) => h.kind === 'puzzles' ? h.count : 1;

export function fakeCloud(store: Storage = localStorage, channel = 'cloud-fake'): Cloud {
  // The session is per tab (sessionStorage) in the browser, and per fake in unit tests, which pass their own store.
  const sess = store === globalThis.localStorage && typeof sessionStorage !== 'undefined' ? sessionStorage : null;
  let me: Account | null = sess ? JSON.parse(sess.getItem(SESSION) ?? 'null') as Account | null : null;
  const listeners = new Set<(a: Account | null) => void>();
  const bc = typeof BroadcastChannel === 'function' ? new BroadcastChannel(channel) : null;
  const watchers = new Set<(m: Msg) => void>();
  let mine: LiveState | null = null;

  const read = (): Db => ({ ...empty(), ...JSON.parse(store.getItem(DB) ?? 'null') as Db | null });
  const write = (db: Db) => store.setItem(DB, JSON.stringify(db));
  /** One change to the friend games at a time, as the real server's row lock: two tabs writing one localStorage value at once
      lose a move. In the browser they are therefore one IndexedDB transaction; if `f` throws, nothing is kept. */
  async function games<T>(f: (all: Record<string, FriendGame>) => T): Promise<T> {
    if (!sess || typeof indexedDB === 'undefined') { const db = read(), x = f(db.friends); write(db); return x; }
    const base = await new Promise<IDBDatabase>((ok, no) => {
      const q = indexedDB.open(GAMES, 1);
      q.onupgradeneeded = () => q.result.createObjectStore('all'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error!);
    });
    try {
      return await new Promise<T>((ok, no) => {
        const tx = base.transaction('all', 'readwrite'), all = tx.objectStore('all'), q = all.get(1);
        let x: T, bad: unknown;
        q.onsuccess = () => { try { const gs = (q.result ?? {}) as Record<string, FriendGame>; x = f(gs); all.put(gs, 1); } catch (e) { bad = e; tx.abort(); } };
        tx.oncomplete = () => ok(x); tx.onabort = () => no(bad ?? tx.error);
      });
    } finally { base.close(); }
  }
  function setMe(a: Account | null) {
    me = a;
    if (sess) { if (a) sess.setItem(SESSION, JSON.stringify(a)); else sess.removeItem(SESSION); }
    for (const f of listeners) f(a);
  }
  // e2e's 'no internet': every call that would reach the server fails, as a real one would offline.
  // In sessionStorage it is this tab's only: one of two phones loses its internet.
  const reach = () => { if (store.getItem('cloud-fake-down') === '1' || sess?.getItem('cloud-fake-down') === '1') throw new Error('offline'); };
  const user = (): Account => { reach(); if (!me) throw denied(); return me; };
  const ownProfile = (db: Db, pid: string) => { const u = user(); if (db.profiles[pid]?.owner !== u.id) throw denied(); return u; };
  const ownClass = (db: Db, cid: string) => { const u = user(), k = db.classes[cid]; if (!k || k.owner !== u.id) throw denied(); return k; };
  const live = (db: Db) => Object.values(db.classes).filter(k => !k.archived);
  const hwOf = (db: Db, cid: string, pid: string) => Object.values(db.homework).filter(h => h.classId === cid && (h.profileId === null || h.profileId === pid));
  /** Everything kept for one profile, apart from its row. */
  function dropProfile(db: Db, pid: string) {
    delete db.members[pid]; delete db.stats[pid];
    for (const k of Object.keys(db.progress)) if (k.endsWith(`:${pid}`)) delete db.progress[k];
    for (const [k, n] of Object.entries(db.nudges)) if (n.profileId === pid) delete db.nudges[k];
  }
  function dropClass(db: Db, cid: string) {
    for (const [pid, m] of Object.entries(db.members)) if (m.classId === cid) delete db.members[pid];
    for (const h of Object.values(db.homework)) if (h.classId === cid) {
      delete db.homework[h.id];
      for (const k of Object.keys(db.progress)) if (k.startsWith(`${h.id}:`)) delete db.progress[k];
      for (const [k, n] of Object.entries(db.nudges)) if (n.hwId === h.id) delete db.nudges[k];
    }
    delete db.classes[cid];
  }
  function login(email: string): Account {
    const a = { id: `u:${email.toLowerCase()}`, email: email.toLowerCase() };
    setMe(a);
    return a;
  }

  if (bc) bc.onmessage = (e: MessageEvent<Msg>) => {
    if (e.data.t === 'hello') { if (mine && me) bc.postMessage({ t: 'live', owner: me.id, profileId: mine.profileId, s: mine } satisfies Msg); return; }
    for (const w of watchers) w(e.data);
  };
  if (typeof window !== 'undefined') window.addEventListener('pagehide', () => { if (mine && me) bc?.postMessage({ t: 'live', owner: me.id, profileId: mine.profileId, s: null } satisfies Msg); });

  /** Live messages a watcher may see: sent by the profile's owner, about a profile in a class this account owns. */
  function allowed(m: Extract<Msg, { t: 'live' }>, cid?: string) {
    const db = read(), k = db.classes[db.members[m.profileId]?.classId ?? ''];
    return !!me && db.profiles[m.profileId]?.owner === m.owner && !!k && k.owner === me.id && (!cid || k.id === cid);
  }

  return {
    account: () => me,
    onAccount(f) { listeners.add(f); return () => listeners.delete(f); },
    async signInGoogle() { login(FAKE_GOOGLE); },
    async sendCode(email) { if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('bad email'); },
    async verifyCode(email, code) { if (code.trim() !== FAKE_CODE) throw new Error('bad code'); return login(email); },
    async signUp(email, password) {
      const e = email.trim().toLowerCase(), db = read();
      if (!/^\S+@\S+\.\S+$/.test(e)) throw new Error('bad email');
      if (password.length < MIN_PASSWORD) throw new Error('weak');
      if (db.passwords[e] !== undefined) throw new Error('taken');
      db.passwords[e] = password; write(db);
      // e2e's 'confirm the email first': the account exists, but there is no login until the link is opened.
      return store.getItem('cloud-fake-confirm') === '1' ? null : login(e);
    },
    async signIn(email, password) {
      const e = email.trim().toLowerCase();
      if (read().passwords[e] !== password) throw new Error('bad login');
      return login(e);
    },
    async changePassword(current, next) {
      const e = user().email, db = read();
      if (db.passwords[e] !== current) throw new Error('bad login');
      if (next.length < MIN_PASSWORD) throw new Error('weak');
      if (next === current) throw new Error('same');
      db.passwords[e] = next; write(db);
    },
    async sendReset(email, lang) {
      if (store.getItem('cloud-fake-down') === '1') throw new Error('offline');
      if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('bad email');
      store.setItem('cloud-fake-mail-lang', lang);
    },
    async resetPassword(email, code, next) {
      const e = email.trim().toLowerCase(), db = read();
      if (store.getItem('cloud-fake-down') === '1') throw new Error('offline');
      if (code.trim() !== FAKE_CODE || db.passwords[e] === undefined) throw new Error('bad code');
      if (next.length < MIN_PASSWORD) throw new Error('code used');
      db.passwords[e] = next; write(db);
      return login(e);
    },
    // The pretend server has no other phones: only the account and the internet are checked.
    async signOutOthers() { user(); },
    async acceptTerms(version) {
      const u = user(), db = read();
      if (db.consents.some(c => c.user === u.id && c.kind === 'adult_terms' && c.version === version)) return;
      db.consents.push({ user: u.id, kind: 'adult_terms', version, at: Date.now() }); write(db);
    },
    async signOut() { this.publishLive(null); setMe(null); },
    async deleteAccount() {
      const u = user(), db = read();
      for (const [pid, p] of Object.entries(db.profiles)) if (p.owner === u.id) { dropProfile(db, pid); delete db.profiles[pid]; }
      for (const k of Object.values(db.classes)) if (k.owner === u.id) dropClass(db, k.id);
      db.consents = db.consents.filter(c => c.user !== u.id);
      write(db);
      await games(all => { for (const g of Object.values(all)) if (g.owner === u.id) delete all[g.id]; });
      setMe(null);
    },

    async pullProfiles() {
      const u = user(), db = read();
      return Object.entries(db.profiles).filter(([, p]) => p.owner === u.id).map(([pid, p]) => ({ id: pid, ...p }));
    },
    async pushProfile(p, base) {
      const u = user(), db = read(), old = db.profiles[p.id];
      if (p.owner !== u.id || (old && old.owner !== u.id)) throw denied();
      if (old && old.updatedAt !== base) return false;
      const { id: pid, ...row } = p;
      db.profiles[pid] = row; write(db);
      return true;
    },
    async deleteProfile(pid) { const db = read(); ownProfile(db, pid); dropProfile(db, pid); delete db.profiles[pid]; write(db); },
    async pushSummary(pid, summary) { const db = read(); ownProfile(db, pid); db.stats[pid] = { summary, updatedAt: Date.now() }; write(db); },

    async classByCode(code) {
      const k = live(read()).find(x => x.code === code.trim().toUpperCase());
      return k ? { name: k.name, coachName: k.coachName } : null;
    },
    async makeClass(name, coachName) {
      const u = user(), db = read();
      if (live(db).filter(k => k.owner === u.id).length >= MAX_CLASSES) throw new Error('limit');
      const used = new Set(live(db).map(k => k.code));
      let code = '';
      do code = Array.from({ length: 5 }, () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]).join(''); while (used.has(code));
      const k: Klass = { id: id('class'), owner: u.id, name, coachName, code, created: Date.now(), archived: false };
      db.classes[k.id] = k; write(db);
      return info(k);
    },
    async myClasses() { const u = user(); return live(read()).filter(k => k.owner === u.id).sort((a, b) => a.created - b.created).map(info); },
    async join(code, pid) {
      const db = read(); ownProfile(db, pid);
      const k = live(db).find(x => x.code === code.trim().toUpperCase());
      if (!k) throw new Error('no class');
      db.members[pid] = { classId: k.id, joined: Date.now() }; write(db);
      return info(k);
    },
    async leave(pid) { const db = read(); ownProfile(db, pid); delete db.members[pid]; write(db); },
    async classOf(pid) {
      const db = read(); ownProfile(db, pid);
      const k = db.classes[db.members[pid]?.classId ?? ''];
      return k && !k.archived ? info(k) : null;
    },
    async members(cid) {
      const db = read(); ownClass(db, cid);
      return Object.entries(db.members).filter(([, m]) => m.classId === cid).sort((a, b) => a[1].joined - b[1].joined).map(([pid]): Member => {
        const p = db.profiles[pid]!;
        return {
          profileId: pid, nickname: p.nickname, avatar: p.avatar, summary: db.stats[pid]?.summary ?? null,
          hw: hwOf(db, cid, pid).map(h => ({ id: h.id, ...(db.progress[`${h.id}:${pid}`] ?? { done: 0, total: hwTotal(h) }) })),
        };
      });
    },
    async removeMember(cid, pid) { const db = read(); ownClass(db, cid); if (db.members[pid]?.classId !== cid) throw denied(); delete db.members[pid]; write(db); },

    async giveHomework({ profileIds, ...h }) {
      const db = read(); ownClass(db, h.classId);
      // The same limits as the server's CHECKs (supabase/migrations/0001_cloud.sql and 0003_minors.sql).
      if (!/^[A-Za-z0-9_-]{1,64}$/.test(h.target) || (h.kind === 'game' && h.target !== GAME_TARGET) || h.count < 1 || h.count > 50) throw new Error('bad homework');
      // One statement on the server: every row is checked before any is kept.
      for (const pid of profileIds) if (pid !== null && db.members[pid]?.classId !== h.classId) throw denied();
      const given = Date.now(), made: CoachHw[] = profileIds.map(profileId => ({ ...h, profileId, id: id('hw'), given }));
      for (const x of made) db.homework[x.id] = x;
      write(db);
      return made;
    },
    async homeworkFor(pid) {
      const db = read(); ownProfile(db, pid);
      const m = db.members[pid];
      if (!m) return [];
      const d = today();
      return hwOf(db, m.classId, pid).filter(h => h.due + 7 >= d).sort((a, b) => a.given - b.given);
    },
    async classHomework(cid) { const db = read(); ownClass(db, cid); return Object.values(db.homework).filter(h => h.classId === cid).sort((a, b) => b.given - a.given); },
    async pushProgress(hwId, pid, done, total) {
      const db = read(); ownProfile(db, pid);
      const h = db.homework[hwId];
      if (!h || db.members[pid]?.classId !== h.classId) throw denied();
      db.progress[`${hwId}:${pid}`] = { done, total }; write(db);
    },
    async nudge(hwId, pid) {
      const db = read(), h = db.homework[hwId];
      if (!h) throw denied();
      ownClass(db, h.classId);
      db.nudges[id('nudge')] = { hwId, profileId: pid, at: Date.now(), seen: false }; write(db);
    },
    async nudgesFor(pid) {
      const db = read(); ownProfile(db, pid);
      return Object.entries(db.nudges).filter(([, n]) => n.profileId === pid && !n.seen).map(([nid, n]) => ({ id: nid, hwId: n.hwId }));
    },
    async seeNudge(nid) {
      const db = read(), n = db.nudges[nid];
      if (!n) return;
      ownProfile(db, n.profileId);
      n.seen = true; write(db);
    },

    publishLive(s) {
      try {
        const pid = s?.profileId ?? mine?.profileId;
        if (!me || !pid) { mine = null; return; }
        if (s && read().profiles[s.profileId]?.owner !== me.id) return;
        mine = s;
        bc?.postMessage({ t: 'live', owner: me.id, profileId: pid, s } satisfies Msg);
      } catch { /* play never waits for the network */ }
    },
    watchClass(cid, f) {
      const now: Record<string, LiveState> = {};
      const w = (m: Msg) => {
        if (m.t !== 'live' || !allowed(m, cid)) return;
        if (m.s) now[m.profileId] = m.s; else delete now[m.profileId];
        f({ ...now });
      };
      watchers.add(w); bc?.postMessage({ t: 'hello' } satisfies Msg);
      return () => { watchers.delete(w); };
    },
    watchStudent(pid, f) {
      const w = (m: Msg) => { if (m.t === 'live' && m.profileId === pid && allowed(m)) f(m.s); };
      watchers.add(w); bc?.postMessage({ t: 'hello' } satisfies Msg);
      return () => { watchers.delete(w); };
    },

    // The rules are core/friendGame.ts; supabase/migrations/0005_friend_games.sql says the same in SQL.
    async friendMake({ invite, key, mins, side, face }) {
      const u = user(), now = Date.now();
      if (!isKey(invite) || !isKey(key) || !isNameCode(face.name) || !MINUTES.includes(mins)) throw new Error('bad game');
      return games(all => {
        for (const g of Object.values(all)) { settle(g, now); if (now - g.touched > KEEP_MS) delete all[g.id]; }
        const own = Object.values(all).filter(g => g.owner === u.id);
        if (own.filter(g => g.state === 'invited' || g.state === 'came').length >= OPEN_INVITES || own.filter(g => g.expires > now).length >= GAMES_A_DAY) throw new Error('limit');
        const g = newGame({ id: id('game'), owner: u.id, invite, key, mins, side, face }, now);
        all[g.id] = g;
        return g.id;
      });
    },
    async friendLook(invite) {
      reach();
      return games(all => {
        const g = Object.values(all).find(x => x.invite === invite);
        if (!g) return null;
        settle(g, Date.now());
        return g.state === 'invited' ? { face: { name: g.host.name, avatar: g.host.avatar }, mins: g.mins } : null;
      });
    },
    async friendJoin(invite, key, face) {
      reach();
      if (!isKey(key) || !isNameCode(face.name)) throw new Error('bad game');
      const gid = await games(all => {
        const g = Object.values(all).find(x => x.invite === invite);
        if (!g || !sit(g, key, face, Date.now())) throw new Error('gone');
        return g.id;
      });
      bc?.postMessage({ t: 'friend', id: gid } satisfies Msg);
      return gid;
    },
    async friendAct(gid, key, a) {
      reach();
      const { tell, view } = await games(all => {
        const g = all[gid], w = g?.host.key === key ? 'h' : g?.guest?.key === key ? 'g' : null, now = Date.now();
        if (!g || !w) throw new Error('gone');
        const was = g.state;
        act(g, w, a, now);
        return { tell: a.do !== 'here' || g.state !== was, view: viewOf(g, w, now) };
      });
      if (tell) bc?.postMessage({ t: 'friend', id: gid } satisfies Msg);
      return view;
    },
    friendWatch(gid, f, up) {
      const w = (m: Msg) => { if (m.t === 'friend' && m.id === gid) f(); };
      watchers.add(w); up(!!bc);
      return () => { watchers.delete(w); };
    },
  };
}
