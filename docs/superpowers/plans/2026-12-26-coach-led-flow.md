# Coach-led Flow Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the coach the guide on every main screen:

- a two-step welcome
- a lesson goal and progress on the board, with a one-time Speak tip
- a "today's plan" home
- a one-button Play screen
- a short Profile

**Architecture:**
- **Pure logic** goes in `src/core`: `plan.ts` builds the plan and the coach line, and `srs.ts` gains new day counts.
- **Session** exposes the lesson goal progress and drops the board hello.
- **Screens** are rewritten in place. One new e2e helper does the onboarding for every spec.

**Tech Stack:** React 19, TypeScript strict, Vitest, Playwright, plain CSS (`src/ui/styles.css`).

**Spec:** `docs/superpowers/specs/2026-12-26-coach-led-flow-design.md`. Its "Builder check answers" section overrides the sections above it.

## Global Constraints

- All text goes in `src/content/i18n/{hi,en}.json` (coach speech in `coach.{hi,en}.json`). New Hindi uses आप, in Devanagari, at most two sentences at a time.
- The coach line on Home states only computed facts: a reviewed weakness, a due count or plan progress.
- No lesson is locked. Nothing leaves the device. No name is asked for at first open.
- One main (gold) button per screen.
- No new dependencies or image files. Use the existing `CoachFace`, `MiniBoard` and `Avatar`.
- One theme: the walnut ground `#21140d`, as on Home.
- Touch targets are at least 44 px. Respect `prefers-reduced-motion`.
- The lesson board fits 360×640 and 740×360 without scrolling.

## Review Focus

- **A learner who finished every lesson:** the plan has no lesson row, the minutes add up, and the main button still works (Task 1 test).
- **Offline puzzle:** the puzzle row shows the offline notice and the main button moves to the game (Task 5 e2e, by blocking the puzzle file request).
- **A saved game:** the plan's game row and "एक और गेम" resume it and never start a new one (Task 1 test, Task 5 e2e).
- **Recall line lessons and the pawn lesson** (collect plus promotion): chip text and counts are right (Task 2 tests).
- **An added second profile:** the welcome Cancel still works on both steps, and the new profile gets a fun name different from the first (Task 3 e2e in profiles.spec).

---

### Task 1: Day counts, tips flag and the plan

**Files:**
- Modify: `src/core/types.ts`
  - `DayLog`: add `solved?: number; played?: number`
  - `AppState`: add `tips: string[]`
- Modify: `src/core/srs.ts`
  - `fresh()`: `tips: []`
  - `countPuzzle(s, d = today(), solved = false)` also adds 1 to `solved` when solved
  - new `countPlayed(s: AppState, d = today()): void` adds 1 to `played`
- Create: `src/core/plan.ts`
- Create: `src/core/plan.test.ts`
- Modify: `src/play/session.ts`
  - at line ~587, call `countPuzzle(this.S, today(), solved)`
  - in `play()`, for a counted move in `free` mode, also call `countPlayed(this.S)`

**Interfaces (Produces):**
```ts
export const MINUTES = { lesson: 3, practice: 2, game: 5 } as const;
export const GAME_MOVES = 10;
export type PlanStep =
  | { kind: 'lesson'; id: string; done: boolean; minutes: number }
  | { kind: 'practice'; via: 'fix'; n: number; done: boolean; minutes: number }
  | { kind: 'practice'; via: 'theme'; theme: string; weak: boolean; done: boolean; minutes: number }
  | { kind: 'game'; resume: boolean; done: boolean; minutes: number };
export type CoachLine =
  | { key: 'weakPractice' | 'weak'; weak: FactId }
  | { key: 'due'; n: number } | { key: 'done' } | { key: 'ready'; m: number };
export interface Plan { steps: PlanStep[]; now: PlanStep | null; minutes: number; line: CoachLine }
export interface Weakness { id: FactId; theme: string | null }
/** Weakness of the learner in the newest finished non-friend game whose review is complete; null otherwise. */
export function lastWeakness(s: AppState): Weakness | null;
export function todayPlan(s: AppState, d: number, weak: Weakness | null, dayTheme: string): Plan;
```

**Rules** (from the spec's Builder check answers):

- **Steps,** in this order:
  - the lesson (`nextLesson(s)`; left out when it returns null)
  - practice: `fix` when `due(s, d).length`, else `theme` with `weak.theme` (`weak: true`), else `dayTheme`
  - game: `resume` is `!!s.game`
- **Done, for today's `log[d]`:**
  - lesson: `lessons > 0`
  - practice: `fixed > 0 || solved > 0`
  - game: `games > 0 || played >= GAME_MOVES`
- **`now`:** the first step that is not done. **`minutes`:** the sum over the shown steps.
- **`line`:** first match wins:
  - `weakPractice`: there is a weakness, and the practice step is a `theme` step with `weak: true`
  - `weak`: there is a weakness
  - `due`: due slips
  - `done`: every step is done
  - `ready`: anything else

- [ ] **Step 1: Write failing tests** in `src/core/plan.test.ts`, using `fresh()` from srs and fixed day numbers:
  - "a new learner gets lesson, today's puzzle and a game, about 10 minutes, with the lesson as now and the ready line"
    - steps kinds `['lesson','practice','game']`
    - practice via theme with `dayTheme`
    - `minutes` 10, `now.kind` `'lesson'`, `line` `{ key: 'ready', m: 10 }`
  - "due mistakes make the practice step and the line": slips due ⇒ practice `{ via: 'fix', n }`, line `{ key: 'due', n }`.
  - "a reviewed weakness with a theme becomes the puzzle and the weakPractice line": no due, weak `{ id: 'hangingPiece', theme: 'hangingPiece' }`.
  - "a weakness without a theme only says what happened": theme null ⇒ the practice step is the day theme, line `{ key: 'weak' }`.
  - "steps finished today are done, and now moves on":
    - `log[d] = { lessons: 1, solved: 1, ... }` ⇒ now is the game
    - `played: 10` ⇒ every step is done, now is null, line `done`
  - "a learner who finished every lesson has no lesson step": every lesson id in `done`, so `minutes` is 7.
  - "a saved game makes the game step a resume": `s.game` set ⇒ `resume: true`.
  - `lastWeakness`:
    - null with no games
    - null for a friend game
    - null for a game without full evals
    - returns `{ id, theme }` for a fully analysed coach game. Build the record as the fixtures in `src/core/review.test.ts` do.
  - srs: `countPuzzle(s, d, true)` counts `puzzles` and `solved`; `countPlayed` counts `played`; `fresh().tips` is `[]`; `restore({})` has `tips: []`.
- [ ] **Step 2: Run the tests and see them fail.** Run: `npx vitest run src/core/plan.test.ts src/core/srs.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement** the types, the srs functions, `plan.ts` and the two session calls.
- [ ] **Step 4: Run the tests and see them pass.** Run: `npx vitest run src/core src/play`. Expected: PASS.
- [ ] **Step 5: Commit:** `feat(core): today's plan, the coach line from computed facts, and day counts for solved puzzles and game moves`

### Task 2: Lesson goal progress and no board hello

**Files:**
- Modify: `src/play/session.ts`
- Test: `src/play/session.test.ts`
- Modify: `src/content/i18n/coach.{hi,en}.json`

**Interfaces (Produces):**
```ts
export type GoalKind = 'collect' | 'line' | 'recall' | 'best' | 'mate' | 'queen';
/** Learn mode only; null otherwise. */
get goalProgress(): { kind: GoalKind; done: number; total: number } | null;
```

**Rules:**

- **collect:**
  - `total` is the black pawns in the lesson fen.
  - `done` is `total` minus the black pawns on the board now.
  - In the pawn lesson (`id === 'pawn'`), `total` gets +1. When no black pawn is left, the kind becomes `'queen'`, and `done` gets +1 once a white queen is on the board.
- **line:**
  - `total` is how many plies of `lesson.line` are the learner's: even indices for side `w`, odd for `b`.
  - `done` is how many of those are below `this.step`.
  - The kind is `'recall'` when `opts.recall`.
- **best, mate, queen:** `total` 1, `done` 0.
- **Hello:** remove the board's first-time hello (the `first` / `greeted` branch in `begin`). `begin` must not change `greeted` any more.
- **New hello text:**
  - `coach.hello` hi: "नमस्ते, मैं आपका चेस कोच हूँ, एक कंप्यूटर प्रोग्राम। चलिए शुरू करते हैं।"
  - `coach.hello` en: "Hello, I am your chess coach, a computer program. Let's begin."
  - Delete `coach.helloType` if nothing else uses it.

- [ ] **Step 1: Write failing tests**, under `describe('lesson goal progress')`:
  - rook lesson: `{ kind: 'collect', done: 0, total: 3 }`; after `play('a1','a7')` then `play('a7','d7')`, done is 1 (only d7 holds a pawn: use the lesson's real pawn squares d7, h7, d3).
  - castling line lesson: `total` 4 (white's plies of 7); after playing e4 (the coach replies), `done` 1.
  - a recall start of a line lesson gives kind `'recall'`.
  - a free game gives `null`.
  - "a first lesson starts with its task, not a hello": with `greeted: false`, `said[0]` is the lesson's step text, and `state.greeted` stays false.
  - Keep or adjust any existing test that expected the hello on the board.
- [ ] **Step 2: Run the tests and see them fail.** Run: `npx vitest run src/play/session.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the tests and see them pass.** Run: `npx vitest run src/play src/core`. Expected: PASS.
- [ ] **Step 5: Commit:** `feat(play): lesson goal progress; the board starts with the task, not a hello`

### Task 3: Two-step welcome

**Files:**
- Modify: `src/ui/screens/Welcome.tsx`, rewritten as two steps
- Modify: `src/ui/styles.css`: drop the tan `.welcome` look, so Welcome uses the walnut ground
- Modify: `src/content/i18n/{hi,en}.json` (keys below). Remove `ui.w3`, `ui.talk`, `ui.talkNoMic` and `ui.nameQ` only if nothing else uses them.
- Modify: `e2e/helpers.ts`, adding `onboard` and `rename`
- Modify: every spec that walks the old welcome (`board3d`, `coach`, `friend`, `journey`, `openings`, `profiles`, `puzzles`, `review`)

**Interfaces:**
- **Consumes:** `CoachFace` (`src/ui/CoachFace.tsx`), `LangButtons` (Welcome.tsx), `voice` from `useApp()`.
- **Produces (e2e):**
  - `onboard(page: Page, level = 0): Promise<void>` clicks "शुरू करें", the level card at `level`, then "पहला सबक शुरू करें".
  - `rename(page: Page, name: string): Promise<void>` goes Profile tab → "बदलो" → fills "नाम" → presses the save button.

**Behaviour:**

- **Step 0:**
  - `LangButtons`, compact, top right
  - `CoachFace` at 104 px
  - `ui.wlc.title`, `ui.wlc.lead`, a three-row list `ui.wlc.why`
  - the gold `ui.wlc.start`, and the small `ui.wlc.local`
- **On Start:**
  - `voice.speak(t(lang,'coach.hello'))` (errors ignored)
  - `greeted = true`
  - go to step 1
- **Step 1:**
  - back button, two dots
  - a coach bubble `ui.wlc.levelQ`
  - the four level cards, `aria-pressed` on the chosen one, none chosen at first
  - the gold `ui.wlc.first`, disabled until a pick
- **On the first-lesson button:**
  - run what `pickLevel` does today, without the step change
  - assign the suggested fun name and avatar through `editProfile`
  - set `ready`, then start `nextLesson(s)` (or a free game when none is left)
- **Cancel:** `cancelAdd` stays visible on both steps when present.

**New i18n keys:**

| Key | hi | en |
|---|---|---|
| `ui.wlc.title` | मैं आपका चेस कोच हूँ | I am your chess coach |
| `ui.wlc.lead` | एक कंप्यूटर प्रोग्राम, जो आपके साथ खेलकर सिखाता है। गलती होने पर रोककर कारण बताऊँगा, बोलकर, आपकी भाषा में। | A computer program that teaches you as you play. When you slip, I stop and tell you why, out loud, in your language. |
| `ui.wlc.why` | हर गलती का कारण समझाता हूँ, सिर्फ़ सही चाल नहीं · आपकी गलतियाँ याद रखता हूँ और उन्हीं पर अभ्यास कराता हूँ · रोज़ लगभग 10 मिनट का प्लान, बच्चे हों या बड़े | I explain the reason for each slip, not just the right move · I remember your slips and help you practise them · A daily plan of about 10 minutes, for children and adults |
| `ui.wlc.start` | शुरू करें | Start |
| `ui.wlc.local` | कोई खाता नहीं चाहिए। सब कुछ इसी फ़ोन पर रहता है। | No account needed. Everything stays on this phone. |
| `ui.wlc.levelQ` | आप शतरंज कितना जानते हैं? इसी से तय करूँगा कहाँ से शुरू करें। | How much chess do you know? That tells me where to start. |
| `ui.wlc.first` | पहला सबक शुरू करें | Start the first lesson |

`ui.wlc.why` is an array of three strings (the `·` above separates them). The existing level card texts in `ui.levels` stay.

- [ ] **Step 1: Write the failing e2e.** Add the helpers. In `e2e/coach.spec.ts` add "first open: two steps to the lesson board, hello spoken once":
  - "शुरू करें" is visible with `CoachFace`.
  - After clicking it, `said` contains exactly one line matching /कंप्यूटर प्रोग्राम/.
  - "पहला सबक शुरू करें" is disabled until a card is clicked.
  - After it, the rook piece is on a1.
  - `said` still has one hello line after the lesson starts.
- [ ] **Step 2: Run it and see it fail.** Run `npm run build`, then `npx playwright test e2e/coach.spec.ts -g "first open"`. Expected: FAIL.
- [ ] **Step 3: Implement** Welcome, the CSS and the i18n keys.
- [ ] **Step 4: Move every spec onto `onboard`.**
  - Where a spec typed a name on the old name step, call `rename` after onboarding.
  - journey.spec's language-switch check moves to step 0.
  - Its "आवाज़ सुनकर देखो" check moves to Settings, where the voice test already is.
- [ ] **Step 5: Run the tests and see them pass.** Run `npm run build`, then `npm run e2e`. Expected: all pass.
- [ ] **Step 6: Commit:** `feat(ui): two-step welcome where the coach introduces itself`

### Task 4: Lesson bar, goal chip and the Speak tip

**Files:**
- Modify: `src/ui/screens/BoardScreen.tsx`
- Modify: `src/ui/styles.css`
- Modify: `src/content/i18n/{hi,en}.json`
- Test: `e2e/coach.spec.ts`

**Interfaces:**
- **Consumes:**
  - `session.goalProgress` (Task 2)
  - `session.opts.mode` and `session.opts.id`, with `LESSONS[id].text[lang].title`
  - `s.tips` and `update` (Task 1)

**Behaviour:**

- **In learn mode,** `#lessonbar` sits above `#stage`. It holds:
  - the title (h2)
  - a `role="progressbar"` with `aria-valuenow={done}` and `aria-valuemax={total}`
  - the text `{done}/{total}`
- **`#goal`** holds `tr('ui.goal.'+kind)` and, for collect, line and recall, ` {done}/{total}`.
- **Board reserve:** in learn mode `#game` gets the class `lesson`. Its height reserve becomes 316px instead of 240px (also inside the landscape media query, where the bar and chip go to grid column 2, above `#coach`).
- **`.tip`** above the button row shows when `!s.tips.includes('speak')`. It is a button whose text is `ui.tipSpeak`.
- **Dismissing the tip:** clicking the tip, clicking the mic button or `session.last` changing pushes `'speak'` to `tips` through `update`.

**New i18n keys:**

| Key | hi | en |
|---|---|---|
| `ui.goal.collect` | लक्ष्य: सारे काले प्यादे मारिए | Goal: capture all the black pawns |
| `ui.goal.queen` | लक्ष्य: प्यादे को क्वीन बनाइए | Goal: make the pawn a queen |
| `ui.goal.line` | लक्ष्य: बताई गई चालें चलिए | Goal: play the moves you are shown |
| `ui.goal.recall` | लक्ष्य: याद से चालें चलिए | Goal: play the moves from memory |
| `ui.goal.best` | लक्ष्य: सबसे अच्छी चाल ढूँढिए | Goal: find the best move |
| `ui.goal.mate` | लक्ष्य: मात दीजिए | Goal: give checkmate |
| `ui.tipSpeak` | कुछ भी पूछना हो तो यहाँ दबाइए | Tap here to ask anything |

- [ ] **Step 1: Write the failing e2e** "the lesson shows its goal and progress, and the Speak tip shows once":
  - After `onboard`, `#lessonbar` has "रूक", and `#goal` reads "लक्ष्य: सारे काले प्यादे मारिए 0/3".
  - After capturing d7, `#goal` ends "1/3".
  - The tip is visible. Clicking it hides it.
  - After Escape and opening the lesson again from Home, the tip stays hidden.
  - At 360×640 and 740×360, the `fits` helper passes with `#lessonbar` added to the boxes it checks.
- [ ] **Step 2: Run it and see it fail.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the tests and see them pass.** Run: `npx playwright test e2e/coach.spec.ts e2e/journey.spec.ts e2e/board3d.spec.ts`. Expected: PASS.
- [ ] **Step 5: Commit:** `feat(ui): lesson goal and progress above the board, and a one-time Speak tip`

### Task 5: Home is today's plan

**Files:**
- Modify: `src/ui/screens/Home.tsx`, rewritten
- Modify: `src/ui/styles.css`
- Modify: `src/content/i18n/{hi,en}.json`
- Test: `e2e/coach.spec.ts` and the existing Home checks in other specs

**Interfaces:**
- **Consumes:**
  - `todayPlan`, `lastWeakness` and `MINUTES` (Task 1)
  - `THEMES[today() % THEMES.length]` as the day theme
  - `useOpenPuzzle`
  - `CoachFace`
  - `streak(s)`
  - `LESSON_IDS` and `s.done` for the path count
  - `tr('review.weak.'+id)` for the weakness text
  - `tr('ui.pzThemes.'+theme)` for theme names

**Behaviour:**

- **Header:** the weekday (`Intl.DateTimeFormat(hi-IN|en-IN, { weekday: 'long' })`), the existing `ui.hello` with the name, and the streak chip (`ui.streakDays`) only when the streak is above 0. There is no rating chip.
- **Coach card:** `CoachFace` (48) and a bubble from `plan.line`, using the keys below.
- **Plan heading** and three rows (buttons). Each row has a title, a sub line (`ui.plan.min` or `ui.plan.doneTag`) and a status mark. `now` gets the gold border, `done` a tick. A click starts that step:
  - lesson: `start({ mode:'learn', id })`
  - fix: `start({ mode:'fix', fen: due[0].fen })`
  - theme: `open(theme)`
  - game: `start({ mode:'free', resume: s.game })` or `start({ mode:'free' })`
- **One `.main` button:** `ui.plan.next` with `{ step: <now row title> }`, doing the same as that row. When `now` is null: `ui.plan.more`, or `ui.plan.resumeMore` with a saved game (which resumes).
- **Offline:** if `missing` is set by `open`, the theme row shows `ui.pzOffline`, and the main button acts on the next undone step after it.
- **Path line:** a button to the Learn tab (`go('learn')`) with a thin bar and `ui.plan.pathN`.

**New i18n keys:**

| Key | hi | en |
|---|---|---|
| `ui.plan.title` | आज का प्लान · लगभग {m} मिनट | Today's plan · about {m} min |
| `ui.plan.next` | अगला: {step} | Next: {step} |
| `ui.plan.more` | एक और गेम खेलिए | Play another game |
| `ui.plan.resumeMore` | गेम जारी रखें | Continue your game |
| `ui.plan.lesson` | सबक: {title} | Lesson: {title} |
| `ui.plan.fix` | मेरी गलतियाँ: {n} चालें दोबारा | My mistakes: {n} moves again |
| `ui.plan.theme` | पहेली: {theme} | Puzzle: {theme} |
| `ui.plan.themeWeak` | पहेली: {theme} · आपकी गलती वाले विषय से | Puzzle: {theme} · on the theme of your slip |
| `ui.plan.game` | कोच से खेलिए · 10 चालें | Play the coach · 10 moves |
| `ui.plan.resume` | अपना गेम जारी रखिए · 10 चालें | Continue your game · 10 moves |
| `ui.plan.min` | लगभग {m} मिनट | about {m} min |
| `ui.plan.doneTag` | हो गया | Done |
| `ui.plan.pathN` | सीखने का रास्ता · {done} / {total} सबक | Learning path · {done} / {total} lessons |
| `ui.coachLine.weak` | पिछले गेम में: {text} | Last game: {text} |
| `ui.coachLine.weakPractice` | पिछले गेम में: {text} आज उसी पर अभ्यास करेंगे। | Last game: {text} Today we practise that. |
| `ui.coachLine.due` | आपकी {n} पुरानी चालें आज दोहरानी हैं। | {n} of your old moves are due today. |
| `ui.coachLine.done` | आज का प्लान पूरा हो गया। चाहें तो एक और गेम खेलिए। | Today's plan is done. Play another game if you like. |
| `ui.coachLine.ready` | आज का प्लान तैयार है, लगभग {m} मिनट। | Today's plan is ready, about {m} minutes. |
| `ui.streakDays` | {n} दिन | {n} days |

- [ ] **Step 1: Write the failing e2e** "home is today's plan":
  - After `onboard`, finish the rook lesson (moves as in journey.spec), and go Home.
  - The coach bubble is visible. The plan heading reads "लगभग".
  - The lesson row shows "हो गया". The main button reads "अगला: पहेली: …".
  - No "रेटिंग" text on Home.
  - Clicking the game row starts a free game (`#board` visible).
  - Offline case: `page.route('**/puzzles/**', r => r.abort())`, click the main button. The offline notice shows, and the main button now reads "अगला: कोच से खेलिए · 10 चालें".
- [ ] **Step 2: Run it and see it fail.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Fix the existing specs** that clicked old Home controls ("गेम जारी रखो" tile, "हल करो", "शुरू करो" on the hero): use the plan rows or the main button. Run: `npm run build`, then `npm run e2e`. Expected: all pass.
- [ ] **Step 5: Commit:** `feat(ui): home is today's plan with a coach line from computed facts`

### Task 6: Play with one main button

**Files:**
- Modify: `src/ui/screens/Play.tsx`
- Modify: `src/ui/styles.css`
- Modify: `src/content/i18n/{hi,en}.json`
- Test: e2e

**Behaviour:**

- **Big card:** `MiniBoard` (start position), `ui.play.title`, `ui.play.sub`, and a chip button `ui.play.chip` with `{ level: strs[s.level] }`, `aria-expanded`. It toggles the existing `Seg` of four strengths inline.
- **Main button:** `ui.play.start`. With a saved game, the main button is `ui.play.cont` and a plain `ui.newGame` sits beside it.
- **`<details>`** (`ui.play.more`) holds the existing no-help switch.
- **Two tiles:**
  - `ui.play.friend` and `ui.play.friendN` toggle a panel with the existing flip `Seg` and a Start button
  - the existing "मेरी गलतियाँ" tile, as today

**New i18n keys:**

| Key | hi | en |
|---|---|---|
| `ui.play.title` | कोच से खेलिए | Play the coach |
| `ui.play.sub` | गलती होने पर कोच रोककर समझाएगा | When you slip, the coach stops and explains |
| `ui.play.chip` | {level} · बदलें | {level} · change |
| `ui.play.start` | गेम शुरू करें | Start a game |
| `ui.play.cont` | गेम जारी रखें | Continue your game |
| `ui.play.more` | और विकल्प | More options |
| `ui.play.friend` | दोस्त के साथ | With a friend |
| `ui.play.friendN` | एक ही फ़ोन पर | On one phone |

- [ ] **Step 1: Write the failing e2e** "play has one main button and the strength sits in a chip":
  - Exactly one `.main` in `#main`.
  - Clicking the chip shows the strengths. Picking "मुश्किल" updates the chip text to "मुश्किल · बदलें".
  - "गेम शुरू करें" opens the board.
- [ ] **Step 2: Run it and see it fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Update the specs** that used the old Play controls ("नया गेम", "दोस्त के साथ खेलो" card). Run: `npm run build`, then `npm run e2e`. Expected: PASS.
- [ ] **Step 5: Commit:** `feat(ui): Play with one main button; strength in a chip, other options folded`

### Task 7: Short Profile

**Files:**
- Modify: `src/ui/screens/Profile.tsx`
- Modify: `src/ui/styles.css`
- Modify: `src/content/i18n/{hi,en}.json`
- Test: `src/ui/screens/Profile.test.ts` (if logic is extracted), e2e

**Behaviour:**

- **Header:** avatar, name, `ui.levelN` with the xp bar, and the existing edit button and `Edit` form.
- **`ui.thisWeek`:** three tiles from `week(s)`: active days, lessons, games.
- **`ui.nextBadge`:** the first id in `BADGE_IDS` not in `s.badges` (the section is left out when all are earned).
- **Collapsible rows** (`<details>`, closed):
  - `ui.allBadges` (the existing grid)
  - `ui.pastGames` with count, hidden when there are no games
  - `ui.gameRating` and the graph, hidden when `rating.games === 0`
  - `ui.puzzleRating`, hidden when `puzzles.tried === 0`
  - `ui.skill` with the bars
  - `ui.rep`: the counts, the 7-day chart, the text and copy/WhatsApp
  - `ui.profiles` with the list and add button
- **Last:** the settings button.
- Split the current `Report` into a skill-bars part and a parents' report part.

**New i18n keys:**

| Key | hi | en |
|---|---|---|
| `ui.thisWeek` | इस हफ़्ते | This week |
| `ui.nextBadge` | अगला बैज | Next badge |
| `ui.allBadges` | सारे बैज | All badges |

- [ ] **Step 1: Write the failing e2e** "profile fits in about two screens and hides what is empty":
  - After `onboard`, open Profile at 390×844.
  - `document.documentElement.scrollHeight` ≤ 1700.
  - No "पुराने गेम" summary, no "गेम रेटिंग".
  - "अगला बैज" is visible. Opening "सारे बैज" shows 12 badges.
- [ ] **Step 2: Run it and see it fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Update the specs** that read Profile content directly (journey report text, review "पुराने गेम", profiles list): open the row first. Run: `npm run build`, then `npm run e2e`. Expected: PASS.
- [ ] **Step 5: Commit:** `feat(ui): a short profile with next badge and folded rows`

### Task 8: PRD and the full check

**Files:**
- Modify: `docs/PRD.md` 6.1, 6.2, 6.3 and 6.8, as in the spec's "PRD changes"

- [ ] **Step 1: Edit the PRD.**
- [ ] **Step 2: Run the full check.**
  - `npx vitest run --maxWorkers=4`, expected all pass
  - `npm run typecheck`, expected clean
  - `npm run build`, then `npm run e2e`, expected all pass
- [ ] **Step 3: Look at it in Chrome** at http://localhost:4173. Use a fresh profile: Profile → नई प्रोफ़ाइल, then cancel or delete afterwards. Check phone and desktop.
- [ ] **Step 4: Commit:** `docs(prd): coach-led first open, plan home, lesson goal, short profile`
