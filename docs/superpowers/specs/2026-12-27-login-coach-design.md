# Login (18+), online progress and the coach's class: design

Date: 2026-12-27. Status: the owner approved it after seeing the storyboard in `.superpowers/brainstorm/7441-1798347923/content/login-storyboard.html` ("design theek hai, design doc banao aur shuru karo").

## Why

The owner wants two things:
- People can keep their progress online and get it back on a new phone or on the website.
- A coach who recommends the app sees those students under them. The coach can follow each student's daily progress, watch them play live, and give homework.

The owner's rule: **only people aged 18 or over log in.** Anyone can use the app without logging in, exactly as today. The owner's words: "login 18+ karega, use koi bhi kare, how can we know". The person who logs in states that they are 18 or over and takes responsibility for whoever uses the phone. For a child student, a parent logs in with their own account and the child plays.

## Goals

1. Login with Google, or with an email code, for adults who tick "मैं 18 साल या उससे बड़ा/बड़ी हूँ".
2. After login, the chosen profile's whole progress is saved online. On a new phone or on the website, logging in brings it back.
3. A logged-in user can make a class ("मेरी क्लास बनाइए"), so they act as its coach. They invite students with a WhatsApp link, or with a 5-character code.
4. A student who opens the invite link and logs in joins that class **automatically**. They do not type anything.
5. The coach sees:
   - each student's day ("आज") and week ("इस हफ़्ते");
   - a student page: 7-day chart, counts, weak part, repeated mistake, recent games, homework;
   - **live**: who is in the app right now and what they are doing, and that student's board updating move by move.
6. The coach gives homework to the whole class or to one student:
   - a lesson, puzzles of a theme (a count), or a game against the coach;
   - each with a due day.

   The student sees it at the top of "आज". The coach sees who has finished, who is under way, and who has not started. The coach can send a reminder ("याद दिलाएँ").

## Non-goals

- No change for anyone who does not log in. The weekly WhatsApp coach card (spec 2026-12-27 coach card) and the browser-only "My class" page stay as they are.
- No chat, voice or video between coach and student. The coach cannot move pieces on the student's board.
- No push notifications. A reminder shows the next time the student opens the app.
- No payments, academies with many coaches, or seats. PRD Phase 6 stays as it is.
- No AI. PRD 8.7 is unchanged.
- No phone or SMS login, because SMS costs money.

## Anti-goals: it fails even if it works when

- A profile that did not log in ever leaves the phone. Two examples: a sibling's profile, or the profiles on a second-hand phone.
- A coach sees a student's email or real name. The coach sees only the nickname and avatar.
- A student is added to a class without the logged-in adult pressing "जुड़िए" on a screen that says what the coach will see.
- Playing slows down or shows an error because the network is slow or missing. Saving waits; play never waits.
- A secret key is in the app or in git.

## Constraints

- **AGENTS.md changes (owner's decision in this conversation).** "Phases 1 to 4 store data only on the device" becomes "data leaves the device only for a profile whose logged-in adult (18+) chose to save it online, and live board data only while that profile is in a class." The rest of AGENTS.md stays:
  - no AI before Phase 5;
  - no ads or analytics;
  - never collect voice;
  - all text in i18n;
  - licences checked.

  "Collect a child's name, phone, email" stays true:
  - the only email is the adult's login email;
  - the nickname is whatever the profile is called, and the adult can change it.
- PRD 11.1, 12 and 14 get matching updates. The PRD's Phase 5 parent-consent design for children stays for later. This design does not replace it.
- **Legal:** the owner has been told once that a lawyer should read the privacy notice before the app goes to academies. Building is not blocked on it. (owner's decision)
- PRD 13 still applies:
  - first web load under 1 MB, so the online code loads only when needed (the route or the logged-in state);
  - works at 360 px;
  - keyboard and screen reader;
  - 4.5:1 contrast.
- Every online call goes through one interface, `Cloud` (like `Engine`), so tests use a fake and nothing in CI touches the network.

## Approaches considered

1. **Supabase** (Postgres, Auth, Realtime, Edge Functions). **Chosen** (my call; the owner leaves technical choices to me). The PRD and the 2026-12-23 pro-app spec already chose it. It has a free tier, Google and email login are built in, row-level security keeps each account's rows private, and Realtime gives live boards without our own server.
2. **Firebase.** Similar features, but its rules are harder to audit, and the PRD already settled on Supabase.
3. **Our own server.** It costs money every month and needs upkeep. The old `apps/server` in the parent repo was dropped for this reason.

For the coach's view of children, the conversation weighed a manual daily send by WhatsApp against automatic sync. The owner chose automatic sync for anyone logged in, with the adult's tick.

## The design

### 1. Who sees what

| Person | Logs in? | What changes |
|---|---|---|
| A child with no coach | no | nothing |
| An adult with no coach | optional | progress saved online, restored on a new phone or the web |
| A student with a coach | the student, or a parent for a child | joins via invite; the coach sees progress, live play and homework |
| A coach | yes | makes a class, invites, watches, gives homework |

### 2. Where it lives in the app

- **"मैं" tab, not logged in:** a card "अपना खाता (18+)", with "लॉगिन करके अपनी प्रोग्रेस हर फ़ोन और वेबसाइट पर पाइए। ज़रूरी नहीं है।" and the button "लॉगिन करें". It sits above "इस हफ़्ते".
- **"मैं" tab, logged in:**
  - "खाता" shows the masked email (`r•••@gmail.com`) and the save state:
    - "✓ ऑनलाइन सेव है · {when}";
    - "बाद में सेव होगा" when offline;
    - nothing red on play screens.
  - If the profile is in a class: "क्लास · {class name} · कोच: {coach name}".
  - If the user owns a class: a button "♟ मेरी क्लास (कोच)".
  - Then a row of links: "कोच या क्लास?", "लॉगआउट", and "मेरा खाता और सारा डेटा मिटाइए" in coral.
- **"कोच या क्लास?"** (route `class-menu`):
  - "मेरा कोच है", with "क्लास कोड डालिए";
  - "मैं कोच हूँ", with "मेरी क्लास बनाइए".
  - The line "जिसका कोच नहीं, उसे यहाँ कुछ नहीं करना।"
- New routes: `login`, `class-menu`, `join`, `class-new`, `class` (the coach's class), `student` (one student, for the coach), `live` (one student's live board). Their parent tab is `profile`.
- The new screens and the Supabase client load lazily (dynamic `import()`), like the game review. The first web load stays under 1 MB.

### 3. Login

- **Screen:**
  - title "लॉगिन करें", sub "सिर्फ़ 18 साल या उससे बड़े लोगों के लिए";
  - when it came from an invite: "{coach} की क्लास से जुड़ने के लिए".
- **The 18+ tick:** "मैं 18 साल या उससे बड़ा/बड़ी हूँ।" It starts unticked, and both login buttons stay disabled until it is ticked.
  - From an invite, under the tick: "छात्र बच्चा है? माता-पिता अपने खाते से लॉगिन करें।"
- **Ways in:**
  - "Google से लॉगिन": Supabase OAuth.
  - **"ईमेल पर कोड भेजें"**: Supabase email OTP. The adult types the 6-digit code into the app.

  A code is used rather than a link, so it works the same in the Android app and on the web, with no deep link (my call; the mockup said link).
- **"क्या सेव होगा"** box:
  - your progress (lessons, stars, rating, mistakes, games), and your email for login only;
  - never your voice;
  - you can delete everything at any time.

  The text lives in i18n with a version number.
- **On success:**
  - a `consents` row (user, kind `adult_terms`, version, time);
  - the current profile is linked to the account and uploaded;
  - the toast "✓ लॉगिन हो गया। प्रोग्रेस ऑनलाइन सेव है।".
- **Session:** the Supabase session is kept by the Supabase client in local storage, as its default. Logging out clears it.
- **Android:** Google OAuth returns to the app through a deep link (`app.chesscoach.coach://login`) caught by `@capacitor/app`'s `appUrlOpen`. The web build returns to the GitHub Pages URL.
- **Not configured:** when the build has no Supabase URL or key (CI, forks), the whole account card is hidden, as in the pro-app spec.

### 4. Profiles and the account

- An account owns any number of profiles. A phone still holds at most 4 (PRD).
- **The rule:** only a profile that was explicitly linked is ever uploaded.
  - Login links the profile that is current at that moment.
  - Switching to another profile on the same phone while logged in shows the card "इस प्रोफ़ाइल को भी ऑनलाइन सेव करें?" with one button. Nothing is linked silently.
- A linked profile stores its `owner` (account id) on the phone. If a different account logs in on that phone, that profile is never uploaded to it. This protects shared and second-hand phones.
- **When the account already has profiles online** (a new phone, or the website). This is my call, from the builder check.
  - The account's online profiles come down.
  - The phone's current profile is linked and uploaded only if it has real progress: any lesson stars, a finished game, or XP above 0. Otherwise it is an empty starter profile, and it is removed from the phone, replaced by the downloaded ones.
  - A phone profile with real progress stays a separate profile. It is never merged into an online one.
  - Then:
  - if the phone would then hold more than 4, the adult picks which to keep on this phone;
  - nothing online is deleted.
- **Sync** (as in the pro-app spec):
  - the whole profile, newest `updated_at` wins;
  - runs on app open, after login, and about 3 s after each save, debounced;
  - offline it waits.
- **Logout:**
  - asks whether the linked profiles stay on this phone; by default they stay, unlinked from the session;
  - the account card shows "लॉगिन करें" again.
- **"मेरा खाता और सारा डेटा मिटाइए":**
  - a confirm step that says it cannot be undone;
  - an Edge Function deletes the account's rows, classes, memberships, homework and the auth user;
  - the profiles on the phone stay as unlinked local profiles.
- **Removing a linked profile on a phone** (my call) asks one question: "सिर्फ़ इस फ़ोन से" (the default) or "ऑनलाइन से भी".
  - Phone only: the online copy and its class membership stay, and it comes back at the next login.
  - Online too: deletes its `profiles` row, its membership, its `student_stats`, `homework_progress` and `nudges`.
- The account card shows "पहले लॉगिन किया था? लॉगिन कीजिए, प्रोग्रेस वापस आएगी।" on a phone with no linked profile.

### 5. Classes and invites

- **"मेरी क्लास बनाइए":** two fields, the class name and "आपका नाम (छात्रों को दिखेगा)". Then "बनाइए".
  - The server makes a 5-character code from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, unique among live classes.
  - One account can own up to 3 classes (my call).
- **The class screen, empty:**
  - "छात्रों को बुलाइए", with "🟢 WhatsApp पर बुलावा भेजें" (a `https://wa.me/?text=` link, as the coach card does) and "लिंक कॉपी करें";
  - the code in large letters.
  - Invite text: "नमस्ते! मेरी चेस क्लास से जुड़िए। ये लिंक खोलिए और लॉगिन कीजिए: {url}#join={code}".
- **Opening `#join=CODE`:**
  - The app shows a full card: "{coach} ने आपको बुलाया है", the class name, and what the coach will see: "आपका निकनेम, प्रोग्रेस, होमवर्क, और जब आप खेल रहे हों तो लाइव बोर्ड। आपका ईमेल नहीं।".
  - It offers "लॉगिन करके जुड़िए" and "अभी नहीं".
  - If already logged in: "जुड़िए".
  - The code is remembered through login, including the OAuth round trip.
  - On Android the link opens the web page. Opening it in the app needs App Links, which are later.
  - **"क्लास कोड डालिए"** reaches the same card by typing the code.
- **"कौन जुड़ेगा?":**
  - after login, if the phone has more than one profile, the adult picks the profile that joins; the nickname shown to the coach can be edited there;
  - with one profile, this step is skipped.
- **Joining:**
  - links that profile (if not yet linked);
  - adds a membership;
  - shows the toast "✓ {coach} की क्लास से जुड़ गए".
- A profile is in at most one class. Joining another asks "{old} की क्लास छोड़कर {new} से जुड़ें?".
- **The student can leave:** "मैं" → class card → "क्लास छोड़िए". The coach can remove a student.

### 6. What the coach sees

- **Class list ("आज" chip):** each student shows:
  - avatar and nickname;
  - a "लाइव" pill when live, with the activity ("कोच से गेम, चाल 14", "पहेलियाँ · 8 हल", "सबक: पिन");
  - otherwise a green dot and the day's line ("आज खेला · 2 सबक"), or a grey dot and "{n} दिन से नहीं";
  - on the right, the game rating and the weak part or homework state.

  The header reads "{n} छात्र · आज {k} ने खेला". "इस हफ़्ते" shows the week's counts instead.
- **Student page:**
  - nickname, rating, puzzle rating, last active;
  - the 7-day bar chart of activity;
  - "सबक · गेम · पहेली · गलतियाँ सुधारीं" for 7 days;
  - the weak part with its share of good moves, and the repeated mistake, using the same rules as the coach card;
  - the last 5 finished games (date, opponent, result, accuracy if reviewed);
  - their homework;
  - "+ {nickname} को होमवर्क दीजिए".
- **Where the numbers come from:**
  - The coach does not read the student's whole saved state.
  - The student's app writes a small **summary row** (`student_stats`) whenever it syncs. It holds the per-day counts for the last 7 days, the ratings, the phase shares, the repeated mistake id, the last 5 games' lines, and `last_active`.
  - Row-level security lets the coach of the student's class read that row and nothing else of theirs.
  - The summary is built by a pure function from `AppState`, sharing code with the coach card.
- **Live:** (per-student channels, my call from the builder check, so classmates never receive each other's data)
  - While a profile is in a class and the app is in the foreground, it joins **its own** private Realtime channel `live:{profile_id}`. Presence there carries the activity line.
  - Only the profile's owner may write to that channel, and only the owner of the profile's class may read it.
  - The coach's class screen joins every member's channel to read presence.
  - On every move it broadcasts `{profile_id, fen, last move, activity, slips so far}`. Broadcast messages are not stored.
  - The coach's class screen listens to presence. The live screen listens to broadcasts for one student and draws the board read-only with the app's own board, with no input.
  - The live screen shows: the board, "आख़िरी चाल: …", "अब तक {n} गलती (चाल …)", the opponent, the move number, and the student's colour.
  - Leaving the app (`visibilitychange` hidden, or Android pause) leaves presence.
  - Nothing live is shown for a game against a friend on the same phone: only "दोस्त से गेम" (my call, because the friend did not agree).

### 7. Homework

- **Giving homework:** a sheet with four parts:
  - **To whom:** "पूरी क्लास" or one or more students.
  - **What:**
    - "सबक" (pick a lesson);
    - "पहेलियाँ" (pick a theme and a count: 5, 10 or 20);
    - "कोच से गेम" (one game against the coach at a level).
  - **Due:** "कल", "शुक्रवार" (the next Friday), or "अगले हफ़्ते" (7 days).
  - "होमवर्क भेजें".
- **The student:**
  - On sync, the app fetches open homework for the profile and shows each at the top of "आज": "कोच का होमवर्क · {what} · {coach} ने दिया · {due} तक · {done}/{total}", with "होमवर्क शुरू करें" / "जारी रखें".
  - Starting it opens the lesson, a puzzle set of that theme, or a coach game.
  - Progress counts:
    - lesson: done when it gets stars;
    - puzzles: solved puzzles of that theme since the homework was given;
    - game: one finished game against the coach.
  - Progress is written to `homework_progress`.
  - The existing local homework from a finished class (`hw` in `AppState`) stays. Coach homework is shown above it.
- **The coach's "होमवर्क" chip:**
  - each homework shows "{a} पूरा · {b} चल रहा · {c} शुरू नहीं", with the students under it;
  - "याद दिलाएँ" on a student who has not started writes a `nudges` row. The student's next "आज" shows "{coach} ने याद दिलाया: {what}" once.
- **Counting** (my call, from the builder check):
  - Only work done after the homework was given counts. A lesson that already has stars must be finished again; a replay counts.
  - A student who joins later gets the class's whole-class homework that is still open.
- Homework past its due day shows as "देर से" for 7 days, then disappears from the student's "आज". The coach still sees it in the list.

### 8. Data (Supabase, project in the Mumbai region)

| Table | Columns | Who can read / write (row-level security) |
|---|---|---|
| `consents` | user_id, kind, version, accepted_at | own rows |
| `profiles` | id (the phone's profile id), owner (auth user), nickname, avatar, state jsonb, updated_at | owner only |
| `classes` | id, owner, name, coach_name, code unique, created_at, archived | owner writes; **anyone, logged in or not**, can look up one class by exact code through an RPC (`class_by_code`) that returns only name and coach_name (my call: the invite card needs them before login; a code is 1 of about 33 million, and the names are not private) |
| `members` | class_id, profile_id, joined_at | the profile's owner (join, leave); the class owner (read, remove) |
| `student_stats` | profile_id, summary jsonb, updated_at | the profile's owner writes; the owner of the profile's class reads |
| `homework` | id, class_id, profile_id null (whole class), kind, target, count, due_day, created_at | the class owner writes; members of the class read theirs |
| `homework_progress` | homework_id, profile_id, done, total, updated_at | the profile's owner writes; the class owner reads |
| `nudges` | id, homework_id, profile_id, created_at, seen | the class owner creates; the profile's owner reads and marks seen |

- **Realtime:** the channels `live:{profile_id}` are private. The authorization policy lets the profile's owner send, and lets the owner of the profile's class receive. Classmates get nothing.
- **Edge Function `delete-account`:** uses the service key, which lives only in Supabase's secrets.
- **Keys:** `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` come from build settings. They are safe to be public with row-level security. For Pages, they go into the CI workflow's env from GitHub repository variables.
- **Migrations:** live as SQL files in `supabase/migrations/` in this repo, applied with the Supabase MCP tool after the owner's yes.

### 9. Code shape

- `src/cloud/Cloud.ts`: the interface the app uses:
  - auth state, `signInGoogle`, `sendCode`, `verifyCode`, `signOut`, `deleteAccount`;
  - `pushProfile`, `pullProfiles`;
  - class calls, homework calls;
  - `live` publish and subscribe.
- `src/cloud/supabase.ts`: the only file that imports `@supabase/supabase-js`. It is loaded lazily.
- `src/cloud/fake.ts`: an in-memory fake for unit and e2e tests. e2e turns it on with a test-only flag, the same way e2e fakes voice today.
- Pure code, unit-tested:
  - `src/core/summary.ts` (the summary from `AppState`);
  - `src/core/homework.ts` (progress counting, due labels);
  - `src/core/sync.ts` (which profile wins, which profiles may upload).
- **Row-level security tests:** `supabase/tests/rls.test.ts`, run by hand (`npm run rls`) against the real project with two throwaway test users. Its service key is read from a local `.env.rls` that is git-ignored and never committed. The run is recorded in the plan's ledger.

### 10. Text

- All new strings go under `ui.account.*`, `ui.klass2.*` (the online class; `ui.klass.*` is the existing browser-only class) and `ui.homework.*`, in both `hi.json` and `en.json`. They are as written above.
- The privacy notice text has a version (`ui.account.terms.v`) stored with the consent.

### 11. Docs

- PRD:
  - 6.8 gets the account card;
  - new 6.12 "Account and the coach's class";
  - 11.1 changes the "nothing leaves the device" line;
  - new 11.3 for these tables;
  - 12 notes adult-only login;
  - 14 notes that this was moved forward by the owner.
- AGENTS.md: the line under Constraints.
- LICENCES.md: `@supabase/supabase-js` (MIT) and its dependencies, checked with `npm run licences`.

## What only the owner can do (needed before it works for real)

1. **Say yes** to creating the Supabase project (free) in the connected account, and to installing `@supabase/supabase-js`.
2. **Google login:** make an OAuth client in Google Cloud Console (free). I will give exact steps. Until then, only email code login works.
3. **Email codes:** Supabase's built-in email sends only to the project's own team addresses, at a few an hour. Codes to anyone need an email sender (SMTP). Brevo's free plan (300 a day, sends from a verified Gmail address, no domain needed) is my suggestion. The owner makes the Brevo account; I will give the steps. Until then, email login works only for the owner's own address, which is enough for testing.
4. Add the two public keys as GitHub repository variables, so the Pages site has login.

## Left to the builder

- Exact layout within the storyboard, the debounce timings, and the error wording in i18n.
- How the fake Cloud is switched on in e2e.
- Whether the live board reuses `Board` with a read-only prop or a light copy, as long as there is no input and it shares the piece set.
