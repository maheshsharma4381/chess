# Login (18+), online progress and the coach's class: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An adult (18+) can log in, keep a profile's progress online, make or join a coach's class, and the coach can follow students' days, watch them live and give homework.

**Architecture:** Pure rules live in `src/core/` (summary, homework, sync). Every online call goes through one `Cloud` interface in `src/cloud/`:
- an in-memory/localStorage fake is used in all tests and in e2e;
- the Supabase implementation is the only file that imports `@supabase/supabase-js`, and it loads lazily.

The UI adds account, class and live screens as lazy routes under the Profile tab. Tasks 1 to 10 need no network and no new package. Tasks 11 and 12 need the owner's yes: one to install `@supabase/supabase-js`, one to create the Supabase project.

**Tech Stack:** Vite 8, React 19, TypeScript strict, Vitest, Playwright, chess.js, Capacitor 9 (`@capacitor/app` already installed), Supabase (Auth, Postgres row-level security, Realtime broadcast and presence, one Edge Function).

**Spec:** `docs/superpowers/specs/2026-12-27-login-coach-design.md`

## Global Constraints

- A profile is uploaded only after it is explicitly linked to the logged-in account. A profile whose stored `owner` differs from the account is never uploaded.
- The coach sees nickname, avatar, the summary row, homework progress and live data. Never the email, never the full saved state.
- Live data goes only on the student's own channel `live:{profile_id}`. Only the profile's owner sends, and only the owner of the profile's class receives. Broadcasts are not stored.
- Play never waits for the network. Offline shows "बाद में सेव होगा" in Profile only.
- With no `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` and no fake switched on, the account card and every class screen are hidden.
- All text goes in `src/content/i18n/hi.json` and `en.json`, under `ui.account.*`, `ui.klass2.*` and `ui.homework.*`. Hindi is polite (आप).
- New screens and the Supabase client load with dynamic `import()`. The first web load stays under 1 MB.
- Class code alphabet: `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, 5 characters. At most 3 classes per account. A profile is in at most one class.
- Homework kinds are `lesson | puzzles | game`. Puzzle counts are 5, 10 or 20. Due is `कल` (+1), `शुक्रवार` (the next Friday, or +7 when today is Friday) or `अगले हफ़्ते` (+7). A late item stays visible to the student for 7 days.
- Only work done after the student's app first saw the homework counts (Ruling 1, below). A student who joins later gets the still-open whole-class homework.
- No secret in the app or in git. The service key lives only in Supabase secrets and in the git-ignored `.env.rls`.
- Finish with `npm test`, `npm run e2e`, `npm run build` and `npm run licences`, with real output.

**Ruling 1 (plan, against spec section 7, "since the homework was given"):** the student's app cannot know what was solved before it saw the homework unless it keeps tallies. So the baseline is taken when the app first fetches the homework. That moment is at most one sync later than "given", usually seconds. It costs little if wrong: work done in that gap is not counted.

## Review Focus

1. **A second account logs in on a phone whose profile is linked to the first account.** That profile must never upload to the second account. Pinned in Task 3 (`mayUpload`) and Task 6 (e2e: log out, log in as B, A's profile is not in B's online list).
2. **Logout or delete while a sync is in flight.** No write may land after logout. Pinned in Task 5 (fake: `pushProfile` after `signOut` rejects; the syncer drops its queued save).
3. **A homework fetched twice, or across days.** The baseline must not reset, or progress would drop back to 0. Pinned in Task 2 (`baseline` keeps the first value) and Task 9.
4. **The coach opens a live screen for a student who leaves, or who switches to a friend game.** It shows "अभी लाइव नहीं" or "दोस्त से गेम" and no stale board. Pinned in Task 10.
5. **A `#join=` link with a bad or archived code, opened before login.** A calm "ये कोड नहीं मिला" message appears, and no login loop. Pinned in Task 7.

---

### Task 1: The coach's summary of a student (`src/core/summary.ts`)

**Files:**
- Create: `src/core/summary.ts`, `src/core/summary.test.ts`
- Modify: `src/core/card.ts` (export `weekWeakness`)

**Interfaces:**
- Produces:
  ```ts
  export interface DaySum { d: number; lessons: number; games: number; puzzles: number; fixed: number; active: boolean }
  export interface GameLine { date: number; opp: number | 'friend'; result: 'win' | 'loss' | 'draw'; acc: number | null }
  export interface Summary { v: 1; days: DaySum[]; rating: number | null; games: number; puzzle: number; parts: Parts; weak: FactId | null; weakN: number; last: GameLine[]; lastActive: number | null }
  export function buildSummary(s: AppState, d?: number): Summary
  ```
  - `days` holds 7 entries, oldest first, ending at `d`.
  - `last` holds at most 5 entries, newest first, coach games only.
  - `acc` is the child's accuracy when reviewed.
- Consumes: `week`/`today` from `srs.ts`, and `strength`, `weekWeakness` and `Parts` as `card.ts` uses them.

- [ ] **Step 1: Failing tests** in `summary.test.ts`:
  - `fresh()` gives 7 days, all zero and `active: false`, with `rating: null`, `last: []` and `lastActive: null`;
  - a `log` entry for `d-1` with `lessons: 2, games: 1, solved: 3, fixed: 1` lands in `days[5]` as `{lessons:2, games:1, puzzles:3, fixed:1, active:true}`;
  - 6 finished coach games give `last.length === 5`, newest first, and a friend game is skipped;
  - `rating` equals `Math.round(s.rating.value)` once `s.rating.games > 0`;
  - `weak` equals `buildCard(s,'x',d).weak ?? null`.
- [ ] **Step 2:** Run `npx vitest run src/core/summary.test.ts`. Expected: FAIL (no module).
- [ ] **Step 3:** Implement `buildSummary`. `active` means any of lessons, games, puzzles (`solved ?? 0`), fixed or `fun` is above 0. `lastActive` is the newest active day.
- [ ] **Step 4:** Run the same. Expected: PASS.
- [ ] **Step 5:** Commit `feat(cloud): the coach's summary of a student`.

### Task 2: Coach homework rules and tallies (`src/core/homework.ts`)

**Files:**
- Create: `src/core/homework.ts`, `src/core/homework.test.ts`
- Modify:
  - `src/core/types.ts`: `AppState.tally?: Tally` and `AppState.hwBase?: Record<string, HwBase>`;
  - `src/play/session.ts`: bump the tallies;
  - `src/play/session.test.ts`.

**Interfaces:**
- Produces:
  ```ts
  export type HwKind = 'lesson' | 'puzzles' | 'game';
  export interface CoachHw { id: string; classId: string; profileId: string | null; kind: HwKind; target: string; count: number; due: number; given: number }
  export interface Tally { theme: Record<string, number>; lessonAt: Record<string, number>; coachGames: number }
  export interface HwBase { at: number; solved: number; games: number }
  export function baseline(s: AppState, hw: CoachHw, now: number): HwBase   // stores into s.hwBase[hw.id] only if absent; returns the stored one
  export function hwProgress(s: AppState, hw: CoachHw): { done: number; total: number; complete: boolean }
  export function dueDay(choice: 'tomorrow' | 'friday' | 'week', d: number): number
  export type DueLabel = { key: 'today' | 'tomorrow' | 'day'; day?: number } | { key: 'late'; n: number }
  export function dueLabel(due: number, d: number): DueLabel
  export function visibleToStudent(hw: CoachHw, s: AppState, d: number): boolean   // not complete, or complete today; hidden 7 days after due
  ```
  - `now` is `Date.now()`; `d` is a day number.
  - Progress: `lesson` is done 1/1 when `tally.lessonAt[target] > base.at`; `puzzles` is `min(count, tally.theme[target] - base.solved)`; `game` is done when `tally.coachGames > base.games`.
- Session hooks:
  - after a solved puzzle, `tally.theme[theme]++`;
  - after a finished lesson, `tally.lessonAt[id] = Date.now()`;
  - after a finished rated coach game (not friend, not a boss), `tally.coachGames++`.

  A missing `tally` is created lazily, so old profiles work.

- [ ] **Step 1: Failing tests** in `homework.test.ts`:
  - `dueDay('friday', d)` for a Wednesday is +2, and for a Friday is +7;
  - `dueDay('tomorrow', d) === d+1` and `dueDay('week', d) === d+7`;
  - `baseline` called twice with different `now` keeps the first `at` (Review Focus 3);
  - puzzles: base solved 4, then the tally rises to 9 with count 10, giving `{done:5,total:10,complete:false}`, capped at 10;
  - a lesson finished before `base.at` is not done, and finished after it is done;
  - `dueLabel(d-2, d)` is `{key:'late', n:2}`;
  - `visibleToStudent` is false 8 days after due, and true at 7.

  In `session.test.ts`: solving a fork puzzle gives `state.tally.theme.fork === 1`; finishing the rook lesson sets `tally.lessonAt.rook`; a boss win leaves `coachGames` at 0.
- [ ] **Step 2:** Run `npx vitest run src/core/homework.test.ts src/play/session.test.ts`. Expected: the new tests FAIL.
- [ ] **Step 3:** Implement. Add `tally` and `hwBase` as optional fields in `AppState`, so `fresh()` is unchanged.
- [ ] **Step 4:** Run the same. Expected: PASS.
- [ ] **Step 5:** Commit `feat(cloud): coach homework rules and tallies`.

### Task 3: Which profiles go online (`src/core/sync.ts`)

**Files:**
- Create: `src/core/sync.ts`, `src/core/sync.test.ts`
- Modify: `src/data/store.ts` (`Profile.owner?: string`, a stored local `updated?: number`)

**Interfaces:**
- Produces:
  ```ts
  export interface OnlineProfile { id: string; owner: string; nickname: string; avatar: Avatar; state: AppState; updatedAt: number }
  export function hasProgress(s: AppState): boolean            // any done stars, a finished game, or xp > 0
  export function mayUpload(p: Profile, account: string): boolean   // p.owner === account
  export function newer(localAt: number, onlineAt: number): 'local' | 'online' | 'same'
  export interface LoginPlan { link: string | null; remove: string[]; download: string[]; mustPick: boolean }
  export function planLogin(local: { p: Profile; s: AppState }[], current: string, online: OnlineProfile[], account: string, max?: number): LoginPlan
  ```
  `planLogin` rules (spec 4):
  - `link` is the current profile id when it has no owner and `hasProgress`, or when `online` is empty.
  - If it has no progress and `online` is not empty, it goes into `remove`.
  - `download` is the online ids not on the phone.
  - `mustPick` is true when the phone would then hold more than `max = 4`.
  - Profiles owned by another account are left alone.
- Consumes: `Profile` and `Avatar` from `store.ts`.

- [ ] **Step 1: Failing tests:**
  - an empty starter profile plus 2 online profiles gives `{link:null, remove:[cur], download:[a,b], mustPick:false}`;
  - a starter profile with xp 30 plus 2 online gives `link:cur, remove:[]`;
  - no online profiles gives `link:cur`;
  - 3 local and 3 online gives `mustPick:true`;
  - `mayUpload({..., owner:'A'}, 'B') === false` and `mayUpload({owner:undefined}, 'B') === false` (Review Focus 1);
  - `newer(5, 9) === 'online'`.
- [ ] **Step 2:** Run `npx vitest run src/core/sync.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement. In `store.ts`, add `owner?: string` to `Profile`. `saveProfiles` keeps it. An old profile list loads unchanged.
- [ ] **Step 4:** Run the sync and store tests. Expected: PASS.
- [ ] **Step 5:** Commit `feat(cloud): which profiles go online`.

### Task 4: The `Cloud` interface and its fake

**Files:**
- Create: `src/cloud/Cloud.ts`, `src/cloud/fake.ts`, `src/cloud/fake.test.ts`, `src/cloud/load.ts`

**Interfaces:**
- Produces (`Cloud.ts`):
  ```ts
  export interface Account { id: string; email: string }
  export interface ClassInfo { id: string; name: string; coachName: string; code: string }
  export interface Member { profileId: string; nickname: string; avatar: Avatar; summary: Summary | null; hw: { id: string; done: number; total: number }[] }
  export interface LiveState { profileId: string; activity: string; fen: string | null; last: [string, string] | null; slips: number; side: Color | null; friend: boolean }
  export interface Cloud {
    account(): Account | null; onAccount(f: (a: Account | null) => void): () => void;
    signInGoogle(returnTo: string): Promise<void>; sendCode(email: string): Promise<void>; verifyCode(email: string, code: string): Promise<Account>;
    acceptTerms(version: number): Promise<void>; signOut(): Promise<void>; deleteAccount(): Promise<void>;
    pullProfiles(): Promise<OnlineProfile[]>; pushProfile(p: OnlineProfile): Promise<void>; deleteProfile(id: string): Promise<void>;
    pushSummary(profileId: string, s: Summary): Promise<void>;
    classByCode(code: string): Promise<{ name: string; coachName: string } | null>;   // works logged out
    makeClass(name: string, coachName: string): Promise<ClassInfo>; myClasses(): Promise<ClassInfo[]>;
    join(code: string, profileId: string): Promise<ClassInfo>; leave(profileId: string): Promise<void>; classOf(profileId: string): Promise<ClassInfo | null>;
    members(classId: string): Promise<Member[]>; removeMember(classId: string, profileId: string): Promise<void>;
    giveHomework(h: Omit<CoachHw, 'id' | 'given'>): Promise<CoachHw>; homeworkFor(profileId: string): Promise<CoachHw[]>; classHomework(classId: string): Promise<CoachHw[]>;
    pushProgress(hwId: string, profileId: string, done: number, total: number): Promise<void>;
    nudge(hwId: string, profileId: string): Promise<void>; nudgesFor(profileId: string): Promise<{ id: string; hwId: string }[]>; seeNudge(id: string): Promise<void>;
    publishLive(s: LiveState | null): void;   // null leaves presence
    watchClass(classId: string, f: (live: Record<string, LiveState>) => void): () => void;
    watchStudent(profileId: string, f: (s: LiveState | null) => void): () => void;
  }
  export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  ```
- `fake.ts`: `export function fakeCloud(store?: Storage, channel?: string): Cloud`.
  - The "server" lives in `store` (localStorage by default) under `cloud-fake-db`, so two pages of one browser context share it.
  - Its session lives in sessionStorage. Live data goes over `BroadcastChannel(channel ?? 'cloud-fake')`.
  - It enforces the same access rules as the spec's row-level security table: a call that row-level security would refuse throws `Error('denied')`.
  - The fake email login accepts code `123456`, and `signInGoogle` logs in as `google@test.local` at once.
- `load.ts`: `export async function loadCloud(): Promise<Cloud | null>`.
  - It returns the fake when `localStorage['cloud-fake'] === '1'`.
  - Otherwise it returns `import('./supabase.ts')` when both env keys are present. Until Task 11 that branch returns null.
  - Otherwise it returns null.

- [ ] **Step 1: Failing tests** in `fake.test.ts`, using an in-memory `Storage` stub:
  - a push by account A is not visible to B's `pullProfiles`;
  - `members()` called by a non-owner throws `denied`;
  - `join` with a bad code throws, and with an archived class throws;
  - joining a second class moves the profile, so it is in one class only;
  - `pushProfile` after `signOut` throws `denied` (Review Focus 2);
  - `classByCode` works with no account;
  - `makeClass` a 4th time throws `limit`;
  - codes match `/^[A-HJ-NP-Z2-9]{5}$/`;
  - the coach's `members()` carries `summary` but no `state`;
  - a profile that joins after a whole-class homework was given gets it from `homeworkFor`, while a homework already past its visible window does not come.
- [ ] **Step 2:** Run `npx vitest run src/cloud/fake.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement `Cloud.ts`, `fake.ts` and `load.ts`.
- [ ] **Step 4:** Run the same. Expected: PASS.
- [ ] **Step 5:** Commit `feat(cloud): the Cloud interface and its fake`.

### Task 5: Account card, login, sync, logout and delete

**Files:**
- Create:
  - `src/ui/account/useCloud.ts`: React context holding `cloud | null`, `account`, `saveState: 'saved' | 'later' | 'idle'`, `savedAt`;
  - `src/cloud/syncer.ts`: pure-ish, unit-tested;
  - `src/ui/account/AccountCard.tsx`, `src/ui/account/Login.tsx`;
  - `e2e/account.spec.ts`.
- Modify:
  - `src/ui/App.tsx`: routes `login`; the cloud provider; the syncer called from `update()`;
  - `src/ui/ctx.tsx`, `src/ui/nav.ts`: PARENT/UP `login → profile`;
  - `src/ui/screens/Profile.tsx`: the card above "इस हफ़्ते";
  - i18n: `ui.account.*`;
  - `e2e/helpers.ts`: `fakeCloud(page)` does an `addInitScript` setting `localStorage['cloud-fake']='1'`.

**Interfaces:**
- `syncer.ts`: `export function makeSyncer(cloud: Cloud, get: () => { profile: Profile; state: AppState } , delay = 3000): { touch(): void; now(): Promise<void>; stop(): void }`.
  - `touch` debounces `now`.
  - `now` pushes the profile and its summary only when `mayUpload`, and stamps `updated`.
  - `stop` cancels any pending push. It is called on logout and delete.
- **Login screen:**
  - the tick label `ui.account.adult` = "मैं 18 साल या उससे बड़ा/बड़ी हूँ।"; both buttons are `disabled` until it is ticked;
  - "Google से लॉगिन";
  - an email field and "ईमेल पर कोड भेजें", then a 6-digit code field and "लॉगिन करें";
  - the "क्या सेव होगा" box from spec 3;
  - `ui.account.terms.v = 1`.
- **On success:**
  - `acceptTerms(1)`;
  - `planLogin`, then link (set `owner`), remove and download as planned; if `mustPick`, a pick list;
  - `syncer.now()`;
  - the toast "✓ लॉगिन हो गया। प्रोग्रेस ऑनलाइन सेव है।";
  - go to `profile`.
- **The card, logged in:**
  - the masked email (`r•••@gmail.com`: first letter, `•••`, the domain);
  - "✓ ऑनलाइन सेव है · {ago}", or "बाद में सेव होगा";
  - links: "कोच या क्लास?" (Task 7), "लॉगआउट", and "मेरा खाता और सारा डेटा मिटाइए".
- **Logout:** asks "इस फ़ोन पर प्रोफ़ाइल रहने दें?" with "हाँ, रहने दें" as the default and "हटा दें". Then `syncer.stop()` and `cloud.signOut()`. Kept profiles keep their `owner`, so they are never uploaded to another account.
- **Delete:** a confirm, then `cloud.deleteAccount()`, `syncer.stop()`, and the owner is cleared on every local profile.

- [ ] **Step 1: Failing tests:**
  - **Unit** (`src/cloud/syncer.test.ts`): three `touch()` calls within 3 s push once; `stop()` before the timer pushes nothing; a profile owned by another account is never pushed.
  - **e2e** (`account.spec.ts`, using `fakeCloud`):
    - (a) with the fake off, there is no "अपना खाता (18+)" card;
    - (b) with the fake on, the card shows; the Login buttons are disabled until the tick; Google login shows "✓ ऑनलाइन सेव है";
    - (c) email path: code `123456` works and code `000000` shows `ui.account.badCode`;
    - (d) logout shows the card again;
    - (e) on a new phone (a second context sharing the fake db through `storageState`), Google login restores the XP of the first profile and the starter profile is gone;
    - (f) delete asks once, then shows the card;
    - (g) no overflow at 360 px.
- [ ] **Step 2:** Run `npm run build`, then `npx playwright test e2e/account.spec.ts` and `npx vitest run src/cloud`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the same. Expected: PASS.
- [ ] **Step 5:** Commit `feat(cloud): login (18+), online save, logout and delete`.

### Task 6: More than one profile on a phone

**Files:**
- Modify: `src/ui/App.tsx` (`switchProfile`, `deleteProfile`), `src/ui/screens/Profile.tsx`, `AccountCard.tsx`, i18n, `e2e/account.spec.ts`

**Interfaces:**
- While logged in, a current profile with no owner shows the card "इस प्रोफ़ाइल को भी ऑनलाइन सेव करें?" and the button "सेव करें". It is never linked silently.
- Removing a linked profile asks "सिर्फ़ इस फ़ोन से" (default) or "ऑनलाइन से भी". The second calls `cloud.deleteProfile(id)`.
- The card on a phone with no linked profile, logged out, adds the line "पहले लॉगिन किया था? लॉगिन कीजिए, प्रोग्रेस वापस आएगी।".

- [ ] **Step 1: Failing e2e:**
  - log in on profile 1, add profile 2: it shows "इस प्रोफ़ाइल को भी ऑनलाइन सेव करें?", and it is not in `pullProfiles` until saved;
  - log out, log in as a second fake account (email `b@test.local`): profile 1 is not in B's online list (Review Focus 1);
  - remove a linked profile with "सिर्फ़ इस फ़ोन से", log in on a new context: it comes back;
  - remove it with "ऑनलाइन से भी": it does not come back.
- [ ] **Step 2:** Build, then run `npx playwright test e2e/account.spec.ts`. Expected: the new tests FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the same. Expected: PASS.
- [ ] **Step 5:** Commit `feat(cloud): profiles are linked one by one`.

### Task 7: Classes, invites and joining

**Files:**
- Create:
  - `src/ui/account/ClassMenu.tsx` (route `class-menu`);
  - `src/ui/account/NewClass.tsx` (`class-new`);
  - `src/ui/account/Join.tsx` (`join`: the invite card, the typed code, "कौन जुड़ेगा?");
  - `src/core/invite.ts` + test;
  - `e2e/klass2.spec.ts`.
- Modify: App routes, hash reading (`#join=CODE`, remembered in `sessionStorage['join']` across login), nav, AccountCard (the class card, "क्लास छोड़िए"), i18n `ui.klass2.*`

**Interfaces:**
- `invite.ts`:
  - `export const joinCode = (hash: string): string | null` (upper-cased; it must match the alphabet and length 5);
  - `export const inviteText = (lang: Lang, url: string, code: string): string`, giving "नमस्ते! मेरी चेस क्लास से जुड़िए। ये लिंक खोलिए और लॉगिन कीजिए: {url}#join={code}";
  - `export const waLink = (text: string) => 'https://wa.me/?text=' + encodeURIComponent(text)`.
- **The invite card** shows "{coachName} ने आपको बुलाया है", the class name, and the "कोच देख सकेंगे…" line from spec 5. Its buttons are "लॉगिन करके जुड़िए" / "जुड़िए" and "अभी नहीं".
  - A bad or archived code shows `ui.klass2.noCode` = "ये कोड नहीं मिला। कोच से दोबारा लिंक माँगिए।" and an OK button that goes home (Review Focus 5).
- **"कौन जुड़ेगा?"** shows only with more than one local profile. The nickname is editable (max 20). Joining links the profile if needed.
- **Joining a second class** asks "{old} की क्लास छोड़कर {new} से जुड़ें?".
- **The coach's empty class** shows "छात्रों को बुलाइए", "🟢 WhatsApp पर बुलावा भेजें" (`waLink`), "लिंक कॉपी करें", and the code.

- [ ] **Step 1: Failing tests:**
  - **Unit:** `joinCode('#join=kx7p2') === 'KX7P2'`; `joinCode('#join=KX7P0') === null` (0 is not in the alphabet); `inviteText('hi', u, 'KX7P2')` ends with `#join=KX7P2`.
  - **e2e:**
    - the coach page (fake, Google) makes a class "शर्मा चेस अकादमी" / "अमित सर", reads the code, and the WhatsApp button's href contains `wa.me` and the code;
    - in the same context a second page opens `/#join=<code>` logged out, sees "अमित सर ने आपको बुलाया है", logs in by email `kabir@test.local` and is joined, with the toast "✓ अमित सर की क्लास से जुड़ गए";
    - "मैं" shows "शर्मा चेस अकादमी";
    - `/#join=ZZZZZ` shows the not-found line;
    - "क्लास छोड़िए" removes the class card;
    - no overflow at 360 px.
- [ ] **Step 2:** Build, then run `npx playwright test e2e/klass2.spec.ts` and the unit test. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the same. Expected: PASS.
- [ ] **Step 5:** Commit `feat(cloud): classes, invite links and joining`.

### Task 8: The coach's class list and student page

**Files:**
- Create: `src/ui/account/ClassView.tsx` (`class`), `src/ui/account/StudentView.tsx` (`student`), `src/core/classView.ts` + test
- Modify: App routes, nav (UP: `student → class`, `class → profile`), AccountCard ("♟ मेरी क्लास (कोच)"), i18n, `e2e/klass2.spec.ts`

**Interfaces:**
- `classView.ts`:
  ```ts
  export function rowLine(m: Member, d: number): { key: 'today'; lessons: number; games: number; puzzles: number } | { key: 'away'; n: number } | { key: 'never' }
  export function header(ms: Member[], d: number): { n: number; today: number }
  export function weekTotals(m: Member): { lessons: number; games: number; puzzles: number; fixed: number }
  ```
- **Class list:**
  - the header "{n} छात्र · आज {k} ने खेला";
  - chips "आज" and "इस हफ़्ते"; "होमवर्क" comes in Task 9;
  - rows: avatar and nickname, then the line (a green dot and "आज खेला · …" / a grey dot and "{n} दिन से नहीं"), then the rating and the weak part on the right;
  - tap a row to open `student`.
- **Student page:** spec 6:
  - the 7-day bars, labelled with the short day names `ui.days.short`;
  - the counts;
  - the weak part with its % (from `parts`) and the repeated mistake (`facts` text for `weak`);
  - the last 5 games;
  - "हटाइए" (remove from class, with a confirm).

- [ ] **Step 1: Failing tests:**
  - **Unit:** `rowLine` for a member whose last active day is `d-3` is `{key:'away', n:3}`; `header` counts the members active today.
  - **e2e:** the student page (from Task 7's setup) finishes the rook lesson, so the syncer pushes. The coach's list then shows "1 छात्र · आज 1 ने खेला" and "आज खेला · 1 सबक". Tapping the row shows the 7-day chart and "सबक 1". "हटाइए" removes the row.
- [ ] **Step 2:** Build, then run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the same. Expected: PASS.
- [ ] **Step 5:** Commit `feat(cloud): the coach's class list and student page`.

### Task 9: Homework from the coach

**Files:**
- Create: `src/ui/account/GiveHomework.tsx` (a dialog with `aria-modal`; Escape closes it, as in Cards), `src/ui/account/useCoachHomework.ts`
- Modify:
  - `src/ui/screens/Home.tsx`: coach homework cards above today's lesson and above the existing `hw` card;
  - `ClassView.tsx`: the "होमवर्क" chip and "+ होमवर्क दीजिए";
  - `StudentView.tsx`: their homework, and "+ {nickname} को होमवर्क दीजिए";
  - the open helpers: lesson → `start({mode:'learn', id})`; puzzles → the puzzle set of that theme (as `useOpenPuzzle`); game → a coach game;
  - i18n `ui.homework.*`;
  - e2e.

**Interfaces:**
- `useCoachHomework()` runs on sync and on Home mount. It does `homeworkFor(profileId)`, then `baseline()` for each, then `hwProgress`, then `pushProgress` when changed. It returns the visible list.
- **Student card:** "कोच का होमवर्क", "{what}", "{coach} ने दिया · {due} तक · {done}/{total}", and "होमवर्क शुरू करें" / "जारी रखें". A late item reads "देर से · {n} दिन".
  - `{what}` is: lesson → its title; puzzles → "{theme name} · {count} पहेलियाँ"; game → "कोच से एक गेम".
- **Nudge:** `nudgesFor` shows once: "{coach} ने याद दिलाया: {what}". Then `seeNudge`.
- **Coach "होमवर्क" chip:** each item shows "{a} पूरा · {b} चल रहा · {c} शुरू नहीं", with the students under it. "याद दिलाएँ" shows on the not-started ones.

- [ ] **Step 1: Failing e2e:**
  - the coach gives the whole class "पहेलियाँ · फ़ोर्क · 5 · कल";
  - the student page reloads and sees "फ़ोर्क · 5 पहेलियाँ" with "0/5" at the top of "आज";
  - it solves one fork puzzle (route the fork pool to a one-puzzle fixture, as `games.spec` does) and returns: "1/5";
  - the coach's chip shows "0 पूरा · 1 चल रहा · 0 शुरू नहीं";
  - the coach nudges a second, not-started student; that student's page shows the nudge line once, and not after a reload;
  - a reload of the student page keeps "1/5" (Review Focus 3).
- [ ] **Step 2:** Build, then run `npx playwright test e2e/klass2.spec.ts`. Expected: the new tests FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the same. Expected: PASS.
- [ ] **Step 5:** Commit `feat(cloud): homework from the coach`.

### Task 10: Live

**Files:**
- Create: `src/ui/account/LiveView.tsx` (`live`), `src/ui/account/useLive.ts`, `src/core/live.ts` + test
- Modify:
  - `src/play/session.ts`: a read-only `liveState(): LiveState | null` getter (activity key and vars, fen, last, slips, side, friend);
  - `BoardScreen.tsx`: publish on each move, while the profile is in a class and the page is visible;
  - `ClassView.tsx`: the "लाइव" pill;
  - App: leave on `visibilitychange` hidden or Android `pause`;
  - i18n;
  - e2e.

**Interfaces:**
- `live.ts`: `export function activityText(s: LiveState, tr): string`. It gives "कोच से गेम, चाल {n}", "पहेलियाँ · {k} हल", "सबक: {title}", "खेल का मैदान", or "दोस्त से गेम". Friend games carry `fen: null`.
- **The live screen:**
  - "🦊 {nickname} [लाइव]", the activity, a read-only board (no drag, no tap targets, `aria-label` per square as on the main board), "आख़िरी चाल: {piece} {sq}", and "अब तक {n} गलती";
  - "अभी लाइव नहीं" when presence drops;
  - "दोस्त से गेम" with no board for a friend game (Review Focus 4).

- [ ] **Step 1: Failing tests:**
  - **Unit:** `activityText` for a friend game is "दोस्त से गेम" and its state has `fen === null`.
  - **e2e** (two pages, fake BroadcastChannel):
    - the student starts a coach game and plays e2e4; the coach's list shows "लाइव" on that row; its live screen shows the white pawn on e4 within 3 s;
    - the student plays d2d4 and the board updates;
    - the student goes home (leaves the board): the live screen shows "अभी लाइव नहीं";
    - the student starts a friend game: the coach sees "दोस्त से गेम" and no `#board` on the live screen.
- [ ] **Step 2:** Build, then run `npx playwright test e2e/klass2.spec.ts`. Expected: the new tests FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the same. Expected: PASS.
- [ ] **Step 5:** Commit `feat(cloud): the coach watches live`.

### Task 11: Supabase (needs the owner's yes to install `@supabase/supabase-js`)

**Files:**
- Create:
  - `src/cloud/supabase.ts`: implements `Cloud` with `@supabase/supabase-js`;
  - `supabase/migrations/0001_cloud.sql`: the tables of spec 8, row-level security policies, the `class_by_code` RPC (security definer, returns name and coach_name only), the code generator function, the 3-class limit trigger, and Realtime authorization for `live:{profile_id}`;
  - `supabase/functions/delete-account/index.ts`;
  - `supabase/tests/rls.test.ts` and an `npm run rls` script that reads `.env.rls`, which is added to `.gitignore`.
- Modify: `src/cloud/load.ts`, `package.json`, `LICENCES.md`

**Interfaces:**
- `supabase.ts` maps each `Cloud` method to table, RPC, Auth or Realtime calls.
  - Live: `channel('live:'+profileId, { config: { private: true, presence: { key: profileId } } })`.
  - Google: `signInWithOAuth({ provider: 'google', options: { redirectTo } })`.
  - Code: `signInWithOtp({ email, options: { shouldCreateUser: true } })`, then `verifyOtp({ email, token, type: 'email' })`.
- `rls.test.ts` makes two throwaway users with the admin API and asserts:
  - B cannot read A's `profiles` or `student_stats`;
  - a classmate cannot read another member's `student_stats`;
  - `class_by_code` returns only name and coach_name;
  - after leaving the class, the coach cannot read the student's `student_stats`.

  It deletes the users at the end.

- [ ] **Step 1:** Ask the owner. Then run `npm install @supabase/supabase-js` and `npm run licences`. Expected: all allowed (MIT). Record it in `LICENCES.md`.
- [ ] **Step 2: Failing unit test** `src/cloud/supabase.test.ts`, with a stub client injected through `makeSupabaseCloud(client)`:
  - `join` calls the `join_class` RPC with the code and profile id;
  - `publishLive(null)` untracks presence.
- [ ] **Step 3:** Implement `supabase.ts`, the migration, the function and `rls.test.ts`.
- [ ] **Step 4:** Run `npx vitest run src/cloud` and `npm run build`. Expected: PASS. The main bundle is still under 1 MB, with the Supabase chunk separate (check `dist/assets`).
- [ ] **Step 5:** Commit `feat(cloud): Supabase behind Cloud, migrations and row-level security tests`.

### Task 12: Go live (needs the owner's yes to create the Supabase project), docs and the whole check

**Files:**
- Modify:
  - `.github/workflows/*` (the Pages build env from repository variables `SUPABASE_URL` and `SUPABASE_ANON_KEY`);
  - `capacitor.config.ts` / `android/app/src/main/AndroidManifest.xml` (the intent filter for `app.chesscoach.coach://login`);
  - `src/ui/account/Login.tsx` (Android `appUrlOpen`, then `exchangeCodeForSession`);
  - `docs/PRD.md` (6.8, new 6.12, 11.1, new 11.3, 12, 14);
  - `AGENTS.md` (the constraint line from spec Constraints);
  - `docs/owner-setup-login.md`: Google OAuth client steps, Brevo SMTP steps, and adding GitHub variables, in simple Hinglish.

- [ ] **Step 1:** Ask the owner. Then create the project "chess-coach" in region `ap-south-1` with the Supabase MCP tool. Apply `0001_cloud.sql`. Deploy `delete-account`. Read the URL and the publishable key.
- [ ] **Step 2:** Put the service key into a local `.env.rls` (never committed). Run `npm run rls`. Expected: all pass, and the users are cleaned up.
- [ ] **Step 3:** Edit the docs and CI as listed.
- [ ] **Step 4:** Run `npx vitest run --maxWorkers=4`, `npm run build`, `npm run e2e` and `npm run licences`. Expected: all pass (the old 71 e2e plus the new ones).
- [ ] **Step 5:** Run a manual check against the real project with the owner's own email (the only address the built-in mailer sends to): log in by code, save, a second browser restores the progress, make a class, join it, give homework. Take 360 × 640 screenshots in hi and en of every new screen.
- [ ] **Step 6:** Commit `docs: PRD and AGENTS follow login and the coach's class`.
