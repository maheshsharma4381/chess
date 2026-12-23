# Chess Coach: professional app, profiles, rating, light 3D board, parent login

Date: 2026-12-23. Owner decisions from the conversation of that date. Builds on the finished Phases 0 to 4 (see `docs/plans/`).

## Why

The owner tried the app. The home screen has about 50 buttons (header, four tiles, and all 40 lessons on one page), and it confuses. The owner wants the app to feel like a professional chess app at the level of chess.com, "or better". The app should keep its own look (walnut, maple, gold) and brand: no copying chess.com's design, name or colours. It should also have profiles, a rating that grows even from playing the coach, a light 3D board, and a parent login. Being better for children means a Hindi coach who speaks, no strangers and no chat.

## Goals

1. Navigation and look that feel like a professional app: a bottom tab bar, a calm home screen, and a profile.
2. Profiles on one phone (brothers and sisters), each with its own progress.
3. A game rating that moves after games against the coach, with fewer points when the coach helped. A separate puzzle rating, which already exists.
4. Levels and badges, so lessons also show progress.
5. A light 3D board (tilted, pieces standing) as the default. The flat board stays available in Settings.
6. Two children can play each other on the same phone.
7. Part 2: parent login (Google or email link), progress saved online, and a report for the parent.
8. Part 3, later and with its own design: friend games by code, with no chat.

## Non-goals

- Games against strangers, chat, friend lists, photos, real names.
- Full 3D (3D engine, rotating camera).
- Ads, paid features, analytics (AGENTS rule).
- Any change to how the coach judges moves, explains, or talks (Phase 2 work stays as it is).

## Anti-goals (would be a failure even if it works)

- The board screen gets cluttered. PRD 6.3 still holds: only the board, with tools only while listening.
- A child's data leaves the phone without a parent's login and consent.
- A rating that punishes children: leaving a game half way never costs points.
- Slower on a 3 GB phone: drag must stay smooth on the tilted board.
- A look that could be mistaken for chess.com.

## Order of work (owner agreed)

- **Part 1, no internet:** tabs, home, profiles, rating, levels, badges, light 3D board, same-phone friend games.
- **Part 2:** parent login, online saving, report (Supabase).
- **Part 3, later:** friend games by code. Not designed here.

## Approaches considered

| Question | Options | Chosen, and why |
|---|---|---|
| Login and online data | Supabase · Firebase · own server | **Supabase**. Already the PRD's choice, free to start, Google and email login built in, row-level security so each parent sees only their own children, and "realtime" for Part 3. Firebase's rules are harder to audit. An own server costs money monthly and needs upkeep. |
| New look | Rework the current React screens · adopt a UI kit (Ionic) | **Rework current screens**. Keeps the working board, coach and tests, and the wooden look. A kit means redoing every screen, more weight, and a generic look. |
| Light 3D | CSS perspective on the existing board · three.js | **CSS perspective**. Light, smooth on cheap phones, no new dependency. three.js is overkill for a tilt. |
| Board look default | flat · light 3D · full 3D | **Light 3D by default, flat in Settings** (owner's final choice). |
| Online play | strangers now · same phone now, codes later, strangers maybe never | **Same phone now, codes after login, no strangers** (owner agreed). Safety is the selling point to parents. Cost and the PRD's sell-first rule also point this way. |

## Part 1 in detail

### Navigation

A bottom tab bar on every screen except the board screen, which stays board-only:

| Tab | What it holds |
|---|---|
| होम (Home) | Greeting with the profile's nickname, streak, rating chip; today's lesson card with one big Start; "continue game" if one is saved; today's puzzle (one puzzle near the puzzle rating, from a theme chosen by the day); "My mistakes" when some are due. Nothing else. |
| सीखो (Learn) | The learning path (40 lessons, grouped by stage, with stars), and Openings explorer as a section or entry here. |
| खेलो (Play) | Play the coach (new game; continue), choose coach strength here (moved from Settings, still also in Settings), "दोस्त के साथ खेलो" (same phone), "My mistakes". |
| पहेली (Puzzles) | Puzzle rating, solved count, the 10 themes. |
| प्रोफ़ाइल (Profile) | Avatar and nickname, game rating with a small graph, puzzle rating, level, badges, the weekly report (the current Progress screen content), switch or add profile, Settings, and (Part 2) parent login. |

- The current header (brand, Progress, Settings) goes away. Progress becomes part of Profile. Settings opens from Profile.
- Back on Android: from a tab other than Home, it goes to Home. From Home, the app closes. From the board, it goes back to the tab it came from.
- The result screen keeps its job and adds the rating change, for example "+14 रेटिंग (मदद ली, इसलिए थोड़े कम)".

### Profiles

- Up to 4 profiles on one phone. Each has an id, a nickname (up to 12 characters), and an avatar: one of the chess piece icons, in one of a few colours.
- The add-profile screen suggests fun names and says "असली नाम की जगह कोई मज़ेदार नाम रखो" (use a fun name instead of your real name). No photo, age or other details.
- Each profile has its own full `AppState`: progress, settings, rating and badges. Siblings can differ in language and level.
- First open: the existing welcome flow, then "आपका नाम क्या रखें?" (nickname and avatar), then the first lesson.
- Migration: an existing single saved state becomes the first profile, called "खिलाड़ी 1" (Player 1), with nothing lost.
- Storage: IndexedDB as now, with one record for the profile list and current id, and one state record per profile.
- Profile ids are random UUIDs, so the same id works on the phone and online. (my call)
- A profile can be renamed or deleted from Profile, with a confirmation. Deleting a profile while logged in also deletes it online. The phone keeps a small deletion marker, so the next sync does not bring the profile back. (my call)

### Game rating (owner decisions)

- Each coach strength has a fixed rating: आसान (Easy) 600, ठीक ठाक (Medium) 900, मुश्किल (Hard) 1200, पूरी ताकत (Full strength) 1600. When the coach's strength changes during a game (PRD 8.8 level shift, or the child saying "harder" or "easier"), a win or a draw is rated against the weakest strength used at any point in that game, and a win counts for that strength. A loss is rated against the weakest level the child chose (by "easier", "harder" or the strength picker), ignoring the coach's automatic eases, so a coach that eased itself never makes a loss cost more. Only the child-chosen level is saved with the game; an automatic ease counts only for the current sitting and is never stored (PRD 8.8). (my call, revised 2026-12-23: rating at the end-of-game strength let a child say "harder" just before mate and get an unearned rating and badges; revised again 2026-12-23 after the final review: the automatic ease must not be saved, and must not make a struggling child lose more points)
- Starting rating comes from the welcome answer: new 400, knows the moves 600, plays often 800, plays well (expert) 1000.
- **Expert option (owner's decision, 2026-12-23):** the welcome question "How much do you play?" gets a fourth answer, "मैं अच्छा खेलता हूँ" (I play well). It starts the lessons at the endgame stage, sets coach strength to Full, talk to less, and turns "बिना मदद खेलो" on, so the coach does not stop mistakes and shows them on the result screen. All of these can be changed later.
- Elo update after a finished game: win 1, draw 0.5, loss 0. K = 40 for the first 20 rated games, then 24 (my call).
- **Help lowers gains (owner's decision: "थोड़ा कम बढ़े").** Count help events in the game: each coach take-back after a slip, each hint asked for, each take-back the child asked for. A gain is multiplied by max(0.4, 1 − 0.1 × helps). Losses are not changed. The exact numbers are my call; the owner only asked for "a little less".
- The coach's own stop after a big mistake (free games stop the child and let them try again) counts as half a help. Hints and take-backs the child asks for count as one help each. (owner's decision)
- **"बिना मदद खेलो" (play without help)**: a switch on the Play tab for coach games. With it on, the coach does not stop mistakes, hints are off, and gains are not reduced. The coach still explains mistakes on the result screen. (owner's decision)
- Rated games: only free games against the coach that started from the normal start position, including resumed ones. Not rated: lessons, "play on from here", openings "play from here", My mistakes, puzzles, same-phone friend games.
- A game left half way is neither rated nor penalised.
- The rating never goes below 100. Keep the last 60 rating points, each with its date, for the graph.

### Puzzle rating

Already built (Elo, K = 32, PRD 6.6). It is now shown on the Puzzles tab and in Profile.

### Levels and badges

- XP (points) from: each new star in a lesson, each puzzle solved, each finished game (more for a win), and each mistake fixed. The level grows with XP and should feel fast at first and slower later. The builder sets the exact numbers.
- Badges (first set, about 12): first lesson; all basics; all openings; all middlegame; all endgame; first win against the coach; win against Medium, Hard and Full strength; 10 and 100 puzzles solved; a 7-day streak; 10 mistakes fixed.
- Badge art is simple SVG made in the project (no new image licences). A badge unlock shows once on the result screen, and the coach may say one short line.

### Light 3D board

- On the board screen, the board is tilted back with CSS perspective (about 25 to 30 degrees) and the pieces stand up. Captions and the text box stay readable under the board.
- Taps and drags must land on the right square on the tilted board, using the browser's own hit testing. Drop squares come from the element under the finger, not from rectangle maths.
- Keyboard, screen reader labels, arrows, the coloured edge, and move animation all keep working.
- Settings: "बोर्ड: 3D / सीधा" (board: 3D or flat), 3D by default. Small boards (home, results, openings) stay flat.
- Must stay smooth (60 fps drag) on a 3 GB phone and work at 360 px width.

### Same-phone friend games

- On the Play tab, "दोस्त के साथ खेलो" (play with a friend). Two people take turns on one phone, with no engine.
- A start choice: "हर चाल के बाद बोर्ड घुमाएँ?" (flip the board after each move?).
- The coach stays quiet during the game and only announces check, mate, draw, and the result. Hints are off. Take-back is allowed. The result is not rated and not counted in skill stats or mistakes.
- The game is not saved half way (my call: these games are short).

### Professional feel (my proposals; the owner can drop any)

- Move, capture and check sounds made with the Web Audio API in code (no sound files, no licence question), on by default, with a switch in Settings.
- Short transitions between tabs, and press feedback on buttons, both respecting reduced motion.
- Large, consistent tap targets, and consistent icons drawn in SVG (no emoji as icons).

## Part 2 in detail: parent login

- **Off until the lawyer approves (owner's decision).** Login and sync are built and tested, but a build switch keeps the login entry hidden in every build given to academies or parents. Only test builds show it, and they are used only with the owner's own family data. The switch is turned on only after a lawyer approves the consent method in writing. The consent screen and `consents` table are kept separate from sync, so a stronger method the lawyer may ask for (for example a parent check beyond Google or email) can replace the screen without changing sync.
- Login is optional. The app works fully without it, as now.
- Only a parent logs in, with Google or an email link (no password, no SMS, because SMS costs money). The login entry is in Profile: "माता-पिता: प्रोग्रेस सुरक्षित रखें" (parents: keep progress safe).
- Before login: a consent screen. The parent confirms they are the parent or guardian, then a short privacy notice: what is saved, where, and how to delete it. The consent version and time are stored.
- Saved online per profile: id, nickname, avatar, the full progress state, and the last update time. Never saved or sent: anything from the PRD 8.8 manner signals (they are not in the state now and must stay out), voice, or the parent's other data beyond the login email.
- Supabase project: a **new** project in the Mumbai region (closest to the users), in the Supabase account connected to this workspace. It is created only when Part 2 starts, and only after the owner says yes at that time. The old chess project (`qmfcfxejneqoafiagqsm`, from the old app's `.env`) is not in that account. The owner deletes it from whichever account holds it, after checking that nothing there is needed. The old keys are never used. (owner's decision: "pehle ka delete karke new banao")
- Tables:
  - `child_profiles`: id (the local profile id), parent_id (the auth user), nickname, avatar, state (JSON), updated_at.
  - `consents`: parent_id, version, accepted_at.

  Row-level security: a parent can read and write only rows where parent_id is their own id.
- Each phone profile remembers which parent account it belongs to (none until it is first saved). A profile that belongs to another account is never uploaded. (my call, so that on a shared or second-hand phone one family's children never go into another parent's account)
- At the first login on a phone, the parent sees the phone's unsaved profiles with ticks and chooses which ones are theirs to save. If saving would mean more than 4 profiles on the phone, the parent picks which ones stay on this phone. Nothing is deleted online. (my call)
- At logout, the parent is asked whether the children's profiles stay on this phone. They stay by default. (my call)
- If the server can't be reached (no internet, or a paused free project), the app carries on offline and shows a small "बाद में सेव होगा" (will save later) note in Profile, never an error on play screens. (my call)
- Sync: on login, profiles on the phone but not online go up, and profiles online but not on the phone come down. When both exist, the newer one wins as a whole profile (my call). Sync runs on app open, after login, and a little after each save. The app works offline and syncs later.
- Logout keeps the phone's data. "मेरा अकाउंट और सारा डेटा मिटाओ" (delete my account and all data) deletes the online rows and the login account, through a Supabase server function. The service key lives only there and never in the app.
- Report: Profile shows the weekly report (days played, lessons, games, mistakes fixed, strong and weak parts, rating graph, puzzle rating) on any phone where the parent is logged in. The existing copy and WhatsApp buttons stay.
- Keys: the Supabase URL and public anon key go in the app through build settings. With row-level security they are safe to be public. Without them, for example in CI, the login entry is hidden.
- A lawyer reviews login, consent and deletion before launch (India's DPDP Act, children's data).

## Relation to the PRD's Phase 5 (academies)

The parent model here is the base. Phase 5 academies, coaches, student codes and AI consent are not designed here. To let them attach later without moving families' data: profile ids are UUIDs, the `consents` table has a `kind` column (only `cloud_save` for now), and the state JSON keeps the same shape as the phone's state. When Phase 5 is designed, it links academies and students to these profiles. It does not replace them. (my call)

## Plan changes to record

The owner moved parent login before the "stop and sell" gate. Update `docs/PRD.md` (phases) and `AGENTS.md` ("Phases 1 to 4 store data only on the device" becomes "data leaves the device only after a parent logs in and consents"). Keep the rest of AGENTS.md: no AI before Phase 5, no child names or contact details, no ads or analytics.

## Constraints

- AGENTS.md rules apply: all text in `src/content/i18n/` in Hindi and English, spoken Hindi polite and short, licences checked and recorded, engine calls only through `Engine`, voice only through `Voice` and `Listener`, no secrets committed.
- PRD 13: first web load under 1 MB before the engine, feedback under 1 s, 60 fps drag on a 3 GB phone, keyboard and screen reader use, 4.5:1 contrast, works from 360 px.
- Existing tests must keep passing. The board screen e2e checks (only the board, tools only while listening) stay.

## Left to the builder

- Exact XP numbers and level curve, badge artwork, sound design, the tilt angle within 25 to 30 degrees, colours and spacing within the current palette.
- How to persist the game-level help count, and the rated flag of a saved game.
- How Google login works inside the Android app (in-app browser plus deep link, or a native plugin), within the licence rules.
- How to test the security rules (a local Supabase, or a Supabase test branch).
