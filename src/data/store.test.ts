import { test, expect, vi, afterEach } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { idbStore, localStore, memoryStore, newProfile, type Store } from './store.ts';
import { fresh, finishLesson } from '../core/srs.ts';

for (const [name, make] of [['indexeddb', () => idbStore(new IDBFactory())], ['memory', () => memoryStore()]] as const) {
  test(`${name}: two profiles keep separate states`, async () => {
    const st = make();
    expect((await st.load('a')).ready).toBe(false);
    const a = fresh(); a.ready = true; a.lang = 'en'; finishLesson(a, 'rook', 0, 10);
    const b = fresh(); b.ready = true; b.lang = 'hi';
    await st.save('a', a);
    await st.save('b', b);
    const back = await st.load('a');
    expect(back.lang).toBe('en');
    expect(back.done.rook).toBe(3);
    expect(back.log[10]!.lessons).toBe(1);
    expect((await st.load('b')).lang).toBe('hi');
    await st.remove('a');
    expect(await st.load('a')).toEqual(fresh());
    expect((await st.load('b')).ready).toBe(true);
  });

  test(`${name}: class round trip and kept apart from profiles`, async () => {
    const st = make();
    expect(await st.loadClass()).toBeNull();
    const x = { lang: 'en' as const, students: [] };
    await st.saveClass(x);
    expect(await st.loadClass()).toEqual(x);
    expect((await st.profiles()).list).toEqual([]);
  });

  test(`${name}: profiles list round-trips`, async () => {
    const st = make();
    const x = newProfile('मिनी'), y = newProfile('Ravi', { piece: 'q', colour: 'blue' });
    expect(x.avatar).toEqual({ piece: 'n', colour: 'gold' });
    expect(x.id).not.toBe(y.id);
    await st.saveProfiles({ current: y.id, list: [x, y] });
    expect(await st.profiles()).toEqual({ current: y.id, list: [x, y] });
  });

  test(`${name}: an empty store has no profiles`, async () => {
    expect(await make().profiles()).toEqual({ current: '', list: [] });
  });
}

afterEach(() => { vi.unstubAllGlobals(); });

const old = () => ({ ...fresh(), ready: true, done: { rook: 3 }, game: { pgn: '1. e4', side: 'w' as const } });

/** What the app before profiles left on the phone. */
function oldIdb(value: unknown): Promise<IDBFactory> {
  const idb = new IDBFactory();
  return new Promise((ok, no) => {
    const r = idb.open('chess-coach', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('kv'); };
    r.onsuccess = () => {
      const tx = r.result.transaction('kv', 'readwrite');
      tx.objectStore('kv').put(value, 'state');
      tx.oncomplete = () => { r.result.close(); ok(idb); };
      tx.onerror = () => no(tx.error);
    };
  });
}
const idbKeys = (idb: IDBFactory) => new Promise<IDBValidKey[]>((ok, no) => {
  const r = idb.open('chess-coach', 1);
  r.onsuccess = () => { const q = r.result.transaction('kv').objectStore('kv').getAllKeys(); q.onsuccess = () => { r.result.close(); ok(q.result); }; q.onerror = () => no(q.error); };
});

async function checkMigrated(st: Store) {
  const p = await st.profiles();
  expect(p.list.map(x => x.name)).toEqual(['खिलाड़ी 1']);
  expect(p.current).toBe(p.list[0]!.id);
  const s = await st.load(p.current);
  expect(s.done.rook).toBe(3);
  expect(s.game).toEqual({ pgn: '1. e4', side: 'w' });
  return p;
}

test('indexeddb: the old single state becomes the first profile, with its saved game', async () => {
  const idb = await oldIdb(old());
  const p = await checkMigrated(idbStore(idb));
  expect((await idbKeys(idb)).sort()).toEqual(['profiles', `state:${p.current}`]);
  expect(await idbStore(idb).profiles()).toEqual(p); // the next start does not migrate again
});

test('indexeddb: two starts at once make one profile', async () => {
  const st = idbStore(await oldIdb(old()));
  const [a, b] = await Promise.all([st.profiles(), st.profiles()]);
  expect(a).toEqual(b);
  await checkMigrated(st);
});

function fakeStorage(init: Record<string, string>, full = false) {
  const m = new Map(Object.entries(init));
  const ls = {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => { if (full) throw new Error('QuotaExceededError'); m.set(k, v); },
    removeItem: (k: string) => { m.delete(k); }
  } as Storage;
  return { ls, m };
}

test('localStorage: the old key becomes the first profile', async () => {
  const { ls, m } = fakeStorage({ 'chess-coach-state': JSON.stringify(old()) });
  await checkMigrated(localStore(ls));
  expect(m.has('chess-coach-state')).toBe(false);
});

test('a migration that cannot write keeps the old progress', async () => {
  const saved = JSON.stringify(old());
  const { ls, m } = fakeStorage({ 'chess-coach-state': saved }, true);
  await expect(localStore(ls).profiles()).rejects.toThrow();
  expect(m.get('chess-coach-state')).toBe(saved);
});

test('unreadable storage is an error, not an empty phone', async () => {
  const ls = { getItem: () => { throw new Error('blocked'); } } as unknown as Storage;
  await expect(localStore(ls).profiles()).rejects.toThrow();
  await expect(localStore(ls).load('a')).rejects.toThrow();
});

const make = () => newProfile('नया');

test('indexeddb: two tabs upgrading together keep one profile and the old progress', async () => {
  const idb = await oldIdb(old());
  const a = idbStore(idb), b = idbStore(idb);
  const [x, y] = await Promise.all([a.ensureProfile(make), b.ensureProfile(make)]);
  expect(x).toEqual(y);
  expect(await a.profiles()).toEqual(x);
  await checkMigrated(b);
  expect((await idbKeys(idb)).sort()).toEqual(['profiles', `state:${x.current}`]);
});

test('indexeddb: two tabs on an empty phone make one first profile', async () => {
  const idb = new IDBFactory();
  const [x, y] = await Promise.all([idbStore(idb).ensureProfile(make), idbStore(idb).ensureProfile(make)]);
  expect(x).toEqual(y);
  expect(x.list).toHaveLength(1);
});

test('without Web Locks, one store still creates only one first profile', async () => {
  vi.stubGlobal('navigator', {});
  const st = memoryStore();
  const [x, y] = await Promise.all([st.ensureProfile(make), st.ensureProfile(make)]);
  expect(x).toEqual(y);
  expect(await st.profiles()).toEqual(x);
});

test('another tab finishing the upgrade between our two reads is not an empty phone', async () => {
  vi.stubGlobal('navigator', {});
  const { ls, m } = fakeStorage({ 'chess-coach-state': JSON.stringify(old()) });
  const theirs = { current: 'a', list: [{ id: 'a', name: 'खिलाड़ी 1', avatar: { piece: 'n', colour: 'gold' } }] };
  const get = ls.getItem;
  ls.getItem = k => {
    if (k === 'chess-coach-state') { m.set('chess-coach-profiles', JSON.stringify(theirs)); m.delete(k); }
    return get(k);
  };
  expect(await localStore(ls).ensureProfile(make)).toEqual(theirs);
});

test('stopping before the profile list is written keeps the old key, and the next start migrates', async () => {
  const saved = JSON.stringify(old());
  const { ls, m } = fakeStorage({ 'chess-coach-state': saved });
  const set = ls.setItem;
  ls.setItem = (k, v) => { if (k === 'chess-coach-profiles') throw new Error('stopped'); set(k, v); };
  await expect(localStore(ls).ensureProfile(make)).rejects.toThrow('stopped');
  expect(m.get('chess-coach-state')).toBe(saved);
  ls.setItem = set;
  await checkMigrated(localStore(ls));
});

test('an old key that cannot be deleted does not migrate twice', async () => {
  const { ls, m } = fakeStorage({ 'chess-coach-state': JSON.stringify(old()) });
  ls.removeItem = () => { throw new Error('stopped'); };
  const p = await checkMigrated(localStore(ls));
  expect(await localStore(ls).ensureProfile(make)).toEqual(p);
  expect([...m.keys()].filter(k => k.startsWith('chess-coach-state:'))).toHaveLength(1);
  expect(m.has('chess-coach-state')).toBe(true);
});

test('ids work where crypto.randomUUID is missing (http over the LAN)', async () => {
  vi.stubGlobal('crypto', {});
  const a = make(), b = make();
  expect(a.id).toBeTruthy();
  expect(a.id).not.toBe(b.id);
  await checkMigrated(idbStore(await oldIdb(old())));
});
