// The only way the app talks to the server (spec 2026-12-27 login and coach, section 9).
// supabase.ts is the real one; fake.ts keeps the same rules for unit and e2e tests.
import type { Color, Lang } from '../core/types.ts';
import type { Avatar } from '../data/store.ts';
import type { Summary } from '../core/summary.ts';
import type { CoachHw } from '../core/homework.ts';
import type { OnlineProfile } from '../core/sync.ts';
import type { Act, Face, FriendView, Minutes } from '../core/friendGame.ts';

export interface Account { id: string; email: string }
/** The shortest password the app accepts (the server's own minimum is set to the same in owner setup). */
export const MIN_PASSWORD = 8;
export interface ClassInfo { id: string; name: string; coachName: string; code: string }
export interface Member { profileId: string; nickname: string; avatar: Avatar; summary: Summary | null; hw: { id: string; done: number; total: number }[] }
/** What a student is doing now, sent only while the profile is in a class and the app is in front. */
export interface LiveState { profileId: string; activity: string; fen: string | null; last: [string, string] | null; slips: number; side: Color | null; friend: boolean }

export type HwOrder = Omit<CoachHw, 'id' | 'given' | 'profileId'> & { profileIds: (string | null)[] };

export interface Cloud {
  account(): Account | null;
  onAccount(f: (a: Account | null) => void): () => void;
  signInGoogle(returnTo: string): Promise<void>;
  sendCode(email: string): Promise<void>;
  verifyCode(email: string, code: string): Promise<Account>;
  /** A new account by email and password: null when the server wants the email confirmed first (no login yet).
   * Errors: 'taken' (the email has an account), 'weak' (too short a password). */
  signUp(email: string, password: string): Promise<Account | null>;
  /** Error 'bad login' for a wrong email or password. */
  signIn(email: string, password: string): Promise<Account>;
  /** Checks the current password by logging in again, then sets the new one.
   * Errors: 'bad login' (current is wrong), 'weak', 'same' (the new one is the old one). */
  changePassword(current: string, next: string): Promise<void>;
  /** Emails a 6-digit code for a new password, in the learner's language. Says nothing about whether the email has an account. Error 'wait': asked again too soon. */
  sendReset(email: string, lang: Lang): Promise<void>;
  /** Checks the code, sets the new password and logs in. Errors: 'bad code' (try again), 'code used' (the code was right but the
   * password was not set: a new code is needed, and nobody is logged in). */
  resetPassword(email: string, code: string, next: string): Promise<Account>;
  /** Logs out every other phone and browser of this account; this one stays in. Throws offline, and nothing changes. */
  signOutOthers(): Promise<void>;
  acceptTerms(version: number): Promise<void>;
  signOut(): Promise<void>;
  deleteAccount(): Promise<void>;

  pullProfiles(): Promise<OnlineProfile[]>;
  /** Saves only if the online copy is still the one this device last saw (`base`, null for none): false otherwise,
   * and nothing changes. A late or stale device can never overwrite newer progress. */
  pushProfile(p: OnlineProfile, base: number | null): Promise<boolean>;
  deleteProfile(id: string): Promise<void>;
  pushSummary(profileId: string, s: Summary): Promise<void>;

  /** Works logged out: only the name and the coach's name, for the invite card. */
  classByCode(code: string): Promise<{ name: string; coachName: string } | null>;
  makeClass(name: string, coachName: string): Promise<ClassInfo>;
  myClasses(): Promise<ClassInfo[]>;
  join(code: string, profileId: string): Promise<ClassInfo>;
  leave(profileId: string): Promise<void>;
  classOf(profileId: string): Promise<ClassInfo | null>;
  members(classId: string): Promise<Member[]>;
  removeMember(classId: string, profileId: string): Promise<void>;

  /** One order for several students (null: the whole class), made in one go: every row, or none. */
  giveHomework(h: HwOrder): Promise<CoachHw[]>;
  homeworkFor(profileId: string): Promise<CoachHw[]>;
  classHomework(classId: string): Promise<CoachHw[]>;
  pushProgress(hwId: string, profileId: string, done: number, total: number): Promise<void>;
  nudge(hwId: string, profileId: string): Promise<void>;
  nudgesFor(profileId: string): Promise<{ id: string; hwId: string }[]>;
  seeNudge(id: string): Promise<void>;

  /** Null leaves presence. Never throws: play does not wait for the network. */
  publishLive(s: LiveState | null): void;
  watchClass(classId: string, f: (live: Record<string, LiveState>) => void): () => void;
  watchStudent(profileId: string, f: (s: LiveState | null) => void): () => void;

  /** A live game with a friend by a link (core/friendGame.ts). The phone makes the link's key and its own; the server keeps only
   * their hashes. Making one needs an account; the friend needs none. Error 'limit': too many open links or games today. */
  friendMake(g: { invite: string; key: string; mins: Minutes; side: Color; face: Face }): Promise<string>;
  /** Who invites; null when the link is used, closed or too old. */
  friendLook(invite: string): Promise<{ face: Face; mins: Minutes } | null>;
  /** The game's id. Asking again with the same key gives the same seat. Error 'gone': the link opens nothing. */
  friendJoin(invite: string, key: string, face: Face): Promise<string>;
  /** Does `a` and answers with the game as this player sees it. Error 'gone': no such game or seat (it was deleted). */
  friendAct(id: string, key: string, a: Act): Promise<FriendView>;
  /** `f` when something changed (fetch it with 'here'); `up` says whether the live line works. */
  friendWatch(id: string, f: () => void, up: (ok: boolean) => void): () => void;
}

export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
