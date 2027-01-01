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
      signUp: vi.fn(async () => ({ data: { user: null, session: null }, error: null as unknown })),
      signInWithPassword: vi.fn(async () => ({ data: { user: null, session: null }, error: null as unknown })),
      resetPasswordForEmail: vi.fn(async () => ({ data: {}, error: null as unknown })),
      verifyOtp: vi.fn(async () => ({ data: { user: ME as unknown, session: {} as unknown }, error: null as unknown })),
      updateUser: vi.fn(async () => ({ data: { user: null }, error: null as unknown })),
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

test('pushProfile saves through save_profile with the base it last saw, and says whether it landed', async () => {
  const { client, cloud } = stub();
  client.rpc.mockImplementationOnce(async () => ({ data: false, error: null }) as never);
  const p = { id: 'p1', owner: 'u1', nickname: 'Asha', avatar: { piece: 'n', colour: 'gold' } as const, state: {} as never, updatedAt: 0 };
  expect(await cloud.pushProfile(p, 1000)).toBe(false);
  expect(client.rpc).toHaveBeenCalledWith('save_profile', { p_id: 'p1', p_nickname: 'Asha', p_avatar: { piece: 'n', colour: 'gold' }, p_state: {},
    p_updated_at: '1970-01-01T00:00:00.000Z', p_base: '1970-01-01T00:00:01.000Z' });
  client.rpc.mockImplementationOnce(async () => ({ data: true, error: null }) as never);
  expect(await cloud.pushProfile(p, null)).toBe(true);
  expect(client.rpc).toHaveBeenLastCalledWith('save_profile', expect.objectContaining({ p_base: null }));
});

test('pushProfile refuses a profile owned by another account, before any call', async () => {
  const { client, cloud } = stub();
  await expect(cloud.pushProfile({ id: 'p1', owner: 'u2', nickname: 'Asha', avatar: { piece: 'n', colour: 'gold' }, state: {} as never, updatedAt: 0 }, null)).rejects.toThrow('denied');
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

test('logout forgets the session on this phone first, so it works offline too', async () => {
  const { client, cloud } = stub();
  client.auth.signOut.mockImplementation(async () => ({ error: { message: 'offline' } }) as never);
  await cloud.signOut();
  expect(client.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  expect(cloud.account()).toBeNull();
});

test('a live channel still leaving is not reused: the next watch waits until it has closed', async () => {
  const { client, cloud } = stub();
  let done!: () => void;
  client.removeChannel.mockImplementation(() => new Promise(r => { done = () => r('ok'); }) as never);
  client.rpc.mockImplementation(async () => ({ data: [{ profile_id: 'p1', nickname: 'A', avatar: {}, summary: null }], error: null }) as never);
  const stop = cloud.watchClass('c1', () => {});
  await vi.waitFor(() => expect(client.channel).toHaveBeenCalledTimes(1));
  stop();
  cloud.watchStudent('p1', () => {});
  await new Promise(r => setTimeout(r, 20));
  expect(client.channel).toHaveBeenCalledTimes(1);
  done();
  await vi.waitFor(() => expect(client.channel).toHaveBeenCalledTimes(2));
});

test("the student's channel, left and opened again at once, waits for the old one to close and then tracks", async () => {
  const { client, ch, cloud } = stub();
  let done!: () => void;
  client.removeChannel.mockImplementation(() => new Promise(r => { done = () => r('ok'); }) as never);
  cloud.publishLive(live);
  await vi.waitFor(() => expect(ch.track).toHaveBeenCalledTimes(1));
  cloud.publishLive(null);
  await vi.waitFor(() => expect(client.removeChannel).toHaveBeenCalled());
  cloud.publishLive({ ...live, slips: 1 });
  await new Promise(r => setTimeout(r, 20));
  expect(client.channel).toHaveBeenCalledTimes(1);
  done();
  await vi.waitFor(() => expect(ch.track).toHaveBeenLastCalledWith({ ...live, slips: 1 }));
  expect(client.channel).toHaveBeenCalledTimes(2);
});

test('giveHomework makes every row in one insert, so a failure leaves none', async () => {
  const { tables, cloud } = stub();
  await cloud.giveHomework({ classId: 'c1', profileIds: ['p1', 'p2'], kind: 'puzzles', target: 'fork', count: 5, due: 20001 });
  const inserts = tables.homework!.calls.filter(([m]) => m === 'insert');
  expect(inserts).toHaveLength(1);
  expect(inserts[0]![1][0]).toEqual([
    { class_id: 'c1', profile_id: 'p1', kind: 'puzzles', target: 'fork', count: 5, due_day: 20001 },
    { class_id: 'c1', profile_id: 'p2', kind: 'puzzles', target: 'fork', count: 5, due_day: 20001 },
  ]);
});

test('the coach\'s class watch reads the members again every minute: a new member is watched, one who left is not', async () => {
  vi.useFakeTimers();
  try {
    const { client, cloud } = stub();
    const rows = (...ids: string[]) => ({ data: ids.map(profile_id => ({ profile_id, nickname: 'x', avatar: {}, summary: null })), error: null });
    client.rpc.mockResolvedValueOnce(rows('p1') as never).mockResolvedValueOnce(rows('p1', 'p2') as never).mockResolvedValueOnce(rows('p2') as never);
    const stop = cloud.watchClass('c1', () => {});
    await vi.advanceTimersByTimeAsync(0);
    const topics = () => client.channel.mock.calls.map(c => (c as unknown[])[0]);
    expect(topics()).toEqual(['live:p1']);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(topics()).toEqual(['live:p1', 'live:p2']);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(client.removeChannel).toHaveBeenCalledTimes(1);
    stop();
    await vi.advanceTimersByTimeAsync(0);
    expect(client.removeChannel).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(client.rpc).toHaveBeenCalledTimes(3);
  } finally { vi.useRealTimers(); }
});

test('acceptTerms records a version only once: a retried login finds the row and adds none', async () => {
  const { client, tables, cloud } = stub();
  // What the select for an earlier row answers.
  const seen: { data: unknown; error: null }[] = [{ data: [{ version: 1 }], error: null }];
  client.from.mockImplementation(((t: string) => {
    const calls: [string, unknown[]][] = [];
    const b: Record<string, unknown> = {};
    for (const m of ['select', 'insert', 'eq', 'limit']) b[m] = (...a: unknown[]) => { calls.push([m, a]); return b; };
    b.then = (ok: (v: unknown) => unknown) => Promise.resolve(seen[0]).then(ok);
    (tables[t] = { q: b, calls });
    return b;
  }) as never);
  await cloud.acceptTerms(1);
  expect(tables.consents!.calls.some(([m]) => m === 'insert')).toBe(false);
  seen[0] = { data: [], error: null };
  await cloud.acceptTerms(1);
  expect(tables.consents!.calls.some(([m]) => m === 'insert')).toBe(true);
});

test('a new password account is logged in at once, or null while the server wants the email confirmed first', async () => {
  const { client, cloud } = stub();
  client.auth.signUp
    .mockResolvedValueOnce({ data: { user: { id: 'u2', email: 'n@b.co' }, session: {} }, error: null } as never)
    .mockResolvedValueOnce({ data: { user: { id: 'u3', email: 'm@b.co' }, session: null }, error: null } as never);
  expect(await cloud.signUp(' n@b.co ', 'goodpass1')).toEqual({ id: 'u2', email: 'n@b.co' });
  expect(client.auth.signUp).toHaveBeenCalledWith({ email: 'n@b.co', password: 'goodpass1' });
  expect(cloud.account()).toEqual({ id: 'u2', email: 'n@b.co' });
  expect(await cloud.signUp('m@b.co', 'goodpass1')).toBeNull();
});

test("the server's password errors come back as taken, weak and bad login; a right password logs in", async () => {
  const { client, cloud } = stub();
  client.auth.signUp
    .mockResolvedValueOnce({ data: { user: null, session: null }, error: { message: 'User already registered', code: 'user_already_exists' } })
    .mockResolvedValueOnce({ data: { user: null, session: null }, error: { message: 'Password is too weak', code: 'weak_password' } });
  await expect(cloud.signUp('a@b.co', 'goodpass1')).rejects.toThrow('taken');
  await expect(cloud.signUp('a@b.co', 'x')).rejects.toThrow('weak');
  client.auth.signInWithPassword
    .mockResolvedValueOnce({ data: { user: null, session: null }, error: { message: 'Invalid login credentials', code: 'invalid_credentials' } })
    .mockResolvedValueOnce({ data: { user: { id: 'u1', email: 'a@b.co' }, session: {} }, error: null } as never);
  await expect(cloud.signIn('a@b.co', 'wrongpass1')).rejects.toThrow('bad login');
  expect(await cloud.signIn(' a@b.co ', 'goodpass1')).toEqual({ id: 'u1', email: 'a@b.co' });
  expect(client.auth.signInWithPassword).toHaveBeenLastCalledWith({ email: 'a@b.co', password: 'goodpass1' });
});

test('a password change logs in again with the current one first, then sets the new one', async () => {
  const { client, cloud } = stub();
  client.auth.signInWithPassword
    .mockResolvedValueOnce({ data: { user: null, session: null }, error: { message: 'Invalid login credentials', code: 'invalid_credentials' } })
    .mockResolvedValue({ data: { user: ME, session: {} }, error: null } as never);
  await expect(cloud.changePassword('wrongpass1', 'newpass12')).rejects.toThrow('bad login');
  expect(client.auth.updateUser).not.toHaveBeenCalled();
  await cloud.changePassword('goodpass1', 'newpass12');
  expect(client.auth.signInWithPassword).toHaveBeenLastCalledWith({ email: 'a@b.co', password: 'goodpass1' });
  expect(client.auth.updateUser).toHaveBeenCalledWith({ password: 'newpass12' });
  client.auth.updateUser
    .mockResolvedValueOnce({ data: { user: null }, error: { message: 'same', code: 'same_password' } })
    .mockResolvedValueOnce({ data: { user: null }, error: { message: 'weak', code: 'weak_password' } });
  await expect(cloud.changePassword('goodpass1', 'goodpass1')).rejects.toThrow('same');
  await expect(cloud.changePassword('goodpass1', 'x')).rejects.toThrow('weak');
});

test('logging out the other phones asks the server for scope others, and an error leaves this login as it is', async () => {
  const { client, cloud } = stub();
  await cloud.signOutOthers();
  expect(client.auth.signOut).toHaveBeenCalledWith({ scope: 'others' });
  client.auth.signOut.mockResolvedValueOnce({ error: { message: 'Failed to fetch' } } as never);
  await expect(cloud.signOutOthers()).rejects.toThrow();
  expect(cloud.account()).toEqual(ME);
});

test('a forgotten password: the code is checked before the password is set, and a half-done reset logs nobody in', async () => {
  const { client, cloud } = stub();
  await cloud.sendReset(' a@b.co ', 'en');
  expect(client.auth.resetPasswordForEmail).toHaveBeenCalledWith('a@b.co', { redirectTo: 'https://maheshsharma4381.github.io/chess/?lang=en' });
  client.auth.resetPasswordForEmail.mockResolvedValueOnce({ data: {}, error: { message: 'x', code: 'over_email_send_rate_limit' } });
  await expect(cloud.sendReset('a@b.co', 'hi')).rejects.toThrow('wait');

  client.auth.verifyOtp.mockResolvedValueOnce({ data: { user: null, session: null }, error: { message: 'x', code: 'otp_expired' } });
  await expect(cloud.resetPassword('a@b.co', '000000', 'newpass12')).rejects.toThrow('bad code');
  expect(client.auth.updateUser).not.toHaveBeenCalled();

  expect(await cloud.resetPassword('a@b.co', '123456', 'newpass12')).toEqual(ME);
  expect(client.auth.verifyOtp).toHaveBeenLastCalledWith({ email: 'a@b.co', token: '123456', type: 'recovery' });
  expect(client.auth.updateUser).toHaveBeenCalledWith({ password: 'newpass12' });

  client.auth.updateUser.mockResolvedValueOnce({ data: { user: null }, error: { message: 'x', code: 'same_password' } });
  expect(await cloud.resetPassword('a@b.co', '123456', 'newpass12')).toEqual(ME);
  expect(client.auth.signOut).not.toHaveBeenCalled();

  client.auth.updateUser.mockResolvedValueOnce({ data: { user: null }, error: { message: 'x', code: 'weak_password' } });
  await expect(cloud.resetPassword('a@b.co', '123456', 'password')).rejects.toThrow('code used');
  expect(client.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
});

test('a friend game goes through its four calls only, and listens on a private line without sending on it', async () => {
  const { client, ch, cloud } = stub(), face = { name: 'hi1', avatar: { piece: 'n', colour: 'gold' } } as const;
  await cloud.friendMake({ invite: 'I', key: 'K', mins: 10, side: 'b', face });
  expect(client.rpc).toHaveBeenLastCalledWith('friend_make', { p_invite: 'I', p_key: 'K', p_mins: 10, p_side: 'b', p_name: 'hi1', p_avatar: face.avatar });
  await cloud.friendLook('I'); expect(client.rpc).toHaveBeenLastCalledWith('friend_look', { p_invite: 'I' });
  await cloud.friendJoin('I', 'K', face); expect(client.rpc).toHaveBeenLastCalledWith('friend_join', { p_invite: 'I', p_key: 'K', p_name: 'hi1', p_avatar: face.avatar });
  await cloud.friendAct('g1', 'K', { do: 'here' }); expect(client.rpc).toHaveBeenLastCalledWith('friend_act', { p_id: 'g1', p_key: 'K', p_act: { do: 'here' } });
  const up = vi.fn(), off = cloud.friendWatch('g1', () => {}, up);
  expect(client.channel).toHaveBeenLastCalledWith('friend:g1', { config: { private: true } });
  expect(up).toHaveBeenCalledWith(true); expect(ch.track).not.toHaveBeenCalled();
  off(); await Promise.resolve(); await Promise.resolve(); expect(client.removeChannel).toHaveBeenCalled();
  expect(client.from).not.toHaveBeenCalled();
});
