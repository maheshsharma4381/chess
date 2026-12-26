# Coaching Room Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn Home into a coach's six-step class around one idea, add a placement test and a visible mistake notebook, cut the tabs to four, and repaint the app in the light "coaching room" look.

**Architecture:**
- A pure `src/core/klass.ts` decides the class: which lesson, which steps, the current step and the homework. It is saved on `AppState`, like `todayPlan` is computed today.
- The session gets two modes: `set` (guided or practice puzzle sets) and `test` (placement). Every result carries the class step it was started for.
- Screens (Home, Result, the new `wrap`, Welcome, the new `notebook`) read the class view and start sessions with `Options.cls`.

**Tech Stack:** Vite 8, React 19, TypeScript strict, chess.js, Vitest, Playwright, Capacitor 9.

**Spec:** `docs/superpowers/specs/2026-12-27-coaching-room-design.md`

## Global Constraints

- Interface text goes in `src/content/i18n/{hi,en}.json`. Hindi is in Devanagari, uses आप, and has at most two sentences at a time. Both languages are added together.
- Engine calls go only through `Engine`, and voice only through `Voice`/`Listener`.
- No new dependency. Fonts are Mukta 400/600/700/800 from `@fontsource/mukta`. The Baloo 2 imports are removed.
- Tokens: `--paper #FAF7F0`, `--room #F1ECE1`, `--card #FFFFFF`, `--line #E7E1D3`, `--ink #1B2A41`, `--soft #5A6578`, `--teal #0F766E` (pressed `#0B5C56`, tint `#E3F1EE`), amber text `#B45309` on `#FDF3DC` with fill `#F5B83D`, coral `#C2410C` on `#FCE9DF`, `--ok #15803D`. `color-scheme: light`.
- Contrast is at least 4.5:1, touch targets at least 44 px, focus is visible, "reduce motion" is respected, and nothing scrolls sideways at 360×640.
- The board screen shows only what PRD 6.3 allows. Class progress goes in the existing lesson-bar slot.
- The coach states only computed reasons. With no fact found it says `coach.help`.
- Minutes: warm 3, learn 4, ask 5, practice 5, game 8, wrap 2.
- Only sessions started with `Options.cls` move the class forward.
- Run Vitest in PowerShell: `npx vitest run --maxWorkers=4`. Run `npm run build` before `npm run e2e`.
- Edit files with Python `open(..., encoding='utf-8', newline='')`, never with PowerShell `Set-Content`.

## Review Focus

1. **Theme puzzles can't load** (web, offline) when `ask`, `practice` or the themed game starts. The button must not hang:
   - `ask` and `practice` are marked done as skipped, with a toast;
   - the game starts from the normal position.
   
   Pinned by the Task 5 e2e "class steps pass on when puzzles cannot load".
2. **The class lesson was already finished from Learn.** The class keeps the same lesson and its `learn` step still shows. Pinned by the Task 3 test "class keeps its lesson when it is done elsewhere".
3. **An unrelated saved game exists when the game step comes up.** It is resumed, not replaced. Pinned by the Task 3 test "game step resumes a saved game".
4. **Back or Escape during the placement test.** It returns to Welcome step 2 with `ready` still false. Pinned by the Task 6 e2e "leaving the test goes back to the welcome".
5. **A class carried to the next day, with new mistakes due.** The warm-up comes back as the current step. Pinned by the Task 3 test "carried class starts the day with its warm-up".

---

### Task 1: The coaching-room look

**Files:**
- Modify: `src/ui/styles.css` (whole palette; hard-coded colours become tokens)
- Modify: `src/main.tsx` (fonts)
- Modify: `src/ui/CoachFace.tsx` only if it holds colours
- Modify: `LICENCES.md`, plus `package.json` and `package-lock.json` if `@fontsource/baloo-2` is removed
- Test: `src/ui/theme.test.ts` (new)

**Interfaces:**
- Produces: CSS custom properties `--paper --room --card --line --ink --soft --teal --teal-d --tint --amber --amber-t --amber-f --coral --coral-t --ok`. Later tasks use only these for new styles.

- [ ] **Step 1: Write the failing test** `src/ui/theme.test.ts`. It reads `styles.css` as text, parses the `:root` block, and computes WCAG contrast:

```ts
test('every text pair in the coaching-room tokens is at least 4.5:1', () => {
  const v = rootVars(css);              // { paper: '#FAF7F0', ... }
  const pairs: [string, string][] = [['ink','paper'],['ink','card'],['soft','paper'],['soft','card'],['card','teal'],['teal','paper'],['amber','amber-t'],['coral','coral-t'],['ink','tint'],['card','ink']];
  for (const [fg, bg] of pairs) expect(contrast(v[fg]!, v[bg]!), fg + ' on ' + bg).toBeGreaterThanOrEqual(4.5);
});
test('the walnut ground is gone', () => { expect(css).not.toMatch(/#21140d/i); expect(css).toMatch(/color-scheme:\s*light/); });
test('headings use Mukta, not Baloo 2', () => { expect(css).not.toMatch(/Baloo/); });
```

- [ ] **Step 2: Run it.** `npx vitest run src/ui/theme.test.ts`. Expected: FAIL (no `--paper` token, walnut present).
- [ ] **Step 3: Repaint `styles.css`.**
  - Put the tokens in `:root`. Keep `--light`/`--dark` per wood. Map old names to new: `--bg`→`--paper`, `--gold` (accent)→`--teal`, focus outline→`--teal`, `.page .main`→teal with white text and `box-shadow: 0 3px 0 var(--teal-d)`.
  - Every hard-coded walnut or brown colour becomes a token. The coach's ring states keep red = listening, amber = speaking and dim pulse = thinking, set on paper.
  - The Result hero loses its walnut. `.klass*` and `.ccard*` follow the tokens.
  - Remove both `@fontsource/baloo-2` imports from `main.tsx`, and add `@fontsource/mukta/700.css` and `800.css`. Headings use `Mukta` at weight 800 for `h1` and 700 for `h2`/`h3`.
- [ ] **Step 4: Run** `npx vitest run src/ui/theme.test.ts`. Expected: PASS. Then run the whole unit suite.
- [ ] **Step 5: Check by eye.** Run `npm run build`, then take screenshots at 360×640 of Home, Learn, Play, Puzzles, Profile, Settings, a lesson board, Result and the coach class page. Use a scratchpad Playwright script with `channel:'chrome'` and new file names each time. Fix anything cut off, low-contrast or scrolling sideways.
- [ ] **Step 6: Run** `npm run e2e`. Expected: all pass. Fix selectors only where a test checked a colour.
- [ ] **Step 7: Commit** `feat(look): coaching-room theme, light paper with teal`. If the package is removed, delete Baloo 2 from `package.json` (with `npm uninstall`, which is a removal, not an install) and from `LICENCES.md`.

### Task 2: Four tabs

**Files:**
- Modify: `src/ui/nav.ts`, `src/ui/nav.test.ts`, `src/ui/ctx.tsx` (Route union), `src/ui/bits.tsx` (`Tabs`), `src/ui/screens/Play.tsx`, `src/ui/App.tsx` (ROUTES)
- Modify: i18n `ui.tabs.*`
- Modify: the e2e specs that click a Puzzles tab (`e2e/puzzles.spec.ts`, `e2e/rush.spec.ts`, `e2e/journey.spec.ts` if they do)

**Interfaces:**
- Produces: `Tab = 'home' | 'learn' | 'play' | 'profile'`, and Route gains `'notebook' | 'wrap'`.
  - `tabOf('puzzles') === 'play'`, `tabOf('notebook') === 'profile'`, `tabOf('wrap') === 'home'`.
  - `backFrom('puzzles') === 'play'`, `backFrom('notebook') === 'profile'`, `backFrom('wrap') === 'home'`.

- [ ] **Step 1: Write failing tests in `nav.test.ts`:**

```ts
test('four tabs', () => expect(TABS).toEqual(['home', 'learn', 'play', 'profile']));
test('puzzles live under Play', () => { expect(tabOf('puzzles')).toBe('play'); expect(backFrom('puzzles', 'home')).toBe('play'); });
test('the notebook lives under Me', () => { expect(tabOf('notebook')).toBe('profile'); expect(backFrom('notebook', 'home')).toBe('profile'); });
test('wrap lives under Today', () => { expect(tabOf('wrap')).toBe('home'); expect(backFrom('wrap', 'home')).toBe('home'); });
```

- [ ] **Step 2: Run them.** `npx vitest run src/ui/nav.test.ts`. Expected: FAIL.
- [ ] **Step 3: Make them pass.**
  - Update `TABS`, `PARENT` and `UP`.
  - Tab labels: `ui.tabs.home` = "आज" / "Today", `learn` = "सीखें" / "Learn", `play` = "खेलें" / "Play", `profile` = "मैं" / "Me".
  - Tab icons are line SVGs as in the mockup.
  - Play gets a "पहेलियाँ" tile, with the count solved and the rating, that goes to `puzzles`. It is placed after the friend tile.
  - `notebook` and `wrap` go into ROUTES. Until Tasks 5 and 7 they render Home; App maps both to Home for now.
- [ ] **Step 4: Run** the unit suite, then `npm run build` and `npm run e2e`. Update the e2e specs that used the Puzzles tab so they open it through Play. Expected: all pass.
- [ ] **Step 5: Commit** `feat(nav): four tabs; puzzles under Play`.

### Task 3: The class plan (pure)

**Files:**
- Create: `src/core/klass.ts`, `src/core/klass.test.ts`
- Modify: `src/core/types.ts`, `src/core/srs.ts` (`grade` counts `kept`), `src/core/srs.test.ts`

**Interfaces:**
- Produces in `types.ts`:
  - `StepKind = 'warm'|'learn'|'ask'|'practice'|'game'|'wrap'`
  - `ClassState { id: string; d: number; done: StepKind[]; ask?: number; moment?: { fen: string; played: [string,string]; best: [string,string] }; gameId?: string; end?: number; warmDay?: number }`
  - `Homework = { kind: 'puzzles'; theme: string; left: number } | { kind: 'lesson'; id: string }`
  - `AppState.cls?: ClassState; hw?: Homework; kept?: number`
- Produces in `klass.ts`:
  - `ORDER: StepKind[]`
  - `STEP_MIN: Record<StepKind, number>` = {warm:3, learn:4, ask:5, practice:5, game:8, wrap:2}
  - `LESSON_THEME: Record<string, Theme | null>` (the spec's table)
  - `GAME_FROM_PUZZLE: Theme[]` = ['fork','pin','skewer','discoveredAttack','hangingPiece','pawnEndgame','rookEndgame']
  - `ClassView { id: string; theme: Theme | null; line: boolean; steps: { kind: StepKind; done: boolean; minutes: number }[]; now: StepKind | null; finished: boolean; resume: boolean }`
  - `classFor(s: AppState, d: number): ClassView` (it mutates `s.cls`)
  - `markStep(s: AppState, kind: StepKind, d: number, extra?: { ask?: number; moment?: ClassState['moment']; gameId?: string }): void`
  - `homeworkFor(id: string): Homework`
  - `linePositions(lesson: Lesson): Puzzle[]` (two-move puzzles at the learner's line moves; the first learner move is skipped when no opponent move comes before it; at most 4, evenly spread)
  - `askPositions(lesson: Lesson, list: Puzzle[], st: PuzzleStats, rnd: () => number): Puzzle[]` (4 theme puzzles via `choosePuzzle`, avoiding repeats, or `linePositions` for a line lesson)
  - `gameStartFen(theme: Theme | null, lesson: Lesson, puzzle: Puzzle | null): { fen?: string; side?: Color }` (puzzle position after `moves[0]` for `GAME_FROM_PUZZLE` themes; the line's end for line lessons; `{}` otherwise)

- [ ] **Step 1: Write failing tests in `klass.test.ts`.** Use `fresh()` with `ready: true`. Assertions:
  - "new class uses the next lesson": for `start: 2`, `classFor(s, 100).id === nextLesson(s)`, `s.cls.d === 100`.
  - "fork class has all six kinds in order, warm only with due mistakes": `addSlip` once, then the kinds are `['warm','learn','ask','practice','game','wrap']`. Without slips, `warm` is missing.
  - "a piece lesson has no ask or practice": the `rook` class kinds are `['learn','game','wrap']`.
  - "an opening has ask but no practice": `italian` kinds are `['learn','ask','game','wrap']`, with `line: true`.
  - "castling asks 3": `linePositions(lesson('castling')).length === 3`. For each, `new Chess(p.fen).move(uci(p.moves[0]))` is legal, and `p.moves[1]` is the next line move.
  - "now is the first not done": after `markStep(s,'learn',100)`, `now === 'ask'`.
  - "class keeps its lesson when it is done elsewhere": set `s.done[id]=3` after creating it; `classFor(s,101).id` is unchanged, and `learn` is not done.
  - "carried class starts the day with its warm-up": on day 100 mark warm, learn and ask; on day 101 add a due slip; then `classFor(s,101).now === 'warm'` and `steps.find(warm).done === false`.
  - "no due mistakes on a new day drops warm": with warm done on day 100 and no slips due on 101, there is no warm step.
  - "finishing sets end and homework": mark all, with `wrap` last. Then `s.cls.end === d`, `classFor(s,d).finished === true`, and `s.hw` equals `homeworkFor(id)`. On `d+1` a new class starts with the next lesson.
  - "game step resumes a saved game": with `s.game` set, `classFor(...).resume === true`.
  - "all lessons done picks the fewest stars": all done with 3 stars except `pin` at 1, so the id is `pin`.
  - "theme table covers every lesson": `LESSON_IDS.every(id => id in LESSON_THEME)`.
  - "gameStartFen": fork plus a puzzle gives the FEN after `moves[0]`; mateIn1 gives `{}`; italian gives its line's end FEN and `side: 'w'`.
  - In `srs.test.ts`, "retiring a mistake counts it as kept": five right grades, then `s.kept === 1`.
- [ ] **Step 2: Run** `npx vitest run src/core/klass.test.ts src/core/srs.test.ts`. Expected: FAIL (no module).
- [ ] **Step 3: Implement `klass.ts`** and the `types.ts`/`srs.ts` changes. `restore()` needs no change, because new fields are optional.
- [ ] **Step 4: Run.** Expected: PASS, and the whole unit suite green.
- [ ] **Step 5: Commit** `feat(core): the class plan — one idea, six steps, homework`.

### Task 4: Session modes `set` and `test`, and the class tag

**Files:**
- Modify: `src/play/session.ts`, `src/play/session.test.ts`
- Modify: i18n `coach.*` (the new lines `testNext`, `lineGood`)

**Interfaces:**
- Consumes: `StepKind` (Task 3).
- Produces:
  - `Mode` adds `'set' | 'test'`.
  - `Options` adds `cls?: StepKind`, `max?: number` (fix mode: at most this many due positions), `set?: { step: 'ask'|'practice'; list: Puzzle[] }`, and `test?: Puzzle[]`.
  - The `Result` union adds `{ kind: 'set'; step: 'ask'|'practice'; right: number; total: number; badges?: string[] }` and `{ kind: 'test'; right: boolean[] }`.
  - Every result gets `cls?: StepKind`, copied from `opts.cls` by `done`.
  - `Session.skip(): void` (test mode: counts the position wrong and moves on).
  - `goalProgress` returns `{ kind: 'set', done, total }` in set mode.

- [ ] **Step 1: Write failing tests in `session.test.ts`.** Use a small fork puzzle such as `{ id:'t1', fen, moves:[opp, answer], rating: 1000, theme:'fork' }` built from the `fork` lesson's FEN.
  - "set practice runs every puzzle, then one result": a list of 2, both solved, gives one result `{kind:'set', step:'practice', right:2, total:2}`, and `puzzles.tried` increases by 2.
  - "ask: wrong move gives the computed reason first, then the hint, then the arrow": three wrong moves. `said` holds `coach.takeBack` plus a facts sentence (not `coach.pzWrong`), then the hint line, then an arrow is set. `puzzles.rating` is unchanged.
  - "ask: a first-try miss is saved as a mistake": `state.slips.length === 1`, with `played` equal to the wrong move.
  - "ask on a line position: a sound off-line move is good, but not saved". Use a fake engine scoring both moves 0, on a line puzzle from `linePositions(lesson('italian'))`. The move is taken back, `said` includes `coach.lineGood`, there are no slips, and the final `right` is 0 for that position.
  - "results carry the class step": `begin({mode:'learn', id:'rook', cls:'learn'})`, finish, and `results[0].cls === 'learn'`.
  - "fix with max stops after max": three due slips with `max: 2` end after 2 positions.
  - "test mode: one move each, no teaching, skip counts wrong": 2 positions, the first right and the second skipped, give `{kind:'test', right:[true,false]}`. `said` holds only `coach.testNext` lines, and there is no engine call.
- [ ] **Step 2: Run** `npx vitest run src/play/session.test.ts`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement.** Share the move loop with `puzzle` mode, the opponent's first move then the learner's turn, as `rushNext` does.
  - The `ask` wrong path uses `this.analyse(fen0, …)` and the existing facts→`explain(fs, lang, 'ask', 'bestMove')` path that `mistake()` uses, with `tries` 1/2/3 as specified.
  - Line positions call the judge first. Ask and test never touch `puzzles.rating`.
  - `coach.testNext` = "ठीक है, अगला।" / "Okay, next one."
  - `coach.lineGood` = "अच्छी चाल है। पर इस ओपनिंग में {move} खेलते हैं।" / "Good move. But this opening plays {move}."
- [ ] **Step 4: Run** the session tests and then the whole suite. Expected: PASS.
- [ ] **Step 5: Commit** `feat(session): guided and practice sets, placement test mode, class tag on results`.

### Task 5: Home is the class; Result "आगे"; the wrap screen

**Files:**
- Modify: `src/ui/screens/Home.tsx` (rewrite), `src/ui/screens/Result.tsx`, `src/ui/screens/BoardScreen.tsx` (lesson bar text for class steps), `src/ui/App.tsx` (the `done` handler marks steps; the wrap route)
- Create: `src/ui/screens/Wrap.tsx`, `src/ui/useClass.ts` (`runStep(kind)`: loads theme puzzles, builds options, starts the session with `cls`)
- Modify: `src/core/plan.ts` (keep `lastWeakness` and a new `coachLine(s, d, view)`; remove `todayPlan`, `PlanStep` and `MINUTES`), `src/core/plan.test.ts`
- Modify: i18n `ui.cls.*` (step names and subs, idea card, finished card, homework, wrap), and `ideas.<lessonId>` for all 40 lessons in both languages (one short line each)
- Create: `e2e/class.spec.ts`

**Interfaces:**
- Consumes: `classFor`, `markStep`, `homeworkFor`, `askPositions`, `gameStartFen`, `STEP_MIN` (Task 3); `Options.cls/set/max`, and `Result.cls` and `set` (Task 4).
- Produces:
  - `useClass(): { view: ClassView; run(kind: StepKind): Promise<void>; busy: StepKind | null }`
  - `coachLine(s: AppState, d: number, weak: Weakness | null, view: ClassView): CoachLine`. The keys are kept, with `ready.m` = the class minutes left.
  - App's `done`: when `r.cls` is set, it calls `markStep`:
    - for `set`, it stores `ask = right` when `step === 'ask'`;
    - for `game`, it stores `moment = slips[0]` and `gameId`;
    - `learn` is marked only when `r.kind === 'lesson' && r.id === cls.id`.

- [ ] **Step 1: Write failing tests.**
  - `plan.test.ts`: "coach line counts the class minutes left". With learn done on a fork class with no slips, the line is `{key:'ready', m: 5+5+8+2}`.
  - `e2e/class.spec.ts`:
    - "a fresh learner sees today's class with one main button": the idea card shows the lesson title, the steps list matches the spec order, and the main button reads "आगे: समझिए".
    - "a full class moves step by step". Seed a state on a fork class with learn done through `localStorage`/IDB using the helpers in `e2e/helpers.ts`, as other specs seed. Run ask by solving with the known answers, see Result "आगे: अभ्यास", then practice, game (resign or finish via the helper used in `journey.spec.ts`), and wrap. "क्लास पूरी करें" leads to the finished card with homework.
    - "class steps pass on when puzzles cannot load": `page.route('**/puzzles/*.json', r => r.abort())`, then pressing the main button on ask moves `now` to the game step, with a toast.
- [ ] **Step 2: Run them.** `npx vitest run src/core/plan.test.ts`, then `npm run build; npx playwright test e2e/class.spec.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Home: greeting and streak chip, the coach line, the idea card ("आज का विचार", title, `ideas.<id>`, "लगभग N मिनट", "k / n हो गए"), the step list (done/now/later, each row runnable), and the main button "आगे: {step}" (or "अपना खेल जारी रखें" when `resume`). The finished card has homework and "और खेलें".
  - Result: when `r.cls` is set, the main button is "आगे: {next step}" (`run(next)`, or the wrap route when next is `wrap`) and the secondary is "क्लास पर वापस". The game review button stays primary when a game was kept, with "आगे" next to it.
  - Wrap: `MiniBoard` with a coral played arrow and a teal best arrow, the SAN text, the homework line, "पूरी समीक्षा" (`openReview(gameId,'result')`) and "क्लास पूरी करें".
  - Homework: the puzzles kind runs `start({mode:'set', set:{step:'practice', list}})` with 3 puzzles and lowers `left` on its result. The lesson kind starts the lesson (`recall: true` for line lessons).
  - Lesson bar in class steps: "{title} · {step name}" with `k / n`.
- [ ] **Step 4: Run** the unit suite, then `npm run build` and `npm run e2e`. Fix the older e2e specs that expected the three-step plan (`e2e/journey.spec.ts`, `e2e/coach.spec.ts`). Expected: all pass.
- [ ] **Step 5: Commit** `feat(home): today's class — one idea, six steps, wrap and homework`.

### Task 6: Placement test

**Files:**
- Create: `scripts/build-placement.ts`, `src/content/placement.json`, `src/core/placement.ts`, `src/core/placement.test.ts`
- Modify: `src/ui/screens/Welcome.tsx`, `src/ui/App.tsx` (board allowed while not ready in test mode; the test result goes back to Welcome), `src/ui/screens/BoardScreen.tsx` ("पता नहीं" button in test mode), i18n `ui.wlc.*`
- Modify: `e2e/journey.spec.ts` and any spec that clicks through Welcome's level list (it is now behind "मुझे अपना स्तर पता है")
- Create: `e2e/placement.spec.ts`

**Interfaces:**
- Produces:
  - `placement.json`: `[id, fen, [opp, answer], rating, theme][]`, 6 rows in the order mateIn1 700, hangingPiece 900, fork 1100, backRankMate 1250, pin 1400, pawnEndgame 1600. Each is the nearest-rated puzzle, cut to its first 2 moves.
  - `placementFrom(right: boolean[]): { start: number; level: number; talk: 'less' | 'normal'; pz: number }`, per the spec's table: 0–1 gives {0,0,normal,600}, 2–3 {1,1,normal,800}, 4–5 {2,2,normal,1050}, 6 {2,3,less,1300}.
  - `PLACEMENT: Puzzle[]`.

- [ ] **Step 1: Write failing tests.**
  - `placement.test.ts`: the table at n = 0, 1, 2, 3, 4, 5, 6. Six rows. For each row, `new Chess(fen).move(opp)` then `.move(answer)` are legal.
  - `e2e/placement.spec.ts`:
    - "the test places a strong player in the middlegame": answer all 6 with the known moves read from the JSON. The result screen says the middlegame stage, and "पहली क्लास शुरू करें" opens the first middlegame lesson.
    - "skipping everything starts at the basics".
    - "leaving the test goes back to the welcome": press Escape on the board, and Welcome step 2 shows with no tabs.
    - "I know my level still works in under 30 seconds".
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Write the build script, run `node scripts/build-placement.ts` once, and commit the JSON.
  - Welcome steps: 0 welcome (unchanged); 1 the choice (test button, "मुझे अपना स्तर पता है" link); 1b the old level list; 2 the result "आप यहाँ से शुरू करेंगे: {stage}".
  - The test result sets `start`, `level` and `talk`; sets `puzzles.rating` only when `tried === 0`; sets `rating.value = START_RATING[level]` when no rated game has been played; and leaves `noHelp` alone.
- [ ] **Step 4: Run** the unit suite, then `npm run build` and `npm run e2e`. Expected: all pass.
- [ ] **Step 5: Commit** `feat(welcome): a six-position placement test`.

### Task 7: Galti ki copy

**Files:**
- Create: `src/ui/screens/Notebook.tsx`, `src/core/notebook.ts`, `src/core/notebook.test.ts`
- Modify: `src/ui/screens/Profile.tsx` (first row), `src/ui/screens/Play.tsx` (remove the My mistakes tile), `src/ui/App.tsx` (route), i18n `ui.nb.*`
- Create: `e2e/notebook.spec.ts`

**Interfaces:**
- Consumes: `Slip`, `phase` from `core/judge.ts`, `s.kept` (Task 3), and `Options.max` is not used here.
- Produces: `notebookRows(s: AppState, d: number): { fen; played: string; best: string; part: GamePhase; due: boolean; inDays: number; box: number }[]`. It sorts due rows first, then by days left. SAN comes from chess.js.

- [ ] **Step 1: Write failing tests.**
  - `notebook.test.ts`: "rows show SAN, part and when it comes back". A slip due today gives `due: true`; one due on d+2 gives `inDays: 2`, sorted after. `played`/`best` are SAN such as "Nd6+".
  - `e2e/notebook.spec.ts`: seed two slips. Me → "गलती की कॉपी" shows 2 entries and "आज की 1 दोहराइए". The "अंत" chip filters. With none due, the button is disabled and reads "आज कुछ नहीं, बढ़िया!".
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement** the screen as in the spec, section 8, and the mockup (chips, main button running fix mode over the due positions, entries with `MiniBoard` and arrows, the kept line).
- [ ] **Step 4: Run** the unit suite, then `npm run build` and `npm run e2e`. Expected: all pass.
- [ ] **Step 5: Commit** `feat(me): the mistake notebook`.

### Task 8: Docs and the full check

**Files:**
- Modify: `docs/PRD.md` (5 learner flow, 6.1 accept, 6.2 Home, 6.3 lesson bar in class steps, 6.5 → notebook, 6.11 Look), `START-HERE.md` if it names tabs

- [ ] **Step 1: Update the PRD sections** to match what was built, pointing at this spec.
- [ ] **Step 2: Run the full check.** `npx vitest run --maxWorkers=4`, `npx tsc -b --noEmit` (then delete `tsconfig.tsbuildinfo`), `npm run build`, `npm run e2e`, and the licence check script if present (`npm run licences`). Expected: all green. Show the real output.
- [ ] **Step 3: Take screenshots at 360×640** of every screen in both languages, and look at each one.
- [ ] **Step 4: Commit** `docs: PRD follows the coaching room`.
