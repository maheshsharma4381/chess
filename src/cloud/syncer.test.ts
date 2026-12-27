import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeSyncer } from './syncer.ts';
import type { Cloud } from './Cloud.ts';
import { fresh } from '../core/srs.ts';
import type { Profile } from '../data/store.ts';

const av = { piece: 'n', colour: 'gold' } as const;

function stub(account: string | null) {
  const pushed: string[] = [], sums: string[] = [];
  const cloud = {
    account: () => account ? { id: account, email: 'a@test.local' } : null,
    pushProfile: async (p: { id: string }) => { pushed.push(p.id); },
    pushSummary: async (id: string) => { sums.push(id); },
  } as unknown as Cloud;
  return { cloud, pushed, sums };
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
});
