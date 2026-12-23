# Professional app, Part 1: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn Chess Coach into a calm, tabbed, professional app with local profiles, a game rating, levels and badges, a light 3D board, same-phone friend games and move sounds. All of it works without internet.

**Architecture:**
- Pure rules (rating, XP, badges, navigation) go in small modules under `src/core/` and `src/ui/nav.ts`, each with Vitest tests.
- `Session` (`src/play/session.ts`) counts help, rates finished coach games, hands out rewards and gains a `friend` mode.
- The store becomes a profile store on the same IndexedDB key-value database, and moves the existing single state into the first profile.
- UI: the screens get a bottom tab bar. Home is cut down, and the learning path moves to a Learn tab. Play and Profile tabs are added. The board screen gets a CSS perspective tilt that can be switched off in Settings.

**Tech stack:** Vite 8, React 19, TypeScript strict, chess.js, Vitest (`fake-indexeddb` for the store), Playwright, CSS only (no new dependency).

**Spec:** `docs/superpowers/specs/2026-12-23-pro-app-design.md` (Part 1). Part 2 (login) is not in this plan.

**Branch:** work on a new branch `pro-app-part1` in `d:\chess\chess-coach`. Commit after every task. Do not push or merge without asking the owner.

## Global constraints

- AGENTS.md rules hold. All visible text goes in `src/content/i18n/hi.json` and `en.json` (coach speech in `coach.hi.json` and `coach.en.json`), with the same keys in both (`src/content/i18n/i18n.test.ts` enforces this). Hindi is in Devanagari and polite. The coach says at most two sentences at a time.
- No new dependency, image, sound or data file. Icons, badge art and sounds are made in code (inline SVG, the existing piece sprites, the Web Audio API).
- Engine calls go only through `Engine`, and voice only through `Voice` and `Listener`.
- The board screen shows only the board (PRD 6.3): no tab bar there, and tools appear only while listening or typing.
- PRD 13:
  - Feedback within 1 s.
  - Smooth drag at 60 fps on a 3 GB phone.
  - Works from 360 px width with no sideways scroll.
  - Contrast 4.5:1.
  - Keyboard and screen reader use keep working.
  - `prefers-reduced-motion` turns animation off.
- Nothing leaves the device in Part 1.
- Exact values from the spec:

| What | Value |
|---|---|
| Coach ratings | Easy 600, Medium 900, Hard 1200, Full 1600 |
| Starting rating (from the welcome answer) | 400, 600, 800, 1000 (the 4th answer is expert) |
| K factor | 40 for the first 20 rated games, then 24 |
| Help factor | max(0.4, 1 − 0.1 × helps). Gains only; losses unchanged. |
| Help count | the coach's own stop = 0.5; each hint or take-back = 1 |
| Rating floor | 100 |
| Rating history kept | last 60 points |
| Profiles on one phone | at most 4 |
| Nickname | at most 12 characters |
| Tilt | 25 to 30 degrees (use 28) |

- Fixed copy from the spec:
  - Tab names: होम, सीखो, खेलो, पहेली, प्रोफ़ाइल.
  - "दोस्त के साथ खेलो"; "हर चाल के बाद बोर्ड घुमाएँ?"; "बिना मदद खेलो".
  - "आपका नाम क्या रखें?"; "असली नाम की जगह कोई मज़ेदार नाम रखो"; "खिलाड़ी {n}".
  - Rating line: "+{n} रेटिंग (मदद ली, इसलिए थोड़े कम)".
  - Board setting: "बोर्ड: 3D / सीधा".
- Values the spec left to the builder, fixed here:
  - XP: each new lesson star 10, puzzle solved 5, finished coach game 10, plus 20 for a win, each mistake fixed 5.
  - Level L starts at 25·L·(L−1) XP, so levels start at 0, 50, 150, 300, 500 and so on.

## Review focus

The tests for these live in the named tasks:

1. **Upgrade from the current app:** a phone with one saved state and a half-played game opens with everything kept: lessons, streak, puzzles and the "continue game" card. The old saved game resumes as an unrated game, with no crash. *(Task 5 store test, Task 3 session test)*
2. **Dragging on the tilted board** drops on the square under the finger, including the edge ranks. A drop outside the board makes no move. *(Task 8 e2e)*
3. **Switching profiles** never mixes state: each profile keeps its own saved game, language and rating, and an active session stops. *(Task 7 e2e)*
4. **Deleting the current profile, or the only one,** lands on another profile or on the welcome flow, never a blank screen. *(Task 7 unit test on `afterDelete`, plus e2e)*
5. **360 px phones with the tab bar:** nothing scrolls sideways, and the last item on every tab can be scrolled clear of the tab bar. *(Task 6 e2e)*

---

### Task 1: Game rating rules

**Files:**
- Create: `src/core/rating.ts`, `src/core/rating.test.ts`
- Modify: `src/core/types.ts`, `src/core/srs.ts` (`fresh`, `restore`), `src/core/srs.test.ts`

**Interfaces:**
- Produces:
  - In `types.ts`:
    - `interface GameRating { value: number; games: number; history: { d: number; r: number }[] }`
    - `Settings` gains `board3d: boolean; sounds: boolean; noHelp: boolean`.
    - `AppState` gains `rating: GameRating; xp: number; badges: Record<string, number>; wins: number[]`. `wins` holds four counts, indexed by coach strength 0..3.
    - `SavedGame` gains `rated?: boolean; helps?: number; noHelp?: boolean`.
  - In `rating.ts`:
    - `COACH_RATING = [600, 900, 1200, 1600]`
    - `START_RATING = [400, 600, 800, 1000]`
    - `helpFactor(helps: number): number`
    - `interface RatingChange { value: number; delta: number; helped: boolean }`
    - `rateGame(r: GameRating, opp: number, score: 0 | 0.5 | 1, helps: number, d: number): RatingChange`. It changes `r` in place.
  - `fresh()` defaults:
    - `rating: { value: 400, games: 0, history: [] }`, `xp: 0`, `badges: {}`, `wins: [0, 0, 0, 0]`
    - `board3d: true`, `sounds: true`, `noHelp: false`
  - `restore()` deep-merges `rating`, and fills a missing `wins` with `[0, 0, 0, 0]`.

- [ ] **Step 1: Write the failing tests** in `src/core/rating.test.ts`:

```ts
test('equal ratings, a win with no help gains K/2', () => {
  const r = { value: 900, games: 0, history: [] };
  expect(rateGame(r, 900, 1, 0, 5)).toEqual({ value: 920, delta: 20, helped: false });
  expect(r).toMatchObject({ value: 920, games: 1, history: [{ d: 5, r: 920 }] });
});
test('K is 24 after 20 rated games', () => {
  const r = { value: 900, games: 20, history: [] };
  expect(rateGame(r, 900, 1, 0, 1).delta).toBe(12);
});
test('help lowers gains but never below 40%, and never changes losses', () => {
  expect(helpFactor(0)).toBe(1); expect(helpFactor(2.5)).toBeCloseTo(0.75); expect(helpFactor(9)).toBe(0.4);
  const a = { value: 900, games: 0, history: [] };
  expect(rateGame(a, 900, 1, 3, 1)).toEqual({ value: 914, delta: 14, helped: true });
  const b = { value: 900, games: 0, history: [] };
  expect(rateGame(b, 900, 0, 6, 1).delta).toBe(-20);
});
test('a draw against a stronger coach still gains; rating floor is 100', () => {
  expect(rateGame({ value: 600, games: 0, history: [] }, 1200, 0.5, 0, 1).delta).toBeGreaterThan(0);
  const low = { value: 110, games: 0, history: [] };
  expect(rateGame(low, 600, 0, 0, 1).value).toBe(100);
});
test('history keeps the last 60 points', () => {
  const r = { value: 900, games: 0, history: [] };
  for (let i = 0; i < 70; i++) rateGame(r, 900, 0.5, 0, i);
  expect(r.history).toHaveLength(60); expect(r.history[0]!.d).toBe(10);
});
```

  Add to `srs.test.ts`:
  - `restore({ ready: true, rating: { value: 700 } })` gives `rating` equal to `{ value: 700, games: 0, history: [] }`, `wins` equal to `[0, 0, 0, 0]` and `board3d === true`.

- [ ] **Step 2: Run** `npx vitest run src/core/rating.test.ts src/core/srs.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `rating.ts` and the type and default changes.
  - Expected score is `1 / (1 + 10 ** ((opp - value) / 400))`.
  - `delta = round(K × (score − E) × (gain > 0 ? helpFactor : 1))`.
  - The new value is `max(100, value + delta)`, and the reported delta is the new value minus the old one.
  - `helped` is true when the gain was cut (`gain > 0 && helpFactor(helps) < 1`).
- [ ] **Step 4: Run** `npm test` and `npm run typecheck`. Expected: all pass. Fix any test that builds an `AppState` by hand.
- [ ] **Step 5: Commit** `feat(core): game rating with fewer points after help`.

### Task 2: XP, levels and badges

**Files:**
- Create: `src/core/rewards.ts`, `src/core/rewards.test.ts`
- Modify: `src/content/i18n/hi.json`, `en.json` (top-level `badges` object)

**Interfaces:**
- Consumes:
  - `AppState` from Task 1.
  - `streak`, `today` from `srs.ts`.
  - `lessonsIn`, `STAGES` from `lessons.ts`.
- Produces:
  - `XP = { star: 10, puzzle: 5, game: 10, win: 20, fixed: 5 }`
  - `levelOf(xp: number): { level: number; from: number; to: number }`
  - `BADGE_IDS: string[]`, in this order: `firstLesson, basics, opening, middlegame, endgame, firstWin, beatMedium, beatHard, beatFull, puzzles10, puzzles100, streak7, fixed10`
  - `newBadges(s: AppState, d?: number): string[]`. It adds each newly earned id to `s.badges` (id → day earned) and returns the new ids.
  - i18n `badges.<id>.name` and `badges.<id>.how` in both languages.

- [ ] **Step 1: Write the failing tests:**

```ts
test('levels start at 0, 50, 150, 300', () => {
  expect(levelOf(0)).toEqual({ level: 1, from: 0, to: 50 });
  expect(levelOf(49).level).toBe(1); expect(levelOf(50)).toEqual({ level: 2, from: 50, to: 150 });
  expect(levelOf(300).level).toBe(4);
});
test('badges are earned once', () => {
  const s = fresh(); s.done.rook = 3;
  expect(newBadges(s, 7)).toEqual(['firstLesson']);
  expect(s.badges.firstLesson).toBe(7);
  expect(newBadges(s, 8)).toEqual([]);
});
test('beating Full strength also earns the Medium and Hard badges', () => {
  const s = fresh(); s.wins = [0, 0, 0, 1];
  expect(newBadges(s)).toEqual(['firstWin', 'beatMedium', 'beatHard', 'beatFull']);
});
test('puzzles, streak and fixed counts', () => {
  const s = fresh(); s.puzzles.solved = 10;
  for (let d = 1; d <= 7; d++) s.log[d] = { lessons: 0, games: 0, fixed: 2, moves: 0 };
  expect(newBadges(s, 7)).toEqual(expect.arrayContaining(['puzzles10', 'streak7', 'fixed10']));
});
test('every badge has a name and a how in both languages', () => {
  for (const id of BADGE_IDS) for (const l of ['hi', 'en'] as const) {
    expect(t(l, `badges.${id}.name`)).not.toBe(`badges.${id}.name`);
    expect(t(l, `badges.${id}.how`)).not.toBe(`badges.${id}.how`);
  }
});
```

- [ ] **Step 2: Run** `npx vitest run src/core/rewards.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Each badge rule:
  - `firstLesson`: at least one lesson in `done`.
  - The four stage badges: every lesson in that stage is done.
  - `firstWin`: the sum of `wins` is at least 1.
  - `beatMedium`: the sum of `wins[1..3]` is at least 1.
  - `beatHard`: the sum of `wins[2..3]` is at least 1.
  - `beatFull`: `wins[3]` is at least 1.
  - `puzzles10` and `puzzles100`: `puzzles.solved` is at least 10 or 100.
  - `streak7`: `streak(s, d)` is at least 7.
  - `fixed10`: the sum of `log[*].fixed` is at least 10.
- [ ] **Step 4: Run** `npm test`. Expected: pass, including the i18n key-parity test.
- [ ] **Step 5: Commit** `feat(core): XP levels and badges`.

### Task 3: Session counts help, rates coach games and gives rewards

**Files:**
- Modify: `src/play/session.ts`, `src/play/session.test.ts`, `src/content/i18n/coach.hi.json`, `coach.en.json` (new line `helpOff`)

**Interfaces:**
- Consumes: `rateGame`, `COACH_RATING`, `RatingChange` (Task 1); `XP`, `newBadges` (Task 2).
- Produces:
  - `Result` changes:
    - The game result gains `rating?: RatingChange`.
    - The lesson, game, fix and puzzle results gain `badges?: string[]`.
  - `Session` gains `get canHint(): boolean` and `get canUndo(): boolean`.
  - The saved game (`S.game`) now also stores `rated`, `helps` and `noHelp`.

Rules (from the spec):
- **Rated:** `mode === 'free' && (o.resume ? o.resume.rated === true : !o.fen)`. Old saved games have no flag, so they resume unrated.
- **No-help game:** `mode === 'free' && (o.resume ? !!o.resume.noHelp : !o.fen && S.noHelp)`.
- **Help count:**
  - Starts at `o.resume?.helps ?? 0`. It is not reset by `yourTurn`.
  - +0.5 on every call to `mistake()`.
  - +1 for each `hint()` that gives a hint in free mode.
  - +1 for each `takeBack()` in free mode.
- **No-help game behaviour:**
  - `mistake()` is never called: the move stands, and the moment is still recorded for the result screen.
  - `hint()` and `takeBack()` only say `coach.helpOff`.
  - The idle hint offer is off.
  - In `hear()`, the intents `why`, `plan`, `whatIf`, `threat` and `better`, and the commands `hint` and `back`, say `helpOff`.
  - Helps count as 0 for the rating.
- **At `finish()` of a rated game:**
  - Call `rateGame(S.rating, COACH_RATING[this.strength()], score, helps, today())`.
  - On a win, `S.wins[this.strength()]++`.
- **XP:**
  - Every finished free game: `XP.game`, plus `XP.win` on a win.
  - `complete()`: `XP.star × (new stars − old stars)`.
  - A solved puzzle: `XP.puzzle`.
  - Each first-try fix in fix mode: `XP.fixed`.
- **Badges:** call `newBadges(S)` just before each `done(...)` and put the ids in `badges`.

- [ ] **Step 1: Write the failing tests** in `session.test.ts`. Use the existing `setup()` and `fakeEngine`. Script a mate-in-one or a resign-free short win the same way the existing free-game tests do.
  - In every rating test, set `state.adapt = false`, so a manner level shift cannot change the coach strength.
  - `a rated win against Medium adds rating, a win count and XP`:
    - Set `state.level = 1` and `state.rating.value = 900`.
    - Finish a free game that the learner wins by mate.
    - Expect `results[0]` to match `{ kind: 'game', rating: { delta: 20, helped: false } }`, `state.wins[1] === 1` and `state.xp === 30`.
  - `the coach's stop counts half a help`:
    - Script a blunder in a free game, then the correct move.
    - Expect `state.game!.helps` to be `0.5`.
  - `a hint and a take-back count one each and survive leaving the game`:
    - In a free game, call `hint()`, then `takeBack()` after a move.
    - Expect `state.game!.helps` to be `2`.
    - Call `begin({ mode: 'free', resume: state.game! })`, finish with a win, and expect `rating.helped === true`.
  - `play on from a position is not rated`: `begin({ mode: 'free', fen, side: 'w' })`, win, and expect `results[0].rating` to be undefined and `state.rating.games === 0`.
  - `an old saved game without a rated flag resumes unrated`: resume `{ pgn: '1. e4 e5', side: 'w' }`, and expect no `rating` on the result.
  - `no-help game: a blunder is not taken back, hint is refused, full gains`:
    - Set `state.noHelp = true`.
    - Blunder: expect the move to stay on the board (`s.fen` changed and it is the coach's turn).
    - Expect `s.canHint === false`, and that `hint()` says the `helpOff` line.
    - Expect the finished game to give `helped === false`.
  - `a lesson's first three stars give 30 XP and the firstLesson badge`: the rook lesson, as in the existing test. Expect `state.xp === 30` and `results[0].badges` to contain `'firstLesson'`.
- [ ] **Step 2: Run** `npx vitest run src/play/session.test.ts`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement** in `session.ts`:
  - Fields `private helps = 0; private rated = false; private noHelpGame = false;`, set in `begin()`.
  - Extend the `yourTurn()` save to `{ pgn, side, fen, rated, helps, noHelp }`.
  - Add the `helpOff` coach line in both languages.
- [ ] **Step 4: Run** `npm test`. Expected: all pass, including the existing session tests.
- [ ] **Step 5: Commit** `feat(play): rate coach games, count help, no-help games, XP and badges`.

### Task 4: Same-phone friend games, board orientation and move sounds marker

**Files:**
- Modify: `src/play/session.ts`, `src/play/session.test.ts`, `coach.hi.json`, `coach.en.json` (lines `check`, `friendWin` with `{side}`)

**Interfaces:**
- Produces:
  - `Mode` gains `'friend'`, and `Options` gains `flip?: boolean`.
  - `Result` gains `{ kind: 'friend'; winner: Color | null; fen: string }`.
  - `Session.view: Color`: the board orientation. The board screen uses it in place of `side`.
  - `Session.sound: { n: number; kind: 'move' | 'capture' | 'check' }`. It is bumped on every move made on the board by either side.

Rules:
- **Friend mode:**
  - No engine call at all (`prep` gives `pre = null`; no `reply`).
  - `side` follows the side to move. `view` is `'w'`, or follows `side` when `flip` is on.
  - No `S.game` save, no `countMove`, no log, no XP, no rating, no greeting.
  - The coach speaks only: `check` after a checking move, and at the end `friendWin` (side name), `draw` or `stalemate`.
  - `takeBack()` undoes one ply. `canHint` is false and `canUndo` is true.
  - `hear()` treats the help intents as in Task 3 (`helpOff`).
- **In all other modes,** `view === side`.
- **`sound`:** set it through one private `mark(m: Move)` that also sets `last`. Use it everywhere the code now sets `this.last = [m.from, m.to]` from a real move.
  - `kind` is `check` when the move gives check, otherwise `capture` when it captured, otherwise `move`.

- [ ] **Step 1: Write the failing tests:**
  - `friend mode: both sides move, the engine is never called, mate is announced`:
    - Play `f2f3 e7e5 g2g4 d8h4`.
    - Expect `engine.calls.length === 0` and `results[0]` to equal `{ kind: 'friend', winner: 'b', fen: expect.any(String) }`.
    - Expect `said` to contain the `friendWin` line, and `state.log` to be empty.
  - `friend mode with flip turns the board for the side to move`: after `e2e4`, expect `s.view === 'b'`. Without `flip`, expect `s.view === 'w'`.
  - `friend take-back undoes one move`: after `e2e4 e7e5`, `takeBack()`; expect the side to move to be `'b'`.
  - `sound marker`: after a capture, `s.sound.kind === 'capture'`. After a check, `'check'`. `n` goes up by one per move.
- [ ] **Step 2: Run** `npx vitest run src/play/session.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Handle the friend move right after `g.move` in `play()`, the way puzzles are handled. Add a separate `friendDone()`.
- [ ] **Step 4: Run** `npm test`. Expected: pass.
- [ ] **Step 5: Commit** `feat(play): same-phone friend games, board view and sound marker`.

### Task 5: Profile store with migration

**Files:**
- Modify: `src/data/store.ts`, `src/data/store.test.ts`, `src/ui/App.tsx` (only enough to use the new store with the current profile), `e2e/helpers.ts`, `e2e/journey.spec.ts` (the inline IndexedDB write)

**Interfaces:**
- Produces, in `store.ts`:
  - `type AvatarColour = 'gold' | 'red' | 'green' | 'blue' | 'purple' | 'pink'`
  - `interface Avatar { piece: 'k' | 'q' | 'r' | 'b' | 'n' | 'p'; colour: AvatarColour }`
  - `interface Profile { id: string; name: string; avatar: Avatar }`
  - `interface ProfileList { current: string; list: Profile[] }`
  - `MAX_PROFILES = 4`, `NAME_MAX = 12`
  - `interface Store { profiles(): Promise<ProfileList>; saveProfiles(p: ProfileList): Promise<void>; load(id: string): Promise<AppState>; save(id: string, s: AppState): Promise<void>; remove(id: string): Promise<void> }`
  - `newProfile(name: string, avatar?: Avatar): Profile`. It uses `crypto.randomUUID()`; the default avatar is `{ piece: 'n', colour: 'gold' }`.
  - `idbStore(idb?)`, `memoryStore()`.
- Storage: the same IndexedDB database `chess-coach`, object store `kv`, version 1. Keys: `profiles` and `state:<id>`.
- Migration: when `profiles` is missing and the old `state` key exists, do these in this order:
  1. Write `state:<newId>`.
  2. Write `profiles` with one profile named `t(lang, 'ui.player', { n: 1 })`.
  3. Delete `state`.
- With neither key present, `profiles()` returns `{ current: '', list: [] }`.
- e2e: `state(page)` in `helpers.ts` reads the current profile's state.

- [ ] **Step 1: Write the failing tests.** Replace `store.test.ts` and run each test for both `idbStore(new IDBFactory())` and `memoryStore()`:
  - `two profiles keep separate states`: save A with `lang: 'en'` and B with `lang: 'hi'`. Expect each to load back its own, and `remove(A)` to make A load as fresh.
  - `profiles list round-trips`.
  - `an empty store has no profiles`.
  - idb only, `the old single state becomes the first profile, with its saved game`:
    - Put the old `state` key directly with `ready: true`, `done: { rook: 3 }` and `game: { pgn: '1. e4', side: 'w' }`.
    - `profiles()` gives one profile named `'खिलाड़ी 1'`, whose state has `done.rook === 3` and the game.
    - The old key is gone.
- [ ] **Step 2: Run** `npx vitest run src/data/store.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Use one small key-value layer (IndexedDB, with `localStorage` as the fallback, and memory) under `kvStore`.
  - Add the `ui.player` key ("खिलाड़ी {n}" / "Player {n}").
  - In `App.tsx`, on load:
    - Call `profiles()`.
    - If the list is empty, create `newProfile(t(lang, 'ui.player', { n: 1 }))` and save the list.
    - Load `state:<current>`.
    - `save` and `erase` use the current id. `erase` now saves a fresh state for the current profile.
  - Update `e2e/helpers.ts` `state()` and the inline write in `journey.spec.ts` to use `profiles.current`.
- [ ] **Step 4: Run** `npm test`, `npm run typecheck` and `npm run e2e`. Expected: all pass.
- [ ] **Step 5: Commit** `feat(data): profiles in the local store, old progress moved to the first profile`.

### Task 6: Tab bar, routes, back button, and the Home, Learn, Play and Puzzles tabs

**Files:**
- Create:
  - `src/ui/nav.ts`, `src/ui/nav.test.ts`
  - `src/ui/screens/Learn.tsx`, `src/ui/screens/Play.tsx`, `src/ui/screens/Profile.tsx` (first version: report and Settings button)
- Modify:
  - `src/ui/ctx.tsx`, `src/ui/App.tsx`, `src/ui/bits.tsx` (remove `Top`, new `Page` and `Tabs`)
  - `src/ui/screens/Home.tsx`, `Puzzles.tsx`, `Openings.tsx`, `Info.tsx`, `Settings.tsx`, `Result.tsx` (drop `Top`)
  - `src/ui/styles.css`, the i18n files
  - `e2e/*.spec.ts` (navigation)
- Delete: `src/ui/screens/Progress.tsx`. Its content moves to a `Report` component in `Profile.tsx`.

**Interfaces:**
- Produces:
  - `Route = 'welcome' | 'home' | 'learn' | 'play' | 'puzzles' | 'profile' | 'board' | 'result' | 'prefs' | 'licences' | 'privacy' | 'openings'`. `'progress'` is removed; an unknown hash goes to home.
  - In `nav.ts`:
    - `type Tab = 'home' | 'learn' | 'play' | 'puzzles' | 'profile'`
    - `TABS: Tab[]`
    - `tabOf(r: Route): Tab | null`. `openings` maps to learn; `prefs`, `licences` and `privacy` map to profile; `board`, `result` and `welcome` map to null.
    - `backFrom(r: Route, origin: Tab): Route | null`:
      - `home` gives null, which means exit the app.
      - `board` gives `origin`.
      - The other tabs give `home`.
      - `openings` gives `learn`, `prefs` gives `profile`, `licences` and `privacy` give `prefs`, and `result` gives `home`.
  - `Ctx` gains `back(): void` (does what Android back does) and `origin: Tab`. `origin` is the tab the board was opened from. It is set in `start()` from `tabOf(route) ?? origin`.
  - In `bits.tsx`:
    - `Page({ here, children })` renders a back button (`ui.back`) on routes that are not tabs, then `<main id="main" className="page">`, then `<Tabs here={tabOf(here)} />`.
    - `Tabs` is a fixed bottom `<nav aria-label>` with five buttons. Each has an inline SVG icon drawn in the project and a label, and `aria-current="page"` on the active one.

- [ ] **Step 1: Write the failing tests** in `nav.test.ts`:

```ts
test('back: home exits, tabs go home, board returns to its tab', () => {
  expect(backFrom('home', 'home')).toBeNull();
  expect(backFrom('puzzles', 'home')).toBe('home');
  expect(backFrom('board', 'play')).toBe('play');
  expect(backFrom('openings', 'home')).toBe('learn');
  expect(backFrom('licences', 'home')).toBe('prefs');
});
test('sub pages light their parent tab', () => {
  expect(tabOf('prefs')).toBe('profile'); expect(tabOf('openings')).toBe('learn'); expect(tabOf('board')).toBeNull();
});
```

- [ ] **Step 2: Run** `npx vitest run src/ui/nav.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `nav.ts`, then the screens.
  - **Android back and Escape:** both call `back()`. The board's tools button uses `ui.back` ("वापस") and also calls `back()`. Voice "home" (`session.leave`) still goes home.
  - **Home** (spec, "Navigation"):
    - A greeting row: `ui.hello` ("नमस्ते, {name}"), the streak, and a rating chip (`ui.ratingN`).
    - The today's-lesson hero card with Start.
    - The continue-game card (only when `s.game`).
    - The today's-puzzle card: theme `THEMES[today() % THEMES.length]`, loaded on tap with `loadTheme` and `choosePuzzle`, and the `ui.pzOffline` alert on failure.
    - The My-mistakes card (only when some are due).
    - Nothing else.
  - **Learn:** the learning path, moved unchanged from the old Home, with an Openings entry above it.
  - **Play:**
    - Coach game: continue or new game (`start({ mode: 'free' })`).
    - The strength choice (`level`, same buttons as Settings).
    - The "बिना मदद खेलो" switch (`noHelp`, with a one-line note: "पूरे पॉइंट, पर कोच गलती नहीं रोकेगा").
    - "दोस्त के साथ खेलो": the question "हर चाल के बाद बोर्ड घुमाएँ?" as a yes/no segment kept in component state (default no), then Start, which calls `start({ mode: 'friend', flip })`.
    - My mistakes.
  - **Puzzles:** the current screen inside `Page here="puzzles"`.
  - **Profile (first version):** the `Report` (the old Progress content) and a Settings button.
  - **Result:** add a minimal `friend` branch (winner or draw heading, plus होम), so a friend game can already end without an error. Task 8 finishes it.
  - **CSS:**
    - The tab bar is about 64 px tall, plus `env(safe-area-inset-bottom)`.
    - `.page` gets bottom padding, so the last item can be scrolled clear of the bar.
    - The tab buttons override the underline `[aria-current]` style.
    - The tab bar is hidden on the board screen (`body.playing`).
  - **e2e:** update every spec's navigation:
    - The coach game starts from the खेलो tab.
    - Progress becomes the प्रोफ़ाइल tab.
    - Settings is a button in Profile.
    - `चेस कोच` becomes the होम tab.
    - Puzzles are on the पहेली tab.
    - The tools button is "वापस".
  - **e2e, new test in `journey.spec.ts`:** at 360 px, for each of the five tabs:
    - `noOverflow`.
    - After scrolling to the bottom, the last child of `#main` ends above the top of `nav.tabs`.
- [ ] **Step 4: Run** `npm test`, `npm run typecheck`, `npm run e2e` and `npm run build`. Expected: all pass. The first web load stays under 1 MB before the engine.
- [ ] **Step 5: Commit** `feat(ui): bottom tabs, calmer home, learn and play tabs, back button rules`.

### Task 7: Profiles, rating graph, levels and badges on Profile; nickname step in Welcome

**Files:**
- Modify: `src/ui/ctx.tsx`, `src/ui/App.tsx`, `src/ui/screens/Profile.tsx`, `src/ui/screens/Welcome.tsx`, `src/ui/bits.tsx` (`Avatar`, `BadgeIcon`), `src/ui/nav.ts` (`afterDelete`), `src/ui/nav.test.ts`, the i18n files, `src/ui/styles.css`, `e2e/journey.spec.ts`, `e2e/novoice.spec.ts`, `e2e/puzzles.spec.ts`, `e2e/openings.spec.ts`
- Create: `e2e/profiles.spec.ts`

**Interfaces:**
- Consumes: `Store`, `Profile`, `newProfile`, `MAX_PROFILES`, `NAME_MAX` (Task 5); `levelOf`, `BADGE_IDS` (Task 2); `START_RATING` (Task 1).
- Produces:
  - `Ctx` gains:
    - `profiles: ProfileList` and `me: Profile`
    - `addProfile(): Promise<void>`: creates a profile named `ui.player` with the next number, switches to it, and the welcome flow follows. It does nothing at `MAX_PROFILES`.
    - `switchProfile(id: string): Promise<void>`: stops the session, then `Object.assign(state.current, await store.load(id))`.
    - `editProfile(id: string, name: string, avatar: Avatar): void`
    - `deleteProfile(id: string): Promise<void>`
  - In `nav.ts`: `afterDelete(list: Profile[], deleted: string, current: string): string | null`. It returns the id to switch to (the first remaining profile), or null when none is left. Null means: create a new profile and show the welcome flow.
  - In `bits.tsx`:
    - `Avatar({ a, size })`: the existing piece sprite (`i.w<piece>`) on a coloured circle.
    - `BadgeIcon({ id, earned })`: an SVG medal in the project's own art, with a piece sprite inside, dimmed when not earned.

- [ ] **Step 1: Write the failing test** in `nav.test.ts`:

```ts
test('after deleting a profile, switch to a remaining one, or start fresh', () => {
  const p = (id: string) => ({ id, name: id, avatar: { piece: 'n', colour: 'gold' } as const });
  expect(afterDelete([p('a'), p('b')], 'a', 'a')).toBe('b');
  expect(afterDelete([p('a'), p('b')], 'b', 'a')).toBe('a');
  expect(afterDelete([p('a')], 'a', 'a')).toBeNull();
});
```

- [ ] **Step 2: Run** `npx vitest run src/ui/nav.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - **Welcome:**
    - Step 1 also sets `rating.value = START_RATING[i]` when `rating.games === 0`.
    - Step 1 gets a fourth answer, expert: "मैं अच्छा खेलता हूँ" / "I play well", with the note "एंडगेम से शुरू, कोच पूरी ताकत से" and the `wk` icon. Add it as the 4th item of `ui.levels` in both languages.
      - Choosing it sets `start = 3` (the endgame stage), `level = 3`, `talk = 'less'` and `noHelp = true`.
      - The other three answers keep `talk = 'normal'` and `noHelp = false`.
    - The existing e2e specs pick the first answer, so they are unaffected. `profiles.spec.ts` picks the expert answer for the second profile and checks, through `state()`, that `level === 3`, `noHelp === true` and `rating.value === 1000`.
    - A new step after it: "आपका नाम क्या रखें?".
      - Name input with `maxLength={NAME_MAX}`, prefilled with a fun suggestion from `ui.funNames`. The builder writes about eight per language and picks one not already used.
      - The hint "असली नाम की जगह कोई मज़ेदार नाम रखो".
      - The 6 piece × 6 colour avatar choice.
      - आगे (Next).
      - An empty name keeps the suggestion.
    - Then the existing how-to-talk step.
  - **Profile:**
    - Avatar and name, with an Edit button. Edit opens an inline form: name, avatar, Save, and Delete with a confirmation in the same style as Settings' erase.
    - Game rating with an SVG line graph of `rating.history`.
      - `role="img"`, with an aria-label giving the first and last values.
      - With fewer than 2 points, show the text `ui.graphFew`.
    - Puzzle rating.
    - The level, with an XP bar showing `from` → `to`.
    - A badge grid with `name` and `how` for each.
    - The `Report`.
    - The "profiles on this phone" list: tap to switch, and an add button disabled at 4 with the note `ui.maxProfiles`.
    - The Settings button.
  - **e2e `profiles.spec.ts`:**
    - Finish the welcome flow with the nickname "तेज़ घोड़ा".
    - Start a coach game and make one move, so a game is saved.
    - Add a second profile through Profile, and finish its welcome in English.
    - Expect Home to have no continue card and to be in English.
    - Switch back. Expect a Hindi UI, the continue card, and the name "तेज़ घोड़ा".
    - Delete the second profile. Expect to stay on the first.
    - Delete the only profile. Expect the welcome flow.
    - No page errors.
  - Update the other specs' welcome steps: one more आगे / Next on the nickname step.
- [ ] **Step 4: Run** `npm test`, `npm run typecheck` and `npm run e2e`. Expected: all pass.
- [ ] **Step 5: Commit** `feat(ui): profiles, rating graph, level and badges, nickname in welcome`.

### Task 8: Result screen shows rating, badges and friend results

**Files:**
- Modify: `src/ui/screens/Result.tsx`, the i18n files, `src/ui/styles.css`, `e2e/journey.spec.ts`
- Create: `e2e/friend.spec.ts`

**Interfaces:**
- Consumes: `Result` with `rating` and `badges` (Task 3) and `kind: 'friend'` (Task 4); `BadgeIcon` (Task 7).

- [ ] **Step 1: Write the failing e2e** `friend.spec.ts`:
  - Welcome, then खेलो, then "दोस्त के साथ खेलो", then Start (no flip).
  - Play `f2 f3`, `e7 e5`, `g2 g4`, `d8 h4` with `move()`. Black's pieces must be movable.
  - Expect an h1 containing the black-wins text (`ui.friendWin` with the side), and no rating line on the page.
  - Then "फिर से खेलो" starts a new friend game with the start position.
- [ ] **Step 2: Run** `npx playwright test e2e/friend.spec.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Game results show `ui.rateUp` (+{n} रेटिंग), followed by `ui.rateHelped` ("(मदद ली, इसलिए थोड़े कम)") when `helped`. Otherwise `ui.rateDown` or `ui.rateSame`.
  - Any result with `badges` shows each `BadgeIcon` with its name under the heading `ui.newBadge`.
  - The friend result shows the winner or a draw, with "फिर से खेलो" (`start({ mode: 'friend', flip: same as before })`) and होम.
  - In `journey.spec.ts`, after the first lesson, expect the new-badge heading on the result screen.
- [ ] **Step 4: Run** `npm run e2e`. Expected: all pass.
- [ ] **Step 5: Commit** `feat(ui): result screen shows rating change, new badges and friend results`.

### Task 9: Light 3D board with a flat option, and move sounds

**Files:**
- Modify: `src/ui/screens/BoardScreen.tsx`, `src/ui/styles.css`, `src/ui/App.tsx` (`data-board` attribute), `src/ui/screens/Settings.tsx`, the i18n files
- Create: `src/ui/sound.ts`, `src/ui/sound.test.ts`, `e2e/board3d.spec.ts`

**Interfaces:**
- Consumes: `Session.view` and `Session.sound` (Task 4); `canHint` and `canUndo` (Task 3); `s.board3d` and `s.sounds` (Task 1).
- Produces:
  - `sound.ts`: `makeSounds(ctx?: () => AudioContext | null): { play(kind: 'move' | 'capture' | 'check'): void }`. It creates the `AudioContext` lazily on the first play, plays short synthesized tones (no files), and does nothing when no context can be made.
  - `<html data-board="3d" | "flat">`.

- [ ] **Step 1: Write the failing tests.**
  - `sound.test.ts`:
    - With a fake `AudioContext` factory, `play('capture')` creates one oscillator or buffer source and starts it.
    - With a factory that returns null, `play` does not throw.
  - `e2e/board3d.spec.ts`, with 3D on by default:
    - Start a coach game from the खेलो tab.
    - Drag the e2 pawn to e4 with `page.mouse` (down at the centre of the e2 button's bounding box, several moves, up at e4's centre). Expect `i.wp` on e4.
    - Drag the g1 knight to a point outside the board. Expect the knight to still be on g1.
    - After the coach replies, drag from the edge rank: b1 to c3. Expect the knight on c3.
    - In Settings, choose "सीधा". Expect `html[data-board=flat]`, and a tap-tap move still works.
    - At 360 px: `noOverflow`.
- [ ] **Step 2: Run** `npx vitest run src/ui/sound.test.ts` and `npx playwright test e2e/board3d.spec.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - **Markup:** `#stage > #plane > (#board, #arrow, #ring)`. `#cap` and `#ask` stay outside `#plane`, so they are never tilted.
  - **3D CSS** (`[data-board="3d"]`):
    - `#stage { perspective: 1200px }`.
    - `#plane { transform: rotateX(28deg); transform-style: preserve-3d }`.
    - `#board`, `.q { transform-style: preserve-3d }`, and `#board { overflow: visible }`, because `overflow: hidden` flattens 3D.
    - Pieces stand up: `.q i { transform-origin: 50% 90%; rotate: x -28deg }`, using the individual `rotate` property so the existing `transform` animations still work.
    - `.q i { pointer-events: none }`, so taps always go to the square under the finger.
    - Size `#stage` so the tilted board and the caption fit the old space.
  - **Drop square:** `document.elementFromPoint(x, y)?.closest('[data-s]')` replaces the rectangle maths. While dragging, set the dragged piece to `pointer-events: none` and drive it with the individual `translate` property. In 3D, divide the vertical distance by `cos(28°)`, so the piece stays near the finger.
  - **Slide animation:** animate `translate` in place of `transform`.
  - **Orientation:** use `squares(session.view)` and `mine = piece colour === session.side`.
  - **Tools:** hide the Hint button when `!session.canHint`, and the take-back button when `!session.canUndo`.
  - **Sounds:** play on a change of `session.sound.n` when `s.sounds` is on. Stay quiet while the coach's voice is speaking only if the two overlap badly on a real phone (note it in the commit if so).
  - **Settings** gets two rows:
    - "बोर्ड" with "3D" and "सीधा" (`board3d`).
    - "चाल की आवाज़" with yes and no (`sounds`).
  - **Short transitions:** a 150 ms fade-in of `#main` on route change and press feedback on buttons, both off under reduced motion.
- [ ] **Step 4: Run** `npm test`, `npm run typecheck`, `npm run e2e` and `npm run build`. Expected: all pass. Check by hand in Chrome DevTools, with a Performance recording on 4× CPU throttling, that a drag on the 3D board stays near 60 fps. If it does not, record the numbers in the commit message.
- [ ] **Step 5: Commit** `feat(ui): light 3D board with a flat option, move sounds, short transitions`.

### Task 10: Final check and notes for the owner

**Files:**
- Modify: `docs/plans/` (new `docs/plans/pro-app-part1.md` in simple Hinglish, with what changed and how to try it), `LICENCES.md` (only if anything new was added; nothing should have been)

- [ ] **Step 1: Run** the full set: `npm run licences`, `npm run typecheck`, `npm test`, `npm run verify-content`, `npm run build` and `npm run e2e`. Expected: all pass, the build's first load is under 1 MB before the engine, and the licence check reports no new production dependency.
- [ ] **Step 2: Write `docs/plans/pro-app-part1.md`:**
  - What the owner will see.
  - How to run it (`npm run dev`).
  - What was not tested: a real phone, real voice, 60 fps on a 3 GB phone, and Hindi copy review by a teacher.
- [ ] **Step 3: Commit** `docs: Part 1 notes for the owner`. Do not push: ask the owner first.
