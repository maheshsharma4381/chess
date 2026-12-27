// The Supabase Cloud with a stub client: which table, RPC and Realtime calls each method makes (no network).
import { expect, test, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { APP_LOGIN, finishAppLogin, makeSupabaseCloud } from './supabase.ts';
import type { LiveState } from './Cloud.ts';

const ME = { id: 'u1', email: 'a@b.co' };

/** A query builder that records its calls and resolves to `result`. */
function query(result: { data: unknown; error: unknown }) {
  const calls: [string, unknown[]][] = [];
  const q: Record<string, unknown> = {};
  for (const m of ['select', 'insert', 'upsert', 'update', 'delete', 'eq', 'in', 'is', 'or', 'gte', 'order', 'single', 'maybeSingle']) {
    q[m] = (...a: unknown[]) => { calls.push([m, a]); return q; };
  }
  q.then = (ok: (v: unknown) => unknown, bad: (e: unknown) => unknown) => Promise.resolve(result).then(ok, bad);
  return { q, calls };
}

function stub() {
  const ch = {
    on: vi.fn(() => ch),
    subscribe: vi.fn((cb?: (s: string) => void) => { cb?.('SUBSCRIBED'); return ch; }),
    track: vi.fn(async () => 'ok'),
    untrack: vi.fn(async () => 'ok'),
    presenceState: vi.fn(() => ({})),
  };
  const tables: Record<string, ReturnType<typeof query>> = {};
  const client = {
    auth: {
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe() {} } } })),
      signOut: vi.fn(async () => ({ error: null })),
    },
    rpc: vi.fn(async () => ({ data: [{ id: 'c1', name: 'Tigers', coach_name: 'Ravi', code: 'ABCDE' }], error: null })),
    from: vi.fn((t: string) => (tables[t] ??= query({ data: [], error: null })).q),
    channel: vi.fn(() => ch),
    removeChannel: vi.fn(async () => 'ok'),
  };
  return { client, ch, tables, cloud: makeSupabaseCloud(client as unknown as SupabaseClient, ME) };
}

const live: LiveState = { profileId: 'p1', activity: 'game:3', fen: '8/8/8/8/8/8/8/8 w - - 0 1', last: ['e2', 'e4'], slips: 0, side: 'w', friend: false };

test('join calls the join_class RPC with the code and the profile id', async () => {
  const { client, cloud } = stub();
  const k = await cloud.join(' abcde ', 'p1');
  expect(client.rpc).toHaveBeenCalledWith('join_class', { p_code: 'ABCDE', p_profile: 'p1' });
  expect(k).toEqual({ id: 'c1', name: 'Tigers', coachName: 'Ravi', code: 'ABCDE' });
});

test('publishLive(null) untracks presence and leaves the channel', async () => {
  const { client, ch, cloud } = stub();
  cloud.publishLive(live);
  expect(client.channel).toHaveBeenCalledWith('live:p1', { config: { private: true, presence: { key: 'p1' } } });
  await vi.waitFor(() => expect(ch.track).toHaveBeenCalledWith(live));
  cloud.publishLive(null);
  await vi.waitFor(() => expect(ch.untrack).toHaveBeenCalled());
  await vi.waitFor(() => expect(client.removeChannel).toHaveBeenCalledWith(ch));
});

test('publishLive sends nothing new when the state did not change', async () => {
  const { ch, cloud } = stub();
  cloud.publishLive(live);
  cloud.publishLive({ ...live });
  await vi.waitFor(() => expect(ch.track).toHaveBeenCalledTimes(1));
});

test('pushProfile upserts the row with the time as an ISO date', async () => {
  const { tables, cloud } = stub();
  await cloud.pushProfile({ id: 'p1', owner: 'u1', nickname: 'Asha', avatar: { piece: 'n', colour: 'gold' }, state: {} as never, updatedAt: 0 });
  expect(tables.profiles!.calls[0]).toEqual(['upsert', [{ id: 'p1', owner: 'u1', nickname: 'Asha', avatar: { piece: 'n', colour: 'gold' }, state: {}, updated_at: '1970-01-01T00:00:00.000Z' }]]);
});

test('pushProfile refuses a profile owned by another account, before any call', async () => {
  const { client, cloud } = stub();
  await expect(cloud.pushProfile({ id: 'p1', owner: 'u2', nickname: 'Asha', avatar: { piece: 'n', colour: 'gold' }, state: {} as never, updatedAt: 0 })).rejects.toThrow('denied');
  expect(client.from).not.toHaveBeenCalled();
});

test('a server error becomes an Error with its message, so "limit" reaches the screen', async () => {
  const { client, cloud } = stub();
  client.from.mockImplementation(() => query({ data: null, error: { message: 'limit' } }).q);
  await expect(cloud.makeClass('Tigers', 'Ravi')).rejects.toThrow('limit');
});

test('on Android, Google login opens the system browser and comes back through the app link', async () => {
  const { client } = stub();
  const signInWithOAuth = vi.fn(async () => ({ data: { provider: 'google', url: 'https://x.supabase.co/auth/v1/authorize?p=1' }, error: null }));
  Object.assign(client.auth, { signInWithOAuth });
  const openUrl = vi.fn();
  const cloud = makeSupabaseCloud(client as unknown as SupabaseClient, null, { openUrl });
  await cloud.signInGoogle('https://example.org/#login');
  expect(signInWithOAuth).toHaveBeenCalledWith({ provider: 'google', options: { redirectTo: APP_LOGIN, skipBrowserRedirect: true } });
  expect(openUrl).toHaveBeenCalledWith('https://x.supabase.co/auth/v1/authorize?p=1');
});

test('the app link with a code finishes the login; any other link is left alone', async () => {
  const { client } = stub();
  const exchangeCodeForSession = vi.fn(async () => ({ data: {}, error: null }));
  Object.assign(client.auth, { exchangeCodeForSession });
  expect(await finishAppLogin(client as unknown as SupabaseClient, 'app.chesscoach.coach://login?code=abc123')).toBe(true);
  expect(exchangeCodeForSession).toHaveBeenCalledWith('abc123');
  expect(await finishAppLogin(client as unknown as SupabaseClient, 'https://evil.example/login?code=x')).toBe(false);
  expect(await finishAppLogin(client as unknown as SupabaseClient, 'app.chesscoach.coach://login?error=access_denied')).toBe(false);
  expect(exchangeCodeForSession).toHaveBeenCalledTimes(1);
});
