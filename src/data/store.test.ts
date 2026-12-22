import { test, expect } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { idbStore, memoryStore } from './store.ts';
import { fresh, finishLesson } from '../core/srs.ts';

for (const [name, make] of [['indexeddb', () => idbStore(new IDBFactory())], ['memory', () => memoryStore()]] as const) {
  test(`${name}: saves, loads and clears progress`, async () => {
    const st = make();
    expect((await st.load()).ready).toBe(false);
    const s = fresh(); s.ready = true; s.lang = 'en'; finishLesson(s, 'rook', 0, 10);
    await st.save(s);
    const back = await st.load();
    expect(back.lang).toBe('en');
    expect(back.done.rook).toBe(3);
    expect(back.log[10]!.lessons).toBe(1);
    await st.clear();
    expect((await st.load()).ready).toBe(false);
  });
}
