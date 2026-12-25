# Game Review Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** After every finished coach or friend game, a review screen re-analyses the game on the phone, marks every move, shows accuracy, lets the child step through every move, and the coach explains 2 or 3 key moments by voice.

**Architecture:** Finished games are kept per profile (last 20) with the child's taken-back first attempts. A pure module (`src/core/review.ts`) turns a game plus stored engine lines into marks, accuracy, key moments and "where to improve". A runner (`src/play/analysis.ts`) fills the engine lines through the `Engine` interface, resumably. A lazy-loaded React screen (`src/ui/screens/Review.tsx`) shows it.

**Tech Stack:** Vite 8, React 19, TypeScript strict, chess.js, Stockfish lite wasm (worker), Vitest (+ fake-indexeddb), Playwright (real engine in the browser).

**Spec:** `docs/superpowers/specs/2026-12-24-game-review-design.md` (read it; it is binding). Project rules: `AGENTS.md`.

## Global Constraints

- Nothing leaves the device; no new dependency; no server; graph and boards drawn with SVG/existing board code.
- Engine calls only through the `Engine` interface (`src/engine/engine.ts`); voice only through `Voice` (`src/voice/voice.ts`).
- The coach never states a reason that was not computed. With no fact: "no clear reason" plus the better move (mistakes), or the fixed good-move line (good moves).
- Nothing from the PRD 8.8 manner system (`levelShift`, `sittingMin`, manner state) is saved in a game record.
- All text in `src/content/i18n/hi.json` and `en.json` (never a `coach` key in `coach.*.json`). Hindi in Devanagari, at most two sentences at a time. Keys exist in both languages (the parity test enforces it).
- Six marks, exactly: `great` शानदार / Great, `good` अच्छी / Good, `ok` ठीक / OK, `inaccuracy` चूक / Inaccuracy, `mistake` गलती / Mistake, `blunder` बड़ी गलती / Blunder. "Mistake" and worse start at `SLIP_LOSS` (12).
- Keep the last 20 finished games per profile (`MAX_GAMES = 20`). Only games that reached an end (checkmate, stalemate, draw) in `free` or `friend` mode.
- Friend games: both sides reviewed as "सफ़ेद"/"काला"; never added to "मेरी गलतियाँ"; never change rating.
- The child's first attempt (a move the coach took back) counts for accuracy, key moments and "where to improve"; the move list shows the played line with a marker.
- Analysis budget: about 10 to 20 s for a 40-move game on a 3 GB phone. Default `ms: 150` per position, 2 lines.
- Works at 360 px; every control keyboard-reachable with a label; respects reduced motion. First load stays under 1 MB (the review screen is lazy-loaded).
- Commit messages end with a blank line then `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Checks for any task touching code: `npm run typecheck`, `npm test` (if memory errors: `npx vitest run --maxWorkers=4`; a Windows "reading 'config'" load error is a known glitch: re-run). UI tasks also: `npm run build` and `npm run e2e`.

## Review Focus

1. A coach game saved mid-way, the app closed, then resumed: the first attempts made before the restart must still be in the record (test in Task 1).
2. A game started from a position ("play on from here", openings): the record keeps the start position and the review replays from it, not from the normal start (tests in Tasks 1 and 2).
3. Leaving the review while analysis runs, then coming back: it continues where it stopped, does not redo finished positions, and never writes into another profile's state (tests in Tasks 4 and 5).
4. The last move ends the game (checkmate, stalemate): there is no engine line for the final position; a mating move is not marked as a loss, and a move into a stalemate from a winning position is (test in Task 2).
5. A very short game (fewer than 3 moves for a player in a phase): no phase number, no crash, no division by zero (test in Task 2).

---

### Task 1: Keep finished games and first attempts

**Files:**
- Create: `src/core/games.ts`, `src/core/games.test.ts`
- Modify: `src/core/types.ts` (types, `AppState.games`, `SavedGame.attempts`), `src/core/srs.ts` (`fresh()` gets `games: []`), `src/play/session.ts` (record attempts; push the record in `finish()` and `friendDone()`; results carry `gameId`), `src/play/session.test.ts`

**Interfaces:**
- Produces (in `src/core/types.ts`):
  ```ts
  /** A move the coach took back: the child's first try at position `ply` (half-moves from the game's start). */
  export interface Attempt { ply: number; uci: string; san: string; after?: Line[] | null }
  export interface GameRecord {
    id: string; date: number;            // date = today() day number, as elsewhere
    start?: string;                      // FEN when the game did not start from the normal position
    pgn: string;                         // the played line
    side: Color | null;                  // the child's side; null in a friend game
    opp: number | 'friend';              // coach level 0..3 the child chose (minLevel), or 'friend'
    result: 'w' | 'b' | 'draw';
    attempts: Attempt[];
    evals?: (Line[] | null)[];           // index i = position after i half-moves; filled by Task 4
    slipsAdded?: boolean;                // Task 4: review mistakes already added to "मेरी गलतियाँ"
  }
  ```
  `SavedGame` gains `attempts?: Attempt[]` and `start?: string`. `AppState` gains `games: GameRecord[]`.
- Produces (in `src/core/games.ts`): `export const MAX_GAMES = 20;` `export function addGame(s: AppState, r: GameRecord): void` (newest first, drops the oldest past 20), `export function gameById(s: AppState, id: string): GameRecord | undefined`, `export function newGameId(): string` (crypto.randomUUID with the same fallback as `src/data/store.ts` uses).
- Produces (in `src/play/session.ts`): `Result` `game` and `friend` kinds gain `gameId?: string`.

- [ ] **Step 1: Write failing tests**
  - `games.test.ts`: `addGame keeps newest first and at most 20` (add 21, expect length 20, first is the 21st, the 1st is gone); `gameById finds and misses`; `restore of an old state without games gives []` (via `restore` from `srs.ts`).
  - `session.test.ts` (use the file's existing fake engine and deps helpers):
    - `a coach take-back records the first attempt once`: with help on, a move judged a slip is taken back; `S.game.attempts` holds `{ ply, uci, san }` for that first try; a second wrong try at the same ply adds nothing.
    - `attempts survive save and resume`: begin with `resume` holding `attempts`; finish the game; the record's `attempts` include the old ones.
    - `a finished free game is kept with side, opp, result and gameId`: after checkmate, `S.games[0]` has `side`, `opp === minLevel`, `result`, `pgn`, and the `done` result's `gameId` equals its `id`.
    - `a game from a position keeps the start FEN`: begin `{ mode: 'free', fen }`, finish; `S.games[0].start === fen`.
    - `a friend game is kept with side null and opp 'friend'`.
    - `an abandoned game is not kept`: begin, make moves, begin something else; `S.games` stays empty.
    - `no manner value in the record`: after the encourage manner fires (existing test pattern), the record's keys are only those of `GameRecord`.
- [ ] **Step 2: Run** `npx vitest run src/core/games.test.ts src/play/session.test.ts` — expect FAIL (missing exports/fields).
- [ ] **Step 3: Implement.** Session keeps `private attempts: Attempt[]`, reset in `begin()` from `o.resume?.attempts ?? []`, and `private startFen?: string` (from `o.fen`, or `o.resume?.start`). In `mistake()`, only when `this.tries === 1` after increment (the first try at this ply), push `{ ply: <half-moves before the move>, uci, san }` before the board is undone. `yourTurn()` saves `attempts` and `start` in `S.game`. `finish()` (mode `free` only) and `friendDone()` build the record with `addGame` and pass `gameId` in `done`. Lessons, fix and puzzles keep nothing.
- [ ] **Step 4: Run** the same command — expect PASS; then `npm run typecheck` and `npm test`.
- [ ] **Step 5: Commit** `feat(play): keep the last 20 finished games with the child's first attempts`

### Task 2: Review rules (pure)

**Files:**
- Create: `src/core/review.ts`, `src/core/review.test.ts`

**Interfaces:**
- Consumes: `GameRecord`, `Attempt` (Task 1); `judge`, `win`, `phase`, `SLIP_LOSS`, `uciMove` from `src/core/judge.ts`; `facts`, `PRIORITY`, `FactId` from `src/core/facts.ts`.
- Produces:
  ```ts
  export type Mark = 'great' | 'good' | 'ok' | 'inaccuracy' | 'mistake' | 'blunder';
  export function markOf(loss: number, great: boolean): Mark;
  export function moveAccuracy(loss: number): number;
  export interface ReviewMove {
    ply: number; color: Color; san: string; uci: string;
    mark: Mark | null; loss: number | null;           // null until both positions are analysed
    best: { uci: string; san: string } | null;
    attempt?: { san: string; uci: string; mark: Mark | null; loss: number | null };
  }
  export interface PlayerSummary { accuracy: number | null; phases: Partial<Record<GamePhase, number>>; moments: number[]; weakness: FactId | null; theme: string | null }
  export interface Review { moves: ReviewMove[]; fens: string[]; players: Partial<Record<Color, PlayerSummary>>; done: number; total: number }
  export function positionsToAnalyse(r: GameRecord): { key: string; fen: string }[];
  export function buildReview(r: GameRecord): Review;
  export function themeFor(id: FactId): string | null;
  export function accuracyGain(games: GameRecord[], id: string): number | null;
  ```
  `positionsToAnalyse` keys: `p<i>` for position i of the played line, `a<ply>` for the position after an attempt. `players` holds only the child's side in a coach game, both sides in a friend game. `done`/`total` count analysed vs needed positions.

- [ ] **Step 1: Write failing tests** (build `Line[]` by hand; no engine):
  - `markOf thresholds`: `markOf(0,true)==='great'`, `markOf(2.9,false)==='good'`, `markOf(3,false)==='ok'`, `markOf(7,false)==='inaccuracy'`, `markOf(11.9,false)==='inaccuracy'`, `markOf(12,false)==='mistake'`, `markOf(24.9,false)==='mistake'`, `markOf(25,false)==='blunder'`, and `markOf(12,true)==='mistake'` (great only below SLIP_LOSS).
  - `moveAccuracy`: `moveAccuracy(0)===100`, `moveAccuracy(25)===37`, `moveAccuracy(12)===62`, never below 0. (Formula: `Math.round(100 * Math.exp(-loss / 25))`.)
  - `loss uses judge`: for each move, `loss` equals `judge(evals[i], uci, evals[i+1]).loss`, and `great` comes from `judge(...).kind === 'great'`.
  - `final checkmate is not a loss`: last move mates, `evals[n] === null` → that move's loss is 0. `move into stalemate from a winning position is a loss`: best win 90, result stalemate → loss 40 (`now` = 50).
  - `attempt replaces the move for accuracy and moments, not in the list`: a record with an attempt at ply 4 whose loss is 30 → `moves[4].san` is the played move, `moves[4].attempt.mark==='blunder'`, the player's accuracy uses 30 at ply 4, and `moments` includes 4.
  - `phases need 3 moves`: a 4-move game gives `phases.opening` only if the player has ≥ 3 moves there; nothing else.
  - `moments`: worst (largest loss ≥ 7) first in priority, turning point = the player's move after which the player's win chance stayed below 50 to the end (omitted if same as worst or none), good = a `great` move, else the `good` move with the lowest win chance before it if that is below 40; at most 3, returned in game order.
  - `weakness and theme`: across the player's mistake/blunder moves, the most frequent fact id from `facts()` excluding `threat`, `bestMove`, `worstPiece` (tie → higher `PRIORITY`); `themeFor('hangs')==='hangingPiece'`, `allowsFork`/`missesFork`→`fork`, `missesPin`/`breaksPin`→`pin`, `allowsMate`→`mateIn1`, `missesMate`→`mateIn2`, `backRankWeak`→`backRankMate`, `kingInactiveInEndgame`/`losesOpposition`/`passedPawn`→`pawnEndgame`, anything else → `null`.
  - `start FEN is used`: a record with `start` replays from it (`fens[0] === start`).
  - `partial evals`: with only some positions analysed, unanalysed moves have `mark: null`, `accuracy` counts only marked moves, `done < total`.
  - `accuracyGain`: positive difference (rounded) from the previous fully analysed game where the child played (`side !== null`); `null` when there is none or the difference is ≤ 0.
- [ ] **Step 2: Run** `npx vitest run src/core/review.test.ts` — expect FAIL.
- [ ] **Step 3: Implement** `src/core/review.ts` with the thresholds and formula above. Replay with chess.js from `start` (or the normal start). Use the attempt's `after` lines as the "after" side of `judge` for the attempt. Player win chance for the turning point: `win(evals[i])` from the side to move, converted to the player's view.
- [ ] **Step 4: Run** the test file — PASS; then `npm run typecheck` and `npm test`.
- [ ] **Step 5: Commit** `feat(core): review rules — marks, accuracy, key moments, where to improve`

### Task 3: Praise facts and "Why?"

**Files:**
- Modify: `src/core/facts.ts`, `src/core/facts.test.ts`, `src/core/explain.ts` (only if needed for the new ids), `src/core/review.ts`, `src/core/review.test.ts`, `src/content/i18n/hi.json`, `src/content/i18n/en.json`

**Interfaces:**
- Produces: `FactId` gains `'winsMaterial' | 'makesFork' | 'givesMate' | 'stopsThreat'` (add `PRIORITY` values below `missesFork`); `export function goodFacts(x: FactInput): Fact[]` in `facts.ts`; `export function whyText(r: GameRecord, rv: Review, ply: number, lang: Lang, attempt?: boolean): string` in `review.ts`.
- i18n: `facts.<id>.say` and `facts.<id>.ask` for the four ids; `review.goodMove` ("यह अच्छी चाल थी।" / "That was a good move."); `review.noReason` ("कोई साफ़ कारण नहीं मिला। बेहतर था {best}।" / "I found no clear reason. Better was {best}.").

- [ ] **Step 1: Write failing tests**
  - `facts.test.ts`: `goodFacts` finds `winsMaterial` (a capture of an undefended piece), `makesFork` (knight fork of king and rook, via `forkTargets`), `givesMate` (a mating move), `stopsThreat` (a move that removes the opponent's capture threat shown in `before`); returns `[]` for a quiet developing move.
  - `review.test.ts`: `whyText` on a blunder with a computed fact uses `explain` text; on a mistake with no fact gives `review.noReason` with the better move's spoken SAN; on a good move with a praise fact gives that fact's text; on a good move with none gives `review.goodMove`; for the opponent's move in a coach game (or Black in a friend game) uses facts from that side's view; at most two sentences.
- [ ] **Step 2: Run** `npx vitest run src/core/facts.test.ts src/core/review.test.ts` — FAIL.
- [ ] **Step 3: Implement** with the existing helpers (`load`, `pieces`, `forkTargets`, `VALUE`), and `explain()` for wording; add the Hindi/English templates.
- [ ] **Step 4: Run** the files — PASS; then `npm run typecheck`, `npm test` (the i18n parity test must pass).
- [ ] **Step 5: Commit** `feat(coach): praise facts and a reason for any move in the review`

### Task 4: Analysis runner

**Files:**
- Create: `src/play/analysis.ts`, `src/play/analysis.test.ts`

**Interfaces:**
- Consumes: `positionsToAnalyse`, `buildReview` (Task 2); `addSlip` from `srs.ts`; `Engine`.
- Produces:
  ```ts
  export interface RunOptions { ms?: number; onProgress?(done: number, total: number): void; save(): void; state: AppState; cancelled(): boolean }
  /** Fills r.evals and attempts' after lines, skipping what is already there. Resolves when done or cancelled. */
  export function analyseGame(engine: Engine, r: GameRecord, o: RunOptions): Promise<void>;
  export const ANALYSE_MS = 150;
  ```
- [ ] **Step 1: Write failing tests** (fake `Engine` that records calls and returns fixed lines):
  - `analyses every needed position once with 2 lines and ms 150`, calling `onProgress` after each.
  - `skips positions already analysed` (pre-fill half of `evals`; only the rest are asked).
  - `stops when cancelled and keeps what finished` (cancel after 3; `evals` has 3 filled; a second run asks only the rest).
  - `saves at least every 10 positions and at the end`.
  - `stores only 2 lines, first pv cut to 6 moves, second to 1`.
  - `final position of a finished game is stored as null without an engine call`.
  - `review mistakes go to My mistakes once`: in a coach game, after the run the child's `mistake`/`blunder` moves (attempt where present) are in `state.slips` via `addSlip`; `slipsAdded` becomes true; a second run adds nothing. A friend game adds nothing.
  - `writes only into the record it was given`: the runner never touches `state` other than `state.slips` (for coach games) — pin by passing a frozen copy of other fields.
  - One real-engine test using `nodeEngine()` (as `src/engine/engine.test.ts` does): a 4-ply game (1.f3 e5 2.g4 Qh4#) analysed; `buildReview` marks `g4` as `blunder`.
- [ ] **Step 2: Run** `npx vitest run src/play/analysis.test.ts` — FAIL.
- [ ] **Step 3: Implement.** Sequential `engine.analyse(fen, { lines: 2, ms })`; trim lines; write into `r.evals[i]` / `attempt.after`; `save()` every 10 and at the end; check `cancelled()` before each call; add slips after the last position for coach games (`side !== null`) when `!r.slipsAdded`.
- [ ] **Step 4: Run** — PASS; `npm run typecheck`, `npm test`.
- [ ] **Step 5: Commit** `feat(play): analyse a finished game on the phone, resumably`

### Task 5: Review screen — stepping through moves, entry points

**Files:**
- Create: `src/ui/screens/Review.tsx`, `src/ui/review/MoveList.tsx`, `src/ui/review/EvalGraph.tsx`, `e2e/review.spec.ts`
- Modify: `src/ui/ctx.tsx` (Route `'review'`, `reviewId: string | null`, `openReview(id: string, from: 'result' | 'profile'): void`), `src/ui/App.tsx` (route, lazy load with `React.lazy` + `Suspense`, `#review` without an id goes home), `src/ui/nav.ts` + `nav.test.ts` (`backFrom('review', origin, from)` returns `from`; `tabOf('review') === null`), `src/ui/screens/Result.tsx` + `Result.test.ts` (a main "गेम रिव्यू" button for `game` and `friend` results with `gameId`; remove the six mistake boards), `src/ui/screens/Profile.tsx` (a "पुराने गेम" list: date, opponent, result, accuracy once analysed; tap opens the review), `src/ui/styles.css`, i18n files.

**Interfaces:**
- Consumes: `gameById` (Task 1), `buildReview` (Task 2), `analyseGame` (Task 4), `MiniBoard` and its `arrows` (`src/ui/bits.tsx`).
- i18n (both languages): `ui.review` ("गेम रिव्यू"), `ui.pastGames` ("पुराने गेम"), `ui.noGames`, `review.analysing` ("जाँच रहे हैं… {done}/{total}"), `review.marks.<mark>` (the six names), `review.white` ("सफ़ेद"), `review.black` ("काला"), `review.vsCoach` ("कोच: {level}", level names as the strength picker), `review.vsFriend` ("दोस्त"), `review.stopped` ("कोच ने यहाँ रोका"), `review.first` ("पहली कोशिश: {san}"), labels for first/back/forward/last.

- [ ] **Step 1: Write failing tests**
  - `nav.test.ts`: `backFrom('review','home','profile')==='profile'`, `backFrom('review','play','result')==='result'`, `tabOf('review')===null`.
  - `Result.test.ts`: a `game` result with `gameId` renders the review button and no `.moments`; without `gameId` no button.
  - `e2e/review.spec.ts` (real engine; `fakeVoice`): play a friend game 1.f3 e5 2.g4 Qh4# → result → tap "गेम रिव्यू" → progress shows, then 4 moves listed with marks; `g4` shows "बड़ी गलती"; ArrowRight/ArrowLeft and the buttons move the board; tapping a move jumps there; the graph is present and tapping it jumps; leave mid-analysis (press back right after opening) and reopen from Profile → "पुराने गेम": it finishes without starting over (progress does not restart from 0); Android back / Escape from review returns to where it was opened; works at 360 px width (no horizontal scroll).
- [ ] **Step 2: Run** `npx vitest run src/ui/nav.test.ts src/ui/screens/Result.test.ts` and `npx playwright test e2e/review.spec.ts` — FAIL.
- [ ] **Step 3: Implement.** The screen builds the review from `gameById(s, reviewId)`, starts `analyseGame` with `cancelled` tied to unmount and to the profile id it started on, re-renders on progress, and calls `engine.stop()` on unmount. Board: `MiniBoard` at full width with a red arrow for a move marked inaccuracy or worse, a gold arrow for great/good, and a green arrow for the better move. Move list: numbered pairs, each move with its mark colour and short symbol from the app palette, the coach-stopped marker opening the first attempt. Graph: SVG polyline of the white-view win chance per position.
- [ ] **Step 4: Run** the tests — PASS; `npm run typecheck`, `npm test`, `npm run build`, `npm run e2e`.
- [ ] **Step 5: Commit** `feat(ui): game review screen with marks, move list and graph; entry from result and past games`

### Task 6: The coach in the review, summary and "try it yourself"

**Files:**
- Create: `src/ui/review/CoachPanel.tsx`, `src/ui/review/Summary.tsx`
- Modify: `src/ui/screens/Review.tsx`, `src/play/session.ts` + `session.test.ts` (`Options.reviewId`; a `fix` run with `reviewId` does one position and its `done` result carries `reviewId`), `src/ui/App.tsx` (a `fix` result with `reviewId` opens that review instead of the result screen), `e2e/review.spec.ts`, i18n files.

**Interfaces:**
- Consumes: `whyText` (Task 3); `PlayerSummary` (`accuracy`, `phases`, `moments`, `weakness`, `theme`), `accuracyGain` (Task 2); `useOpenPuzzle` (`src/ui/useOpenPuzzle.ts`) to open a theme; `voice.ready`/`voice.speak` from ctx.
- i18n: `review.listen` ("कोच से सुनो"), `review.skip`, `review.why` ("क्यों?"), `review.try` ("खुद कोशिश करो"), `review.accuracy` ("सटीकता"), `review.gain` ("पिछले गेम से {n} ज़्यादा"), `review.phase.opening|middlegame|endgame`, `review.improve` ("सुधार कहाँ करें"), `review.weak.<factId>` (one plain sentence per fact id that has a theme), `review.practice` ("इसकी पहेलियाँ खेलो"), `review.moment.worst|turn|good` (a short lead-in before the coach's reason).

- [ ] **Step 1: Write failing tests**
  - `session.test.ts`: `fix with reviewId does one position and returns reviewId` (no move to the next due slip).
  - `e2e/review.spec.ts`: after analysis, the coach steps through 2–3 moments by itself: each moves the board to the moment, and `window.said` gets the lead-in plus a reason (≤ 2 sentences each); "skip" stops speech and shows the list; "क्यों?" on `g4` speaks and shows a reason; the summary shows accuracy for both players in a friend game, phase numbers only where there are ≥ 3 moves, and "सुधार कहाँ करें" with a puzzles button when a theme matches; with the "मैं अच्छा खेलता हूँ" profile the best line and evaluation number show, with a beginner profile they do not; "खुद कोशिश करो" on a mistake opens the board at the position before it, and finishing it returns to the same review.
  - With no voice (`noVoice`), the coach's words appear as captions and the moments still advance.
- [ ] **Step 2: Run** the tests — FAIL.
- [ ] **Step 3: Implement.** Coach moments start by themselves once analysis is done (spec: they play first when the review opens); "skip" stops them, and "कोच से सुनो" plays them again; each moment: move the board, speak the lead-in + `whyText`, wait for speech to end, next. Comparison text only when `accuracyGain` is positive. Expert extras for `s.start >= 2` (the Welcome answers "अक्सर खेलता हूँ" and "मैं अच्छा खेलता हूँ" — check the Welcome mapping and use it): best line (up to 6 moves, spoken SAN) and evaluation (pawns, one decimal, or "मात {n} में").
- [ ] **Step 4: Run** — PASS; `npm run typecheck`, `npm test`, `npm run build`, `npm run e2e`.
- [ ] **Step 5: Commit** `feat(ui): coach moments, why, summary and try-it-yourself in the review`

### Task 7: Docs, size and timing

**Files:**
- Modify: `docs/PRD.md` (6.4 Result: review button replaces the six boards; a new "6.5a Game review" section summarising the spec; 11.1: the last 20 games with their analysis), `LICENCES.md` only if anything new was added (expected: nothing)
- Create: `docs/plans/game-review.md` (owner notes in simple Hinglish: what changed, how to try it, what was not tested — follow `docs/plans/pro-app-part1.md`)

- [ ] **Step 1:** Run and record real output: `npm run licences`, `npm run typecheck`, `npm test`, `npm run verify-content`, `npm run build`, `npm run e2e`. Measure first-load bytes before the engine (the method used for Part 1: built `dist/` assets loaded on the home screen) and confirm under 1 MB and that the review chunk is separate.
- [ ] **Step 2:** Time a 40-move game's analysis in desktop Chrome with 4× CPU throttling (Playwright CDP `Emulation.setCPUThrottlingRate`), report the seconds, and say plainly that a real 3 GB phone was not measured.
- [ ] **Step 3:** Write the PRD changes and the owner note; the note's "not tested" list must include: real phone/APK, real voice, analysis time on a 3 GB phone, Hindi review by a teacher, the reviewing chess coach's check of the new praise and weakness lines.
- [ ] **Step 4: Commit** `docs: game review in the PRD and notes for the owner`
