import { describe, expect, it } from 'vitest';
import { fakeCloud } from './fake.ts';
import { fresh, today } from '../core/srs.ts';
import { buildSummary } from '../core/summary.ts';
import { GAME_TARGET, type CoachHw } from '../core/homework.ts';
import type { OnlineProfile } from '../core/sync.ts';

/** One "server" in memory, shared by every fake made on it, like two phones on one Supabase. */
class Mem implements Storage {
  private m = new Map<string, string>();
  get length() { return this.m.size; }
  clear() { this.m.clear(); }
  getItem(k: string) { return this.m.get(k) ?? null; }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  removeItem(k: string) { this.m.delete(k); }
  setItem(k: string, v: string) { this.m.set(k, v); }
}

const av = { piece: 'n', colour: 'gold' } as const;
const prof = (id: string, owner: string): OnlineProfile => ({ id, owner, nickname: id, avatar: av, state: fresh(), updatedAt: 1 });

async function two() {
  const db = new Mem();
  const coach = fakeCloud(db, 'c1'), student = fakeCloud(db, 'c2');
  const c = await coach.verifyCode('coach@test.local', '123456');
  const s = await student.verifyCode('mum@test.local', '123456');
  return { db, coach, student, c, s };
}

describe('the fake cloud keeps the row-level security rules', () => {
  it('a wrong code does not log in; the right one does', async () => {
    const cl = fakeCloud(new Mem(), 'x');
    await expect(cl.verifyCode('a@test.local', '000000')).rejects.toThrow();
    expect(cl.account()).toBeNull();
    const a = await cl.verifyCode('a@test.local', '123456');
    expect(cl.account()).toEqual(a);
  });
  it('a password account is made once, then logs in only with its password', async () => {
    const cl = fakeCloud(new Mem(), 'x');
    await expect(cl.signUp('a@test.local', 'short')).rejects.toThrow('weak');
    expect(cl.account()).toBeNull();
    const a = await cl.signUp('a@test.local', 'goodpass1');
    expect(a).not.toBeNull();
    expect(cl.account()).toEqual(a);
    await cl.signOut();
    await expect(cl.signUp('A@test.local', 'otherpass1')).rejects.toThrow('taken');
    await expect(cl.signIn('a@test.local', 'wrongpass1')).rejects.toThrow('bad login');
    await expect(cl.signIn('b@test.local', 'goodpass1')).rejects.toThrow('bad login');
    expect(cl.account()).toBeNull();
    expect(await cl.signIn('A@test.local', 'goodpass1')).toEqual(a);
  });
  it('a password changes only with the right current one, and the new one is the login after', async () => {
    const st = new Mem(), cl = fakeCloud(st, 'x');
    await cl.signUp('a@test.local', 'goodpass1');
    await expect(cl.changePassword('wrongpass1', 'newpass12')).rejects.toThrow('bad login');
    await expect(cl.changePassword('goodpass1', 'short')).rejects.toThrow('weak');
    await expect(cl.changePassword('goodpass1', 'goodpass1')).rejects.toThrow('same');
    await cl.changePassword('goodpass1', 'newpass12');
    await cl.signOut();
    await expect(cl.changePassword('newpass12', 'other1234')).rejects.toThrow();
    await expect(cl.signIn('a@test.local', 'goodpass1')).rejects.toThrow('bad login');
    expect((await cl.signIn('a@test.local', 'newpass12')).email).toBe('a@test.local');
  });
  it('logging out the other phones needs the account and the internet', async () => {
    const st = new Mem(), cl = fakeCloud(st, 'x');
    await expect(cl.signOutOthers()).rejects.toThrow();
    await cl.signUp('a@test.local', 'goodpass1');
    st.setItem('cloud-fake-down', '1');
    await expect(cl.signOutOthers()).rejects.toThrow('offline');
    st.removeItem('cloud-fake-down');
    await cl.signOutOthers();
    expect(cl.account()?.email).toBe('a@test.local');
  });
  it("one account never sees another's profiles", async () => {
    const { coach, student, s } = await two();
    await student.pushProfile(prof('p1', s.id), null);
    expect((await student.pullProfiles()).map(p => p.id)).toEqual(['p1']);
    expect(await coach.pullProfiles()).toEqual([]);
  });
  it('a profile cannot be pushed for another account, or after logout', async () => {
    const { coach, student, s } = await two();
    await expect(coach.pushProfile(prof('p1', s.id), null)).rejects.toThrow('denied');
    await student.pushProfile(prof('p1', s.id), null);
    await student.signOut();
    expect(student.account()).toBeNull();
    await expect(student.pushProfile(prof('p1', s.id), null)).rejects.toThrow('denied');
  });
  it('a save lands only on the online copy this device last saw: a stale one is refused and changes nothing', async () => {
    const { db, student, s } = await two();
    const phone2 = fakeCloud(db, 'c3');
    await phone2.verifyCode('mum@test.local', '123456');
    expect(await student.pushProfile({ ...prof('p1', s.id), updatedAt: 10 }, null)).toBe(true);
    expect(await student.pushProfile({ ...prof('p1', s.id), updatedAt: 20 }, null)).toBe(false);
    expect(await phone2.pushProfile({ ...prof('p1', s.id), nickname: 'new', updatedAt: 50 }, 10)).toBe(true);
    expect(await student.pushProfile({ ...prof('p1', s.id), nickname: 'stale', updatedAt: 60 }, 10)).toBe(false);
    const [on] = await student.pullProfiles();
    expect([on!.nickname, on!.updatedAt]).toEqual(['new', 50]);
    expect(await student.pushProfile({ ...prof('p1', s.id), nickname: 'both', updatedAt: 70 }, 50)).toBe(true);
  });
  it('the class code can be looked up logged out; bad and archived codes fail to join', async () => {
    const { db, coach, student, s } = await two();
    const k = await coach.makeClass('Sunday batch', 'Ravi Sir');
    expect(k.code).toMatch(/^[A-HJ-NP-Z2-9]{5}$/);
    expect(await fakeCloud(db, 'x').classByCode(k.code)).toEqual({ name: 'Sunday batch', coachName: 'Ravi Sir' });
    expect(await fakeCloud(db, 'x').classByCode('ZZZZZ')).toBeNull();
    await student.pushProfile(prof('p1', s.id), null);
    await expect(student.join('ZZZZZ', 'p1')).rejects.toThrow();
    const raw = JSON.parse(db.getItem('cloud-fake-db')!);
    raw.classes[k.id].archived = true;
    db.setItem('cloud-fake-db', JSON.stringify(raw));
    await expect(student.join(k.code, 'p1')).rejects.toThrow();
    expect(await student.classByCode(k.code)).toBeNull();
  });
  it('three classes at most', async () => {
    const { coach } = await two();
    for (const n of ['a', 'b', 'c']) await coach.makeClass(n, 'Ravi');
    await expect(coach.makeClass('d', 'Ravi')).rejects.toThrow('limit');
  });
  it('a profile is in one class: joining another moves it', async () => {
    const { coach, student, s } = await two();
    const a = await coach.makeClass('a', 'Ravi'), b = await coach.makeClass('b', 'Ravi');
    await student.pushProfile(prof('p1', s.id), null);
    await student.join(a.code, 'p1');
    await student.join(b.code, 'p1');
    expect((await student.classOf('p1'))?.id).toBe(b.id);
    expect(await coach.members(a.id)).toEqual([]);
    expect((await coach.members(b.id)).map(m => m.profileId)).toEqual(['p1']);
  });
  it('only the class owner reads its members, and sees the summary, never the state', async () => {
    const { coach, student, s } = await two();
    const k = await coach.makeClass('a', 'Ravi');
    await student.pushProfile(prof('p1', s.id), null);
    await student.join(k.code, 'p1');
    await expect(student.members(k.id)).rejects.toThrow('denied');
    await student.pushSummary('p1', buildSummary({ ...fresh(), xp: 5 }));
    const [m] = await coach.members(k.id);
    expect(m!.summary?.v).toBe(1);
    expect(m).not.toHaveProperty('state');
    expect(JSON.stringify(m)).not.toContain('mum@test.local');
  });
  it("homework keeps the server's limits: a known kind of target, 1 to 64 characters, a count of 1 to 50", async () => {
    const { coach } = await two();
    const k = await coach.makeClass('a', 'Ravi');
    const h = { classId: k.id, profileIds: [null], kind: 'game' as const, count: 1, due: today() + 1 };
    await expect(coach.giveHomework({ ...h, target: '' })).rejects.toThrow('bad homework');
    await expect(coach.giveHomework({ ...h, target: 'Hello there!' , kind: 'lesson' })).rejects.toThrow('bad homework');
    await expect(coach.giveHomework({ ...h, target: 'fork' })).rejects.toThrow('bad homework');
    await expect(coach.giveHomework({ ...h, target: 'fork', kind: 'puzzles', count: 51 })).rejects.toThrow('bad homework');
    expect((await coach.giveHomework({ ...h, target: GAME_TARGET }))[0]!.target).toBe('coach');
  });
  it('homework for several students is all made or none: one non-member stops every row', async () => {
    const { coach, student, s } = await two();
    const k = await coach.makeClass('a', 'Ravi');
    await student.pushProfile(prof('p1', s.id), null);
    await student.join(k.code, 'p1');
    const h = { classId: k.id, kind: 'puzzles' as const, target: 'fork', count: 5, due: today() + 1 };
    await expect(coach.giveHomework({ ...h, profileIds: ['p1', 'stranger'] })).rejects.toThrow('denied');
    expect(await coach.classHomework(k.id)).toEqual([]);
    const made = await coach.giveHomework({ ...h, profileIds: ['p1', null] });
    expect(made.map(x => x.profileId)).toEqual(['p1', null]);
    expect(await coach.classHomework(k.id)).toHaveLength(2);
  });
  it('a late joiner gets open whole-class homework, not homework past its window', async () => {
    const { coach, student, s } = await two();
    const k = await coach.makeClass('a', 'Ravi');
    const d = today();
    await coach.giveHomework({ classId: k.id, profileIds: [null], kind: 'puzzles', target: 'fork', count: 10, due: d + 1 });
    await coach.giveHomework({ classId: k.id, profileIds: [null], kind: 'lesson', target: 'rook', count: 1, due: d - 8 });
    await student.pushProfile(prof('p1', s.id), null);
    await student.join(k.code, 'p1');
    expect((await student.homeworkFor('p1')).map(h => h.target)).toEqual(['fork']);
  });
  it('progress and nudges go to the right people', async () => {
    const { coach, student, s } = await two();
    const k = await coach.makeClass('a', 'Ravi');
    await student.pushProfile(prof('p1', s.id), null);
    await student.join(k.code, 'p1');
    const [h] = await coach.giveHomework({ classId: k.id, profileIds: ['p1'], kind: 'puzzles', target: 'fork', count: 5, due: today() + 1 }) as [CoachHw];
    await student.pushProgress(h.id, 'p1', 2, 5);
    expect((await coach.members(k.id))[0]!.hw).toEqual([{ id: h.id, done: 2, total: 5 }]);
    await expect(student.nudge(h.id, 'p1')).rejects.toThrow('denied');
    await coach.nudge(h.id, 'p1');
    const [n] = await student.nudgesFor('p1');
    expect(n!.hwId).toBe(h.id);
    await student.seeNudge(n!.id);
    expect(await student.nudgesFor('p1')).toEqual([]);
  });
  it('deleting the account removes its profiles and leaves it logged out', async () => {
    const { db, student, s } = await two();
    await student.pushProfile(prof('p1', s.id), null);
    await student.deleteAccount();
    expect(student.account()).toBeNull();
    const again = fakeCloud(db, 'y');
    await again.verifyCode('mum@test.local', '123456');
    expect(await again.pullProfiles()).toEqual([]);
  });
  it('the terms are recorded once per version, however often a login is retried', async () => {
    const { db, coach } = await two();
    await coach.acceptTerms(1);
    await coach.acceptTerms(1);
    const all = (JSON.parse(db.getItem('cloud-fake-db')!) as { consents: { user: string; version: number }[] }).consents;
    expect(all.filter(c => c.user === coach.account()!.id)).toHaveLength(1);
    await coach.acceptTerms(2);
    expect((JSON.parse(db.getItem('cloud-fake-db')!) as { consents: unknown[] }).consents).toHaveLength(2);
  });
});

describe('a live game with a friend by a link', () => {
  const face = { name: 'hi1', avatar: av }, H = 'H'.repeat(20), G = 'G'.repeat(20), I = 'A'.repeat(20);
  const make = (c: ReturnType<typeof fakeCloud>, invite = I) => c.friendMake({ invite, key: H, mins: 0, side: 'w', face });

  it('needs an account to invite and none to join; the link works once', async () => {
    const db = new Mem(), host = fakeCloud(db, 'f1'), guest = fakeCloud(db, 'f2');
    await expect(make(host)).rejects.toThrow('denied');
    await host.verifyCode('coach@test.local', '123456');
    const id = await make(host);
    expect(await guest.friendLook(I)).toEqual({ face, mins: 0 });
    expect(await guest.friendJoin(I, G, face)).toBe(id);
    expect(await guest.friendJoin(I, G, face)).toBe(id); // its first answer was lost
    await expect(guest.friendJoin(I, 'X'.repeat(20), face)).rejects.toThrow('gone');
    expect(await guest.friendLook(I)).toBeNull();
    await expect(guest.friendAct(id, 'X'.repeat(20), { do: 'here' })).rejects.toThrow('gone');
    expect((await host.friendAct(id, H, { do: 'admit' })).state).toBe('playing');
    expect((await guest.friendAct(id, G, { do: 'here' })).side).toBe('b');
  });

  it('takes no typed name, allows three open links, and deleting the account deletes its games', async () => {
    const db = new Mem(), host = fakeCloud(db, 'f3');
    await host.verifyCode('coach@test.local', '123456');
    await expect(host.friendMake({ invite: I, key: H, mins: 0, side: 'w', face: { ...face, name: 'Rahul' } })).rejects.toThrow('bad game');
    const id = await make(host); await make(host, 'B'.repeat(20)); await make(host, 'C'.repeat(20));
    await expect(make(host, 'D'.repeat(20))).rejects.toThrow('limit');
    await host.friendAct(id, H, { do: 'quit' }); await make(host, 'D'.repeat(20));
    await host.deleteAccount();
    await expect(host.friendAct(id, H, { do: 'here' })).rejects.toThrow('gone');
  });
});
