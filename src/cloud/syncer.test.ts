import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeSyncer } from './syncer.ts';
import type { Cloud } from './Cloud.ts';
import { fresh } from '../core/srs.ts';
import type { Profile } from '../data/store.ts';

const av = { piece: 'n', colour: 'gold' } as const;

function stub(account: string | null) {
  const pushed: string[] = [], sums: string[] = [], bases: (number | null)[] = [], ok = { value: true };
  const cloud = {
    account: () => account ? { id: account, email: 'a@test.local' } : null,
    pushProfile: async (p: { id: string }, base: number | null) => { pushed.push(p.id); bases.push(base); return ok.value; },
    pushSummary: async (id: string) => { sums.push(id); },
  } as unknown as Cloud;
  return { cloud, pushed, sums, bases, ok };
}

describe('the syncer', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('three saves within 3 s push once, with the summary', async () => {
    const { cloud, pushed, sums } = stub('A');
    const p: Profile = { id: 'p1', name: 'x', avatar: av, owner: 'A' };
    const sy = makeSyncer(cloud, () => ({ profile: p, state: fresh() }));
    sy.touch(); await vi.advanceTimersByTimeAsync(1000);
    sy.touch(); await vi.advanceTimersByTimeAsync(1000);
    sy.touch(); await vi.advanceTimersByTimeAsync(3100);
    expect(pushed).toEqual(['p1']);
    expect(sums).toEqual(['p1']);
  });
  it('stop before the timer pushes nothing', async () => {
    const { cloud, pushed } = stub('A');
    const sy = makeSyncer(cloud, () => ({ profile: { id: 'p1', name: 'x', avatar: av, owner: 'A' }, state: fresh() }));
    sy.touch(); sy.stop();
    await vi.advanceTimersByTimeAsync(5000);
    expect(pushed).toEqual([]);
  });
  it("a profile owned by another account, or by none, is never pushed", async () => {
    const { cloud, pushed } = stub('B');
    const mine = makeSyncer(cloud, () => ({ profile: { id: 'p1', name: 'x', avatar: av, owner: 'A' }, state: fresh() }));
    await mine.now();
    const none = makeSyncer(cloud, () => ({ profile: { id: 'p2', name: 'x', avatar: av }, state: fresh() }));
    await none.now();
    expect(pushed).toEqual([]);
  });
  it('a failed push says "later"', async () => {
    const { cloud } = stub('A');
    (cloud as { pushProfile: unknown }).pushProfile = async () => { throw new Error('offline'); };
    const seen: boolean[] = [];
    const sy = makeSyncer(cloud, () => ({ profile: { id: 'p1', name: 'x', avatar: av, owner: 'A' }, state: fresh() }), 3000, ok => seen.push(ok));
    await sy.now();
    expect(seen).toEqual([false]);
  });
  it('nothing new since the last sync: nothing is sent', async () => {
    const { cloud, pushed } = stub('A');
    const sy = makeSyncer(cloud, () => ({ profile: { id: 'p1', name: 'x', avatar: av, owner: 'A' }, state: { ...fresh(), updated: 20, synced: 20 } }));
    await sy.now();
    expect(pushed).toEqual([]);
  });
  it('sends the online time it last saw as the base, and reports the new one when it lands', async () => {
    const { cloud, bases } = stub('A');
    const synced: [string, number][] = [];
    const sy = makeSyncer(cloud, () => ({ profile: { id: 'p1', name: 'x', avatar: av, owner: 'A' }, state: { ...fresh(), updated: 30, synced: 20 } }),
      3000, undefined, { synced: (id, at) => synced.push([id, at]), stale: () => {} });
    await sy.now();
    expect(bases).toEqual([20]);
    expect(synced).toEqual([['p1', 30]]);
  });
  it('a refused save (another device wrote first) sends no summary and asks for the online copy', async () => {
    const { cloud, sums, ok } = stub('A');
    ok.value = false;
    let stale = 0;
    const sy = makeSyncer(cloud, () => ({ profile: { id: 'p1', name: 'x', avatar: av, owner: 'A' }, state: { ...fresh(), updated: 30, synced: 20 } }),
      3000, undefined, { synced: () => {}, stale: () => { stale++; } });
    await sy.now();
    expect(sums).toEqual([]);
    expect(stale).toBe(1);
  });
  it('stop while a save is on its way: the summary is not written after it', async () => {
    const { cloud, sums } = stub('A');
    let release!: () => void;
    (cloud as { pushProfile: unknown }).pushProfile = () => new Promise<boolean>(r => { release = () => r(true); });
    const sy = makeSyncer(cloud, () => ({ profile: { id: 'p1', name: 'x', avatar: av, owner: 'A' }, state: { ...fresh(), updated: 30 } }));
    const going = sy.now();
    await Promise.resolve();
    sy.stop(); release(); await going;
    expect(sums).toEqual([]);
  });
});
