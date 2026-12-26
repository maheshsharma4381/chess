# Coaching room: a coach's class, in a new look

Date: 2026-12-27. Status: approved by the owner ("haan theek hai, design doc banao aur shuru karo") after the mockups in the visual companion (`coaching-room-v2.html`).

## Why

The owner disliked the walnut-and-gold theme and felt that no page's flow was right. They asked how a professional chess coach teaches, and how that coach would build the app.

A coach does not hand a student five shops to choose from. They test the student first. Each class is about one idea, and the class always runs in the same order:

1. Warm-up on old mistakes.
2. The idea, shown on the board.
3. "You tell me": the coach sets positions and asks.
4. Practice.
5. A game where the idea comes up.
6. A short review and homework.

The coach also keeps a notebook of the student's mistakes and asks them again later.

Today the app has the pieces of this but not the order:
- The learner picks their own level.
- Home's three steps (lesson, practice, game) have nothing to do with each other.
- There is no "you tell me" step, no homework, and no visible mistake notebook.
- There are five tabs, so the learner decides alone what to do next.

## Goals

- **One look, "coaching room":** light paper ground, deep ink, one teal accent that matches the green board, and amber only for stars and streaks. It should feel like a classroom notebook, serious enough for adults and academies and warm enough for children.
- **Home is "Aaj ki class"** (today's class). It covers one idea, with up to six steps in a fixed order and one main button. The practice puzzles and the game belong to the same idea as the lesson.
- **A "you tell me" step:** the coach sets 4 positions on the idea. A wrong move gets a computed reason, then a hint, then the answer.
- **A short placement test** (6 positions) on first open, with "I know my level" kept as a way out.
- **"Galti ki copy"** (mistake notebook): every saved mistake, visible, with when it comes back.
- **Four tabs:** आज / Today, सीखें / Learn, खेलें / Play, मैं / Me.

## Non-goals

- No dark mode in this round. It can come later as a setting.
- No new lessons, no new puzzle data, and no new pieces or boards. The board woods and piece sets stay as they are.
- No change to how the coach judges moves, to the engine, or to the voice.
- No change to the coach card or the coach's class page beyond repainting them in the new look.

## Anti-goals (a failure even if it works)

- Anything on the board screen beyond what PRD 6.3 allows. The class shows its progress in the existing lesson-bar slot, not in a new panel.
- The coach stating a reason that was not computed. In the "you tell me" step, a wrong move is explained only from `facts`/`explain`, as in a coach game.
- A step that cannot be done offline in the APK. Puzzles are already local files.
- A learner losing a saved game because a class started.

## Constraints (from AGENTS.md)

- Interface text goes in `src/content/i18n/`. Hindi is in Devanagari, uses आप, and has at most two sentences at a time.
- Engine calls go through `Engine`, and voice through `Voice`/`Listener`.
- No new dependency. Mukta is already installed with all weights. Baloo 2 is dropped from the app, and its line in `LICENCES.md` goes if the package is removed.
- Data stays on the device.
- Tests come first. The work finishes with `npm test`, `npm run e2e` and `npm run build`.
- Touch targets are at least 44 px, contrast is at least 4.5:1, focus is visible, and "reduce motion" is respected.

## Approaches considered

1. **Repaint only.** Keep the screens and change the colours. It is cheap, but the owner's main complaint is the flow, so it fails the why.
2. **A new "class" screen beside the current Home.** Less risk, but it would leave two places that both claim to be "what to do today". This is the same confusion that exists now.
3. **Home becomes the class, the tabs shrink to four, and the look changes everywhere (chosen).** It reuses the existing session modes (lesson, fix, puzzle, free game) as the class steps. The class is a pure plan in `src/core`, like `todayPlan` today, so it is testable without a browser.

## The design

### 1. Look ("coaching room")

The tokens below replace the walnut palette in `src/ui/styles.css`. Hard-coded colours become tokens.

| Token | Value | Use |
|---|---|---|
| `--paper` | `#FAF7F0` | page ground |
| `--room` | `#F1ECE1` | board screen ground (a shade darker) |
| `--card` | `#FFFFFF` | cards, rows |
| `--line` | `#E7E1D3` | borders |
| `--ink` | `#1B2A41` | text; the "idea" card ground |
| `--soft` | `#5A6578` | secondary text |
| `--teal` | `#0F766E` (pressed `#0B5C56`, tint `#E3F1EE`) | main buttons, current step, focus ring, links |
| `--amber` | `#B45309` text on `#FDF3DC`; fill `#F5B83D` | stars, streak |
| `--coral` | `#C2410C` on `#FCE9DF` | a wrong move, "due today" |
| `--ok` | `#15803D` | done ticks |

- `color-scheme: light`.
- All text and headings use Mukta: 400 and 600 for text, 700 and 800 for headings.
- Main buttons are teal with white text and a 3 px darker bottom edge. Other buttons are white with a 1.5 px `--line` border.
- Radii: 14–16 px on cards and buttons.
- The coach's face ring states (listening, speaking, thinking) keep their meaning, recoloured to work on paper.
- The Result screen loses its walnut ground. The coach's class page (`.klass*`) and the coach card (`.ccard*`) are repainted with the same tokens.
- Accept: every text/background pair is at least 4.5:1, checked with a small script in the test suite over the token pairs. Nothing is cut off or scrolls sideways at 360×640.

### 2. Tabs

- `Tab = 'home' | 'learn' | 'play' | 'profile'`, labelled आज / सीखें / खेलें / मैं.
- **Puzzles** stays a route (`puzzles`) but leaves the tab bar. Play holds the coach game, the friend game, puzzles by theme and Puzzle Rush. The parent of `puzzles` becomes `play`.
- A new route, `notebook` (Galti ki copy), has `profile` as its parent.
- A new route, `wrap` (the class's last step), has `home` as its parent.

### 3. The class (pure, in `src/core/klass.ts`)

**Saved state** (on `AppState`, restored with defaults):
- `cls?: { id: string; d: number; done: StepKind[]; ask?: number; moment?: Moment; gameId?: string; end?: number; warmDay?: number }`
  - `id`: the lesson.
  - `d`: the day it started.
  - `done`: the steps finished.
  - `ask`: the "you tell me" positions answered right on the first try.
  - `moment`: the first slip of the class game.
  - `gameId`: the class game.
  - `end`: the day it finished.
  - `warmDay`: the day the warm-up was last decided.
- `hw?: { kind: 'puzzles'; theme: string; left: number } | { kind: 'lesson'; id: string }`
- `kept?: number`: mistakes retired from the notebook (five right answers), for the notebook's count.

**Which lesson:** `cls` is kept until it is finished, across days. A coach finishes the class it started.
- When there is no `cls`, or it finished on an earlier day, a new one starts with `nextLesson(s)`.
- When every lesson is done, the new one uses the lesson with the fewest stars, the first in path order on a tie.

**The idea's theme:** `LESSON_THEME: Record<lessonId, Theme | null>` maps each lesson to one of the 10 puzzle themes. This is my call; the chess expert checks it with the review packet.

| Lessons | Theme |
|---|---|
| checkmate, weakf7 | `mateIn1` |
| opera, sacrifice, deflection, openfile, smothered | `mateIn2` |
| values, defender | `hangingPiece` |
| fork | `fork` |
| pin | `pin` |
| skewer | `skewer` |
| discovered | `discoveredAttack` |
| backrank | `backRankMate` |
| opposition, square, breakthrough | `pawnEndgame` |
| lucena | `rookEndgame` |
| queenmate, tworooks, rookmate | `mateIn1` |
| The six piece lessons, check, stalemate, castling, enpassant, all openings | `null` |

**Steps:** `StepKind = 'warm' | 'learn' | 'ask' | 'practice' | 'game' | 'wrap'`. A step is in the class only when it has content. Kinds are always in this order.

| Step | When present | What it runs | Done when |
|---|---|---|---|
| `warm` दोहराना | due mistakes > 0 when the class is built for the day | fix mode over at most 3 due positions | the fix result arrives |
| `learn` समझिए | always | the lesson | its lesson result arrives |
| `ask` आप बताइए | theme ≠ null, or a line lesson (`goal === 'line'`: the openings and castling) with at least 2 usable positions | 4 guided positions, or as many as the line gives, up to 4 (see 4) | the set result arrives |
| `practice` अभ्यास | theme ≠ null | 6 puzzles of the theme, normal puzzle mode, rating counts | the set result arrives |
| `game` खेल | always | see below | a coach game result arrives |
| `wrap` समीक्षा और गृहकार्य | always | the `wrap` screen (see 6) | "क्लास पूरी करें" is tapped |

`warm` is decided once per day, recorded in `warmDay`. When the class is first built on a day (`warmDay !== d`):
- with due mistakes, `warm` is in the class and is removed from `done`, so a class carried over starts the day with its warm-up;
- with none due, `warm` is left out for that day.

It is not removed when the due positions run out during the day. `now` is always the first kind, in the fixed order, that is not done. A warm-up that comes back on day two is therefore the current step, ahead of the game.

**What moves the class forward:** only sessions started from the class. They carry `Options.cls: StepKind`: Home's main button, a step row, Result's "आगे" button, the `wrap` screen. A lesson opened from Learn, a game from Play, or the notebook's review never mark a class step. Result shows "आगे: …" only after a class-started session.

**The game step:**
- If a game is saved (`s.game`), the step resumes it. The button says "अपना खेल जारी रखें". This is today's behaviour, and nothing is lost.
- Otherwise a new coach game starts at `s.level`. Its start position depends on the lesson:
  - Lessons whose theme is fork, pin, skewer, discoveredAttack, hangingPiece, pawnEndgame or rookEndgame: from a puzzle of the theme, after the opponent's first move, with the learner to move. The puzzle is unseen and near the learner's puzzle rating. The game is unrated, as any game from a set position is today.
  - Mate themes (mateIn1, mateIn2, backRankMate) start from the normal position, because a mate puzzle ends the game in one or two moves.
  - Opening lessons: from the position at the end of the lesson's line, with the learner on the lesson's side. Unrated.
  - Others: the normal start position.
- A finished class-started coach game marks the step: a win, a loss or a draw all count.

**Pure API (names fixed for the plan):**
- `classFor(s, d): ClassView` gives `{ id, theme, steps: { kind, done, minutes }[], now: StepKind | null, finished: boolean }`. It creates or rolls `cls` on the state it is given; the caller saves.
- `markStep(s, kind, extra?)` adds the kind to `done`, stores `moment`, `gameId` and `ask` when given, and sets `end` when `wrap` is done.
- `homeworkFor(lessonId)` gives `{ kind:'puzzles', theme, left: 3 }` for theme lessons, otherwise `{ kind:'lesson', id }`. It is set when the class finishes.
- `askPositions(lesson, puzzles, st, rnd)` gives 4 `Puzzle`s:
  - Theme lessons: unseen theme puzzles nearest the learner's rating.
  - Opening lessons: 4 points in the line where the learner is to move. Each is built as a two-move puzzle: the opponent's previous line move, then the learner's line move. This reuses the puzzle machinery.

**Minutes shown:** warm 3, learn 4, ask 5, practice 5, game 8, wrap 2.

### 4. The "you tell me" step and practice (session)

The session gets one new mode, `set`. Its options are `set: { step: 'ask' | 'practice'; list: Puzzle[] }`. It plays the list in order without a result screen between positions, then calls `done({ kind: 'set', step, right, total, badges })`. `right` counts positions solved on the first try.

**`ask` (guided):**
- Right means the position's answer move, or any move that gives checkmate.
- Theme positions: any other move is wrong.
- Line positions: a move that is not the line's move is checked by the engine first, the same judge a coach game uses.
  - If it is not a slip, the coach says it is a good move but this opening plays {move}. It is taken back, and nothing is saved. It does not count as right on the first try.
  - If it is a slip, it is wrong, as below.
- A wrong move is taken back.
- Try 1: the coach says the computed reason. This is `explain(facts, lang, 'ask', 'bestMove')` from an engine analysis of the position, the same path a coach game uses. With no fact found it says so (`coach.help`).
- Try 2: the existing piece hint.
- Try 3: the existing arrow and "show" line.
- The puzzle rating does not change.
- A first-try miss is saved as a mistake (`addSlip`, with the position, the move played and the right move).

**`practice`:**
- Normal puzzle rules: two wrong tries show the answer, and the rating changes as now.
- A first-try miss is saved as a mistake.

**The lesson bar:** during class steps it reads "{idea title} · {step name}" with a count `k / n`. This uses the existing lesson-bar slot (PRD 6.3).

### 5. Home: "Aaj ki class"

From top to bottom:
1. Greeting and streak chip.
2. **Idea card** (ink ground): "आज का विचार", the lesson title, one line on the idea, "लगभग N मिनट", and "k / n हो गए".
   - The one line on the idea is a new per-lesson i18n key, `ideas.<id>`. If the key is missing, the line is left out.
3. The ordered step list, marked done / now / later. Done rows are compact.
4. One main button, "आगे: {step}".

The coach's computed line from today's plan (weakness or due count) stays as a small line under the greeting.

**When the class is finished**, the steps fold into a "आज की क्लास पूरी" card. Below it:
- a homework card ("गृहकार्य: {theme} की 3 पहेलियाँ" / "सबक दोबारा, याद से"), with a button that runs it;
- "और खेलें", which starts or resumes a coach game.

When the homework is done, the card says so.

**After a class step's result:** the Result screen's main button becomes "आगे: {next step}", which runs it, and the secondary button is "क्लास पर वापस". When the class is not running, Result is as today.

`todayPlan` and its tests are removed once Home no longer uses it. The coach-line logic it holds is kept as its own function.

### 6. The `wrap` screen (step 6)

- The class game's first slip moment (`cls.moment`) on `MiniBoard`, with the played move as a coral arrow and the better move as a teal arrow.
- The text "आपने: {san} · बेहतर: {san}". The SAN is computed from the FEN and the squares.
- With no moment: "इस खेल में कोई बड़ी गलती नहीं मिली।"
- The homework line.
- "पूरी समीक्षा" opens the existing game review when `cls.gameId` is kept.
- "क्लास पूरी करें" marks `wrap`, sets `hw`, and goes Home.

### 7. Placement test (first open)

**Welcome step 2** (after the welcome page) offers:
- a main button, "छोटा टेस्ट शुरू करें (लगभग 2 मिनट)";
- a link, "मुझे अपना स्तर पता है", which opens today's level list unchanged.

**The test** is session mode `test` with 6 positions from `src/content/placement.json`.
- That file is built by `scripts/build-placement.ts` from the existing CC0 puzzle files. Each position is the puzzle nearest a target rating, cut to its first 2 moves: the opponent's move, then the learner's first move. (fork and pawnEndgame have no puzzles that are 2 moves long.) In this data the first learner move of a puzzle is the only winning one, so judging that one move is fair.
- Themes and targets in order: mateIn1 700, hangingPiece 900, fork 1100, backRankMate 1250, pin 1400, pawnEndgame 1600.
- The learner makes one move per position. Right means the learner's move or checkmate.
- There is no teaching during the test. The coach says only a neutral "ठीक है, अगला।"
- A "पता नहीं" button (in the coach strip's button row, test mode only) skips a position and counts it as wrong.
- At the end: `done({ kind: 'test', right: boolean[] })`.
- The board route must be allowed while `s.ready` is false, in test mode only.

**Placement from the number right (n):**

| n | start | level | puzzle rating (if no puzzle tried yet) |
|---|---|---|---|
| 0–1 | 0 (basics) | 0 | 600 |
| 2–3 | 1 (openings) | 1 | 800 |
| 4–5 | 2 (middlegame) | 2 | 1050 |
| 6 | 2 (middlegame) | 3, talk "less", `noHelp` stays off (the learner can turn it on in Play) | 1300 |

The game rating start stays `START_RATING[level]`.

**After the test, Welcome step 3** shows "आप यहाँ से शुरू करेंगे: {stage}" and "पहली क्लास शुरू करें". That button sets `ready` and runs the class's first step.

PRD 6.1 accept becomes: "under 30 seconds with no typing on the 'I know my level' path; the test about 2 minutes".

### 8. Galti ki copy (`notebook` route)

**Profile (मैं)** gets a "गलती की कॉपी" row first, showing the counts due and total. It opens `notebook`.

**The notebook screen:**
- Heading, and the line "कोच इन्हें कुछ दिन बाद फिर पूछेगा। 5 बार सही, तो पक्की।"
- Chips: सब / शुरुआत / बीच / अंत. The part of the game comes from the position, using the same phase rule the app already uses for `skill`.
- A main button, "आज की {n} दोहराइए" (fix mode over the due positions). When none are due, it reads "आज कुछ नहीं, बढ़िया!" and is disabled.
- **Entries:** a mini board with arrows, "आपने: {san} · बेहतर: {san}", and a tag:
  - "आज" (coral) when due;
  - otherwise "{n} दिन में फिर" (amber), with "{box}/5 सही".
- At the end: "{kept} गलतियाँ पक्की हो गईं" when `kept > 0`. `grade` increments `kept` when it retires a mistake.

The old "My mistakes" tile on Play goes, because the notebook replaces it.

## Left to the builder

- Exact CSS layout, spacing and the copy of new i18n keys, within the rules above. English and Hindi are written together.
- How the session's `set` mode shares code with `puzzle` mode.
- E2E coverage:
  - the test path;
  - a full class: lesson → ask → practice → game → wrap, in the e2e environment;
  - the notebook;
  - the four tabs at 360×640.

## Calls I made (the owner can overrule)

- The lesson → theme table above.
- The class carries over to the next day until finished.
- The game step resumes a saved game first, so nothing is lost.
- A finished class gives homework from the same idea.
- The test's six themes, targets and placement table. Longer puzzles are cut to their first learner move. A 6/6 does not turn "no help" on.
- Mate-theme lessons play the class game from the normal position.
- An off-line but sound move in an opening's "you tell me" step gets "good move, but this opening plays…", with nothing saved.
- The warm-up is decided per day (`warmDay`) and comes back on a carried-over class.
- Only class-started sessions move the class forward.
- Castling counts as a line lesson and gets up to 3 "you tell me" positions.
- Mukta for headings, and Baloo 2 dropped.
- No dark mode this round.
