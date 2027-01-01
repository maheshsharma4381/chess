// The real server (spec 2026-12-27 login and coach, sections 8 and 9). The only file that imports supabase-js; load.ts
// imports it lazily, so the first web load does not carry it. Row-level security in supabase/migrations decides who may
// read or write what: this file only maps each Cloud method to a table, RPC, Auth or Realtime call.
import { createClient, type RealtimeChannel, type SupabaseClient, type User } from '@supabase/supabase-js';
import type { Account, ClassInfo, Cloud, LiveState, Member } from './Cloud.ts';
import type { CoachHw, HwKind } from '../core/homework.ts';
import type { Summary } from '../core/summary.ts';
import type { Avatar } from '../data/store.ts';
import type { AppState } from '../core/types.ts';
import { today } from '../core/srs.ts';
import { PUBLIC_URL } from '../core/card.ts';
import { Capacitor } from '@capacitor/core';
import type { Face, FriendView, Minutes } from '../core/friendGame.ts';

interface ClassRow { id: string; name: string; coach_name: string; code: string }
interface HwRow { id: string; class_id: string; profile_id: string | null; kind: HwKind; target: string; count: number; due_day: number; created_at: string }
interface MemberRow { profile_id: string; nickname: string; avatar: Avatar; summary: Summary | null }

const info = (k: ClassRow): ClassInfo => ({ id: k.id, name: k.name, coachName: k.coach_name, code: k.code });
const hw = (h: HwRow): CoachHw => ({ id: h.id, classId: h.class_id, profileId: h.profile_id, kind: h.kind, target: h.target, count: h.count, due: h.due_day, given: Date.parse(h.created_at) });
const hwTotal = (h: CoachHw) => h.kind === 'puzzles' ? h.count : 1;
const toAccount = (u: User | null | undefined): Account | null => u ? { id: u.id, email: u.email ?? '' } : null;
const code = (c: string) => c.trim().toUpperCase();
const denied = () => new Error('denied');

/** The answer of a supabase-js call, or its error as an Error with the server's message ('limit', 'no class'…). */
async function ok(p: PromiseLike<{ data?: unknown; error: { message: string } | null }>): Promise<unknown> {
  const { data, error } = await p;
  if (error) throw new Error(error.message);
  return data;
}
/** The server's sign-up and password errors, by code, as the Cloud contract names them. */
const AUTH_ERRORS: Record<string, string> = { user_already_exists: 'taken', email_exists: 'taken', weak_password: 'weak', invalid_credentials: 'bad login', same_password: 'same', otp_expired: 'bad code', over_email_send_rate_limit: 'wait' };
async function auth(p: PromiseLike<{ data: { user: User | null; session?: unknown }; error: { message: string; code?: string } | null }>) {
  const { data, error } = await p;
  if (error) throw new Error(AUTH_ERRORS[error.code ?? ''] ?? error.message);
  return data;
}
/** Everything but Realtime's own key, so the coach gets the LiveState the student sent. */
function stateOf(metas: Record<string, unknown>[] | undefined): LiveState | null {
  const m = metas?.[metas.length - 1];
  if (!m) return null;
  const { presence_ref: _ref, ...s } = m;
  return s as unknown as LiveState;
}
const topic = (profileId: string) => `live:${profileId}`;

/** Where Google sends the Android app back to (the intent filter in AndroidManifest.xml catches it). */
export const APP_LOGIN = 'app.chesscoach.coach://login';
/** On Android: how to open a page in the phone's browser, since Google refuses logins inside an app's web view. */
export interface Native { openUrl(url: string): void }

/** The app link Google's round trip ends on: trade its code for a session. False for any other link. */
export async function finishAppLogin(sb: SupabaseClient, url: string): Promise<boolean> {
  if (!url.startsWith(APP_LOGIN)) return false;
  const code = new URL(url.replace(APP_LOGIN, 'https://app.invalid/login')).searchParams.get('code');
  if (!code) return false;
  await ok(sb.auth.exchangeCodeForSession(code));
  return true;
}

export function makeSupabaseCloud(sb: SupabaseClient, initial: Account | null, native?: Native): Cloud {
  let me = initial;
  const listeners = new Set<(a: Account | null) => void>();
  sb.auth.onAuthStateChange((_e, session) => {
    const a = toAccount(session?.user);
    if (a?.id === me?.id) return;
    me = a;
    for (const f of listeners) f(a);
  });
  const user = (): Account => { if (!me) throw denied(); return me; };

  // realtime-js hands back a channel of the same topic while it is still leaving, and that one never joins again.
  // So a topic is opened only once its last channel has closed: `closing` holds each topic's leave in progress.
  const closing = new Map<string, Promise<unknown>>();
  type Opts = Parameters<SupabaseClient['channel']>[1];
  /** Opens `name` (now, or once its old channel has closed) and hands it to `use`. The answer closes it again. */
  function opened(name: string, opts: Opts, use: (ch: RealtimeChannel) => void, before?: (ch: RealtimeChannel) => Promise<unknown>): () => void {
    let off = false, ch: RealtimeChannel | null = null;
    const go = () => { if (off) return; ch = sb.channel(name, opts); use(ch); };
    const wait = closing.get(name);
    if (wait) void wait.then(go); else go();
    return () => {
      if (off) return;
      off = true;
      if (!ch) return;
      const c = ch;
      const p = (before ? before(c) : Promise.resolve()).catch(() => {}).then(() => sb.removeChannel(c)).catch(() => {});
      closing.set(name, p);
      void p.then(() => { if (closing.get(name) === p) closing.delete(name); });
    };
  }

  // The student's own live channel: one at a time, and nothing is sent twice.
  interface Mine { pid: string; ch: RealtimeChannel | null; ready: boolean; last: string; close: () => void }
  let mine: Mine | null = null;
  function leaveLive() {
    if (!mine) return;
    const m = mine;
    mine = null;
    m.close();
  }

  async function classOf(pid: string): Promise<ClassInfo | null> {
    const rows = await ok(sb.rpc('class_of_profile', { p_profile: pid })) as ClassRow[] | null;
    return rows?.[0] ? info(rows[0]) : null;
  }

  return {
    account: () => me,
    onAccount(f) { listeners.add(f); return () => listeners.delete(f); },
    async signInGoogle(returnTo) {
      if (!native) { await ok(sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: returnTo } })); return; }
      const data = await ok(sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: APP_LOGIN, skipBrowserRedirect: true } })) as { url: string };
      native.openUrl(data.url);
    },
    async sendCode(email) {
      await ok(sb.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } }));
    },
    async verifyCode(email, token) {
      const data = await ok(sb.auth.verifyOtp({ email: email.trim(), token: token.trim(), type: 'email' })) as { user: User | null };
      const a = toAccount(data.user);
      if (!a) throw new Error('bad code');
      me = a;
      return a;
    },
    async signUp(email, password) {
      const data = await auth(sb.auth.signUp({ email: email.trim(), password }));
      // No session: the server wants the email confirmed first.
      const a = data.session ? toAccount(data.user) : null;
      if (a) me = a;
      return a;
    },
    async signIn(email, password) {
      const a = toAccount((await auth(sb.auth.signInWithPassword({ email: email.trim(), password }))).user);
      if (!a) throw new Error('bad login');
      me = a;
      return a;
    },
    async changePassword(current, next) {
      const u = user();
      // Logging in again proves the current password, and gives the fresh login the server may ask for.
      await auth(sb.auth.signInWithPassword({ email: u.email, password: current }));
      await auth(sb.auth.updateUser({ password: next }));
    },
    async sendReset(email, lang) {
      // The email has a code and no link: the address only tells its template which language to write in (docs/owner-setup-login.md, step 4).
      const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${PUBLIC_URL}?lang=${lang}` });
      if (error) throw new Error(AUTH_ERRORS[error.code ?? ''] ?? error.message);
    },
    async resetPassword(email, code, next) {
      const a = toAccount((await auth(sb.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'recovery' }))).user);
      if (!a) throw new Error('bad code');
      try { await auth(sb.auth.updateUser({ password: next })); } catch (e) {
        // The "new" password is the one the account already has: it works, which is all that was asked.
        if ((e as Error).message !== 'same') {
          // The code logged this phone in, but the password is still the forgotten one: do not leave it half done.
          await sb.auth.signOut({ scope: 'local' });
          throw new Error('code used');
        }
      }
      me = a;
      return a;
    },
    async signOutOthers() {
      user();
      await ok(sb.auth.signOut({ scope: 'others' }));
    },
    async acceptTerms(version) {
      user();
      // A retried login must not record the same terms twice.
      const had = await ok(sb.from('consents').select('version').eq('kind', 'adult_terms').eq('version', version).limit(1)) as unknown[] | null;
      if (had?.length) return;
      await ok(sb.from('consents').insert({ kind: 'adult_terms', version }));
    },
    async signOut() {
      // Forgotten here first, and only on this phone (scope 'local'), so logging out works offline too.
      leaveLive();
      me = null;
      for (const f of listeners) f(null);
      await sb.auth.signOut({ scope: 'local' }).catch(() => {});
    },
    async deleteAccount() {
      user();
      leaveLive();
      await ok(sb.functions.invoke('delete-account', { method: 'POST' }));
      // The user is gone on the server; this only forgets the session here.
      await sb.auth.signOut({ scope: 'local' }).catch(() => {});
      me = null;
      for (const f of listeners) f(null);
    },

    async pullProfiles() {
      const u = user();
      const rows = await ok(sb.from('profiles').select('id, owner, nickname, avatar, state, updated_at').eq('owner', u.id)) as
        { id: string; owner: string; nickname: string; avatar: Avatar; state: AppState; updated_at: string }[];
      return rows.map(r => ({ id: r.id, owner: r.owner, nickname: r.nickname, avatar: r.avatar, state: r.state, updatedAt: Date.parse(r.updated_at) }));
    },
    async pushProfile(p, base) {
      if (p.owner !== user().id) throw denied();
      // save_profile writes only if the stored time is still `base` (supabase/migrations/0002_save_profile.sql).
      return await ok(sb.rpc('save_profile', {
        p_id: p.id, p_nickname: p.nickname, p_avatar: p.avatar, p_state: p.state,
        p_updated_at: new Date(p.updatedAt).toISOString(), p_base: base === null ? null : new Date(base).toISOString(),
      })) === true;
    },
    async deleteProfile(pid) { user(); await ok(sb.from('profiles').delete().eq('id', pid)); },
    async pushSummary(pid, summary) {
      user();
      await ok(sb.from('student_stats').upsert({ profile_id: pid, summary, updated_at: new Date().toISOString() }));
    },

    async classByCode(c) {
      const rows = await ok(sb.rpc('class_by_code', { p_code: code(c) })) as { name: string; coach_name: string }[] | null;
      return rows?.[0] ? { name: rows[0].name, coachName: rows[0].coach_name } : null;
    },
    async makeClass(name, coachName) {
      user();
      return info(await ok(sb.from('classes').insert({ name, coach_name: coachName }).select('id, name, coach_name, code').single()) as ClassRow);
    },
    async myClasses() {
      const u = user();
      const rows = await ok(sb.from('classes').select('id, name, coach_name, code').eq('owner', u.id).eq('archived', false).order('created_at')) as ClassRow[];
      return rows.map(info);
    },
    async join(c, pid) {
      user();
      const rows = await ok(sb.rpc('join_class', { p_code: code(c), p_profile: pid })) as ClassRow[] | null;
      if (!rows?.[0]) throw new Error('no class');
      return info(rows[0]);
    },
    async leave(pid) { user(); await ok(sb.from('members').delete().eq('profile_id', pid)); },
    async classOf(pid) { user(); return classOf(pid); },
    async members(cid) {
      user();
      const [rows, homework] = await Promise.all([
        ok(sb.rpc('class_members', { p_class: cid })) as Promise<MemberRow[] | null>,
        this.classHomework(cid),
      ]);
      const ids = homework.map(h => h.id);
      const progress = ids.length
        ? await ok(sb.from('homework_progress').select('homework_id, profile_id, done, total').in('homework_id', ids)) as { homework_id: string; profile_id: string; done: number; total: number }[]
        : [];
      const got = new Map(progress.map(p => [`${p.homework_id}:${p.profile_id}`, { done: p.done, total: p.total }]));
      return (rows ?? []).map((r): Member => ({
        profileId: r.profile_id, nickname: r.nickname, avatar: r.avatar, summary: r.summary,
        hw: homework.filter(h => h.profileId === null || h.profileId === r.profile_id).reverse()
          .map(h => ({ id: h.id, ...(got.get(`${h.id}:${r.profile_id}`) ?? { done: 0, total: hwTotal(h) }) })),
      }));
    },
    async removeMember(cid, pid) {
      user();
      const gone = await ok(sb.from('members').delete().eq('class_id', cid).eq('profile_id', pid).select('profile_id')) as unknown[];
      if (!gone.length) throw denied();
    },

    async giveHomework(h) {
      user();
      // One insert is one statement: if any row is refused, none is kept, so a retry never doubles homework.
      const rows = await ok(sb.from('homework').insert(h.profileIds.map(pid => ({ class_id: h.classId, profile_id: pid, kind: h.kind, target: h.target, count: h.count, due_day: h.due })))
        .select('id, class_id, profile_id, kind, target, count, due_day, created_at')) as HwRow[];
      return rows.map(hw);
    },
    async homeworkFor(pid) {
      user();
      const k = await classOf(pid);
      if (!k) return [];
      const rows = await ok(sb.from('homework').select('id, class_id, profile_id, kind, target, count, due_day, created_at')
        .eq('class_id', k.id).or(`profile_id.is.null,profile_id.eq.${pid}`).gte('due_day', today() - 7).order('created_at')) as HwRow[];
      return rows.map(hw);
    },
    async classHomework(cid) {
      user();
      const rows = await ok(sb.from('homework').select('id, class_id, profile_id, kind, target, count, due_day, created_at')
        .eq('class_id', cid).order('created_at', { ascending: false })) as HwRow[];
      return rows.map(hw);
    },
    async pushProgress(hwId, pid, done, total) {
      user();
      await ok(sb.from('homework_progress').upsert({ homework_id: hwId, profile_id: pid, done, total, updated_at: new Date().toISOString() }));
    },
    async nudge(hwId, pid) { user(); await ok(sb.from('nudges').insert({ homework_id: hwId, profile_id: pid })); },
    async nudgesFor(pid) {
      user();
      const rows = await ok(sb.from('nudges').select('id, homework_id').eq('profile_id', pid).eq('seen', false)) as { id: string; homework_id: string }[];
      return rows.map(n => ({ id: n.id, hwId: n.homework_id }));
    },
    async seeNudge(nid) { user(); await ok(sb.from('nudges').update({ seen: true }).eq('id', nid)); },

    publishLive(s) {
      try {
        if (!s || !me) { leaveLive(); return; }
        if (mine && mine.pid !== s.profileId) leaveLive();
        const json = JSON.stringify(s);
        if (mine?.last === json) return;
        if (!mine) {
          const m: Mine = mine = { pid: s.profileId, ch: null, ready: false, last: '', close: () => {} };
          m.close = opened(topic(s.profileId), { config: { private: true, presence: { key: s.profileId } } }, ch => {
            m.ch = ch;
            ch.subscribe(status => {
              if (status !== 'SUBSCRIBED' || mine !== m) return;
              m.ready = true;
              if (m.last) void ch.track(JSON.parse(m.last) as LiveState).catch(() => {});
            });
          }, ch => ch.untrack());
        }
        mine.last = json;
        // Presence keeps the latest state, so a coach who opens the class later sees the board at once.
        if (mine.ready && mine.ch) void mine.ch.track(s).catch(() => {});
      } catch { /* play never waits for the network */ }
    },
    watchClass(cid, f) {
      const now: Record<string, LiveState> = {};
      const watching = new Map<string, () => void>();
      let open = true;
      // The member list is read again every minute: a student who joins later shows up, one who left goes.
      const read = async () => {
        const rows = await ok(sb.rpc('class_members', { p_class: cid })) as MemberRow[] | null;
        if (!open) return;
        const ids = new Set((rows ?? []).map(r => r.profile_id));
        for (const [pid, stop] of watching) {
          if (ids.has(pid)) continue;
          stop(); watching.delete(pid);
          if (pid in now) { delete now[pid]; f({ ...now }); }
        }
        for (const pid of ids) {
          if (watching.has(pid)) continue;
          watching.set(pid, opened(topic(pid), { config: { private: true } }, ch => {
            ch.on('presence', { event: 'sync' }, () => {
              if (!watching.has(pid)) return;
              const s = stateOf(ch.presenceState()[pid] as Record<string, unknown>[] | undefined);
              if (s) now[pid] = s; else delete now[pid];
              f({ ...now });
            }).subscribe();
          }));
        }
      };
      void read().catch(() => {});
      const timer = setInterval(() => { void read().catch(() => {}); }, 60_000);
      return () => { open = false; clearInterval(timer); for (const stop of watching.values()) stop(); watching.clear(); };
    },
    watchStudent(pid, f) {
      return opened(topic(pid), { config: { private: true } }, ch => {
        ch.on('presence', { event: 'sync' }, () => f(stateOf(ch.presenceState()[pid] as Record<string, unknown>[] | undefined))).subscribe();
      });
    },

    // supabase/migrations/0005_friend_games.sql: no table is open, each function checks the seat's key. They work logged out too.
    async friendMake({ invite, key, mins, side, face }) {
      user();
      return await ok(sb.rpc('friend_make', { p_invite: invite, p_key: key, p_mins: mins, p_side: side, p_name: face.name, p_avatar: face.avatar })) as string;
    },
    async friendLook(invite) { return await ok(sb.rpc('friend_look', { p_invite: invite })) as { face: Face; mins: Minutes } | null; },
    async friendJoin(invite, key, face) { return await ok(sb.rpc('friend_join', { p_invite: invite, p_key: key, p_name: face.name, p_avatar: face.avatar })) as string; },
    async friendAct(id, key, a) { return await ok(sb.rpc('friend_act', { p_id: id, p_key: key, p_act: a })) as FriendView; },
    friendWatch(id, f, up) {
      return opened(`friend:${id}`, { config: { private: true } }, ch => {
        ch.on('broadcast', { event: 'changed' }, () => f()).subscribe(status => up(status === 'SUBSCRIBED'));
      });
    },
  };
}

/** The client for this build's project, once the saved session (if any) has been read. */
export async function supabaseCloud(url: string, key: string): Promise<Cloud> {
  const sb = createClient(url, key, { auth: { flowType: 'pkce', persistSession: true, detectSessionInUrl: true } });
  const { data } = await sb.auth.getSession();
  if (!Capacitor.isNativePlatform()) return makeSupabaseCloud(sb, toAccount(data.session?.user));
  // Android: a page outside the app opens in the phone's browser, and the app link brings the code back.
  const { App } = await import('@capacitor/app');
  void App.addListener('appUrlOpen', ({ url }) => { void finishAppLogin(sb, url).catch(() => {}); });
  return makeSupabaseCloud(sb, toAccount(data.session?.user), { openUrl: url => { location.href = url; } });
}
