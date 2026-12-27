// Settings and progress go through Store (PRD 7). Local first (IndexedDB); Supabase sync comes in Phase 5.
// Each profile on the phone has its own state: keys `profiles` and `state:<id>`.
import type { AppState } from '../core/types.ts';
import type { ClassData } from '../core/coachClass.ts';
import { restore } from '../core/srs.ts';
import { t } from '../content/i18n/index.ts';

export type AvatarColour = 'gold' | 'red' | 'green' | 'blue' | 'purple' | 'pink';
export interface Avatar { piece: 'k' | 'q' | 'r' | 'b' | 'n' | 'p'; colour: AvatarColour }
/** `owner` is the account id once a logged-in adult saved this profile online (spec 2026-12-27 login and coach). */
export interface Profile { id: string; name: string; avatar: Avatar; owner?: string }
export interface ProfileList { current: string; list: Profile[] }
export const MAX_PROFILES = 4, NAME_MAX = 12;

/** A read that fails rejects: it must never look like an empty phone, or the next write would replace real progress. */
export interface Store {
  profiles(): Promise<ProfileList>;
  /** `profiles()`, but an empty phone first gets `make()` as its profile. Two tabs cannot both make one. */
  ensureProfile(make: () => Profile): Promise<ProfileList>;
  saveProfiles(p: ProfileList): Promise<void>;
  load(id: string): Promise<AppState>;
  save(id: string, s: AppState): Promise<void>;
  remove(id: string): Promise<void>;
  /** The coach's class (coach card), raw: check it with parseClass. Null when there is none. */
  loadClass(): Promise<unknown>;
  /** Throws when it cannot be saved, so the coach can be told. */
  saveClass(c: ClassData): Promise<void>;
}

// randomUUID is missing on plain http pages, such as the app opened on a phone over the LAN.
const newId = (): string => typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);

export const newProfile = (name: string, avatar: Avatar = { piece: 'n', colour: 'gold' }): Profile =>
  ({ id: newId(), name, avatar });

interface KV {
  get(k: string): Promise<unknown>;
  set(k: string, v: unknown): Promise<void>;
  del(k: string): Promise<void>;
}

/** The single state saved before there were profiles. */
const OLD = 'state';
const key = (id: string) => `state:${id}`;

function kvStore(kv: KV): Store {
  // One profile read-or-write at a time: in this store by the queue, across tabs by the Web Lock where the browser has it.
  let tail: Promise<unknown> = Promise.resolve();
  function alone<T>(f: () => Promise<T>): Promise<T> {
    const r = tail.then((): Promise<T> => globalThis.navigator?.locks ? navigator.locks.request('chess-coach-profiles', f) : f());
    tail = r.catch(() => { /* the caller gets the error */ });
    return r;
  }

  async function read(): Promise<ProfileList> {
    const p = await kv.get('profiles');
    if (p) return p as ProfileList;
    const old = await kv.get(OLD);
    // Another tab may have moved it since the read above; `profiles` is written before the old key goes.
    if (!old) return ((await kv.get('profiles')) as ProfileList | undefined) || { current: '', list: [] };
    // In this order: stopping half way leaves the old key, and the next start tries again.
    const first = newProfile(t(restore(old).lang, 'ui.player', { n: 1 }));
    const made = { current: first.id, list: [first] };
    await kv.set(key(first.id), old);
    await kv.set('profiles', made);
    await kv.del(OLD).catch(() => { /* a leftover copy is ignored once `profiles` exists */ });
    return made;
  }

  return {
    profiles: () => alone(read),
    ensureProfile: make => alone(async () => {
      const p = await read();
      if (p.list.length) return p;
      const first = make(), made = { current: first.id, list: [first] };
      await kv.set('profiles', made);
      return made;
    }),
    saveProfiles: p => kv.set('profiles', p),
    async load(id) { return restore(await kv.get(key(id))); },
    async save(id, s) { try { await kv.set(key(id), s); } catch { /* storage full or blocked: keep playing */ } },
    async remove(id) { try { await kv.del(key(id)); } catch { /* ignore */ } },
    async loadClass() { return (await kv.get('class')) ?? null; },
    saveClass: c => kv.set('class', c)
  };
}

/** A plain copy, taken at the moment of the call. */
const copy = (v: unknown): unknown => JSON.parse(JSON.stringify(v));

const DB = 'chess-coach', OS = 'kv';

/** e2e only: a tab marked as a second phone keeps its own profiles, while sharing the pretend server with the first tab. */
function dbName(): string {
  try { const p = globalThis.sessionStorage?.getItem('e2e-phone'); return p ? `${DB}-${p}` : DB; } catch { return DB; }
}

function open(idb: IDBFactory): Promise<IDBDatabase> {
  return new Promise((ok, no) => {
    const r = idb.open(dbName(), 1);
    r.onupgradeneeded = () => { r.result.createObjectStore(OS); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}

function run<T>(db: IDBDatabase, mode: IDBTransactionMode, f: (os: IDBObjectStore) => IDBRequest): Promise<T> {
  return new Promise((ok, no) => {
    const tx = db.transaction(OS, mode), req = f(tx.objectStore(OS));
    tx.oncomplete = () => ok(req.result as T);
    tx.onerror = () => no(tx.error);
    tx.onabort = () => no(tx.error);
  });
}

export function idbStore(idb: IDBFactory | undefined = globalThis.indexedDB): Store {
  if (!idb) return localStore();
  let db: Promise<IDBDatabase> | null = null;
  const get = () => (db ??= open(idb));
  // Nothing leaves the device.
  return kvStore({
    async get(k) { return run(await get(), 'readonly', os => os.get(k)); },
    async set(k, v) { const c = copy(v); await run(await get(), 'readwrite', os => os.put(c, k)); },
    async del(k) { await run(await get(), 'readwrite', os => os.delete(k)); }
  });
}

/** Fallback when IndexedDB is not available (some private browsing modes). The old key was `chess-coach-state`. */
export function localStore(ls: Storage | undefined = globalThis.localStorage): Store {
  const K = 'chess-coach-';
  return kvStore({
    async get(k) { return JSON.parse(ls?.getItem(K + k) || 'null'); },
    async set(k, v) { ls?.setItem(K + k, JSON.stringify(v)); },
    async del(k) { ls?.removeItem(K + k); }
  });
}

export function memoryStore(): Store {
  const m = new Map<string, string>();
  return kvStore({
    async get(k) { return JSON.parse(m.get(k) ?? 'null'); },
    async set(k, v) { m.set(k, JSON.stringify(v)); },
    async del(k) { m.delete(k); }
  });
}
