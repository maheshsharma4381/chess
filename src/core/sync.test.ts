import { describe, expect, it } from 'vitest';
import { fresh } from './srs.ts';
import { decide, forget, hasProgress, mayUpload, newer, planLogin, type OnlineProfile } from './sync.ts';
import type { Profile } from '../data/store.ts';
import type { AppState } from './types.ts';

const av = { piece: 'n', colour: 'gold' } as const;
const prof = (id: string, owner?: string): Profile => ({ id, name: id, avatar: av, ...(owner ? { owner } : {}) });
const on = (id: string): OnlineProfile => ({ id, owner: 'A', nickname: id, avatar: av, state: fresh(), updatedAt: 1 });
const withXp = (xp: number): AppState => ({ ...fresh(), xp });

describe('which profiles go online', () => {
  it('progress: stars, a finished game or xp', () => {
    expect(hasProgress(fresh())).toBe(false);
    expect(hasProgress(withXp(30))).toBe(true);
    expect(hasProgress({ ...fresh(), done: { rook: 2 } })).toBe(true);
  });
  it('an empty starter profile on a new phone makes way for the online ones', () => {
    const plan = planLogin([{ p: prof('cur'), s: fresh() }], 'cur', [on('a'), on('b')], 'A');
    expect(plan).toEqual({ link: null, remove: ['cur'], download: ['a', 'b'], mustPick: false });
  });
  it('a starter profile with progress is kept and linked, never merged', () => {
    const plan = planLogin([{ p: prof('cur'), s: withXp(30) }], 'cur', [on('a'), on('b')], 'A');
    expect(plan.link).toBe('cur');
    expect(plan.remove).toEqual([]);
    expect(plan.download).toEqual(['a', 'b']);
  });
  it('with nothing online the current profile is linked', () => {
    expect(planLogin([{ p: prof('cur'), s: fresh() }], 'cur', [], 'A').link).toBe('cur');
  });
  it('a profile already on the phone is not downloaded again', () => {
    expect(planLogin([{ p: prof('a', 'A'), s: fresh() }], 'a', [on('a'), on('b')], 'A')).toEqual({ link: null, remove: [], download: ['b'], mustPick: false });
  });
  it('more than four on the phone: the adult must pick', () => {
    const local = ['x', 'y', 'cur'].map(id => ({ p: prof(id), s: withXp(5) }));
    expect(planLogin(local, 'cur', [on('a'), on('b'), on('c')], 'A').mustPick).toBe(true);
  });
  it("another account's profile is left alone", () => {
    expect(planLogin([{ p: prof('cur', 'B'), s: withXp(5) }], 'cur', [on('a')], 'A')).toEqual({ link: null, remove: [], download: ['a'], mustPick: false });
  });
  it('only the owner account uploads', () => {
    expect(mayUpload(prof('p', 'A'), 'B')).toBe(false);
    expect(mayUpload(prof('p'), 'B')).toBe(false);
    expect(mayUpload(prof('p', 'B'), 'B')).toBe(true);
  });
  it('newer side wins', () => {
    expect(newer(5, 9)).toBe('online');
    expect(newer(9, 5)).toBe('local');
    expect(newer(5, 5)).toBe('same');
  });
});

describe('decide: which copy wins when this device meets the online copy', () => {
  it('no online copy yet: push', () => { expect(decide(5, undefined, null)).toBe('push'); });
  it('nobody else wrote since the last sync: push a change, else nothing', () => {
    expect(decide(30, 20, 20)).toBe('push');
    expect(decide(20, 20, 20)).toBe('none');
    expect(decide(undefined, 20, 20)).toBe('none');
  });
  it('another device wrote and this one only did housekeeping: take the online copy, however late this one saved', () => {
    // The stale website: last real change a week ago (10), last sync then (10); the phone pushed this morning (50).
    expect(decide(10, 10, 50)).toBe('pull');
  });
  it('both changed since the last sync: the newer change wins', () => {
    expect(decide(60, 10, 50)).toBe('push');
    expect(decide(40, 10, 50)).toBe('pull');
  });
  it('never synced here and an online copy exists: the newer change wins', () => {
    expect(decide(40, undefined, 50)).toBe('pull');
    expect(decide(60, undefined, 50)).toBe('push');
    expect(decide(undefined, undefined, 50)).toBe('pull');
  });
});

describe('forget: deleting one account unlinks only its own profiles', () => {
  it("another account's mark stays, so that profile can never be uploaded to whoever logs in next", () => {
    const out = forget([prof('a1', 'A'), prof('b1', 'B'), prof('n1')], 'B');
    expect(out.map(p => [p.id, p.owner])).toEqual([['a1', 'A'], ['b1', undefined], ['n1', undefined]]);
    expect('owner' in out[1]!).toBe(false);
  });
});
