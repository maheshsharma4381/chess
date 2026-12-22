// Settings and progress go through Store (PRD 7). Local first (IndexedDB); Supabase sync comes in Phase 5.
import type { AppState } from '../core/types.ts';
import { restore } from '../core/srs.ts';

export interface Store {
  load(): Promise<AppState>;
  save(s: AppState): Promise<void>;
  clear(): Promise<void>;
}

const DB = 'chess-coach', OS = 'kv', KEY = 'state';

function open(idb: IDBFactory): Promise<IDBDatabase> {
  return new Promise((ok, no) => {
    const r = idb.open(DB, 1);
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
  return {
    async load() {
      try { return restore(await run(await get(), 'readonly', os => os.get(KEY))); } catch { return restore(null); }
    },
    async save(s) {
      // Structured clone keeps it a plain copy; nothing leaves the device.
      try { await run(await get(), 'readwrite', os => os.put(JSON.parse(JSON.stringify(s)), KEY)); } catch { /* storage full or blocked: keep playing */ }
    },
    async clear() { try { await run(await get(), 'readwrite', os => os.delete(KEY)); } catch { /* ignore */ } }
  };
}

/** Fallback when IndexedDB is not available (some private browsing modes). */
export function localStore(ls: Storage | undefined = globalThis.localStorage): Store {
  const K = 'chess-coach-state';
  return {
    async load() { try { return restore(JSON.parse(ls?.getItem(K) || 'null')); } catch { return restore(null); } },
    async save(s) { try { ls?.setItem(K, JSON.stringify(s)); } catch { /* ignore */ } },
    async clear() { try { ls?.removeItem(K); } catch { /* ignore */ } }
  };
}

export function memoryStore(): Store {
  let v: string | null = null;
  return {
    async load() { return restore(v ? JSON.parse(v) : null); },
    async save(s) { v = JSON.stringify(s); },
    async clear() { v = null; }
  };
}
