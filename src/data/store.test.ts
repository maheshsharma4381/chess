import { test, expect } from 'vitest';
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
