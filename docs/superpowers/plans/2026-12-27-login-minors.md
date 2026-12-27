# Login and class: the deferred minors, fixed

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Fix the 11 minors the final review of `login-coach` deferred, because the owner asked ("ye bhi fix karo").

**Architecture:** Same `Cloud` interface. Server changes go in a new migration, `0003_minors.sql`, checked by `supabase/tests/rls.sql`.

**Spec:** `docs/superpowers/specs/2026-12-27-login-coach-design.md`. The minors are listed at the end of the login-coach final review.

## Global Constraints
- AGENTS.md "Never" list in full. All text in `src/content/i18n/`; spoken Hindi in Devanagari, polite (आप).
- No new dependency.
- Server writes (applying 0003, running rls.sql) only after the owner's yes.

## Review Focus
- Moving the helpers to `private` must not break any policy, RPC or the Realtime policies.
- Homework given to several students: all rows are made, or none.
- A login that was cut short (offline, or the Android app killed) must finish later without a second consent screen and without losing local profiles.
- Live outside the board must never send a board or a friend's game.
- A failed load of the cloud chunk retries instead of hiding the account card for good.

---

### Task 1: Server: hide helpers, close the class-limit gaps, check homework targets (`supabase/migrations/0003_minors.sql`, `supabase/tests/rls.sql`)
- Move owns_profile, owns_class, coach_of, in_class, my_profile_in, owns_homework and homework_class to schema `private`. Grant usage on it to authenticated. Policies follow by OID. Recreate join_class, class_of_profile and class_members so they call `private.*`.
- classes: take a per-owner advisory lock before counting. Add a before-update trigger: an archived class coming back raises 'limit' when 3 are live. Also block owner and code changes.
- homework: check `target ~ '^[A-Za-z0-9_-]{1,64}$'` and `kind <> 'game' or target = 'coach'`.
- rls.sql new checks:
  - `public.coach_of` is gone;
  - a direct insert into members is denied;
  - anon cannot call join_class;
  - un-archiving a 4th class raises 'limit';
  - a homework with a bad target is refused.
- RED: the new rls.sql fails on the server before 0003. GREEN: "RLS OK" after it. Both runs need the owner's yes.

### Task 2: Homework, all or none (`Cloud.giveHomework`, fake, supabase, `GiveHomework.tsx`, `core/homework.ts`)
- `giveHomework(h: { classId, kind, target, count, due, profileIds: (string | null)[] }): Promise<CoachHw[]>` makes one insert with every row.
- The fake checks every row first, then writes all of them.
- `knownTarget(hw)`: a lesson that exists, a puzzle theme in THEMES, or 'coach' for a game. `visibleToStudent` hides anything else.
- Tests:
  - fake: a list with one non-member throws and writes nothing;
  - supabase: one insert call with 2 rows;
  - homework: an unknown target is not visible.

### Task 3: Join shows "code not found" (`Join.tsx`)
- In join's catch: message 'no class' → `ui.klass2.noCode`.
- e2e: the class goes missing in the fake db after the card shows; pressing join shows the noCode text.

### Task 4: A login cut short finishes later (`Login.tsx`, App)
- If finishing fails, show the error and a "फिर कोशिश कीजिए" button that runs finish again.
- Keep the pending mark until finish succeeds. Store it in localStorage as `{at, after, join}`; it counts for 15 minutes.
- App: when an account is present with a fresh pending mark, put `after` and `join` back and go to `login`, which finishes.
- e2e:
  - (a) the fake is down at acceptTerms → error and retry button → back up, retry → done note;
  - (b) a fake session plus a pending mark, then open '/' → the login finishes and the consent row exists.

### Task 5: Live while the app is in front (`useLive` in App, `core/live.ts`)
- useLive moves from BoardScreen to App. Off the board (liveState null) it sends `{activity: 'app', fen: null, last: null, slips: 0, side: null, friend: false}`.
- `activityText` 'app' → `ui.live.app` ("ऐप में हैं" / "In the app").
- Tests:
  - unit: activityText for 'app';
  - e2e: off the board the pill says "ऐप में हैं" and no board shows; leaving the app still ends live.

### Task 6: Coach list re-reads members; a failed cloud load retries (`supabase.ts`, `load.ts`, `useCloud.ts`)
- watchClass re-reads class_members every 60 s. It opens channels for new members and closes those for members who left.
- loadCloud: a failure is not cached; it rejects. useCloud retries on `online` and every 30 s until it loads.
- Tests:
  - supabase: a member added later gets a channel after 60 s (fake timers);
  - load: a failing importer rejects, and the next call tries again.
