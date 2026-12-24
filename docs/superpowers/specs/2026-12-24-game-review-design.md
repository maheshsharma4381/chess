# Chess Coach: game review after every game

Date: 2026-12-24. Owner decisions from the conversation of that date. Builds on Part 1 (`2026-12-23-pro-app-design.md`, merged to main).

## Why

The owner wants people to recommend this app first for chess coaching, at every level, including experts. Today a game ends with a result screen that shows up to six mistakes as small boards with a red arrow (played) and a green arrow (better). The child cannot step through the game, does not hear why a move was bad, never hears praise for a good move, and has no single place that says where to improve. The owner: "chess.com me review kaise hota hai woh sahi hai, but isme coach wala bhi add karna hai" and "ye coach centric app hai, toh improvement kaha karna hai ye janna jaruri hai".

So: a full game review of the kind big chess apps have, in our own look and words, plus our coach, who explains the key moments by voice.

## Goals (owner decisions)

1. **Both ways of reviewing.** The coach explains the 2 or 3 most important moments, and the child can also step through every move.
2. **Correct analysis is worth a wait.** A 10 to 20 second wait for a deep re-analysis of the whole game is fine.
3. **Accuracy for everyone.** Every player sees an accuracy score, because knowing where to improve matters in a coach-first app.
4. **Same-phone friend games get a review too** (this follows from goal 2: those games have no engine during play).
5. **Approach 1** (below): re-analyse on the phone after the game.

## Non-goals

- No server analysis, no cloud engine, no internet call. Nothing leaves the device.
- No AI answers to open questions (that is PRD 8.7, Phase 5 only).
- No review of lessons or puzzles. Only games that reached an end (win, loss, draw).
- No sharing or exporting games in this work.
- No new dependency for the graph or the board (draw with SVG and the existing board code).

## Anti-goals (a failure even if it works)

- A review that shames a child: red everywhere, a low number with nothing kind or useful next to it.
- The coach stating a reason that was not computed (AGENTS "Never"). If no fact is found, the coach says so and only names the better move.
- A silent 20-second wait: the screen must show progress and stay usable.
- A review that makes a 3 GB phone stutter, or blocks the rest of the app while it runs.
- Copying another app's look, names, icons or colours. Use our walnut, maple and gold look and our own Hindi and English words.
- Anything from the PRD 8.8 manner system saved with a game (AGENTS "Never").

## Approaches considered

1. **Re-analyse the whole game on the phone after it ends (chosen).** The same engine the coach uses (through the `Engine` interface) analyses every position once the game is over. It takes 10 to 20 seconds; the result is saved with the game, so opening it again is instant. Covers friend games. Offline, free, nothing leaves the phone.
2. **Show only what was analysed during the game.** Instant, but the coach's own moves and friend games were never analysed, and the in-game search is shallow. Rejected: the owner asked for correct analysis.
3. **Analyse on a server.** Fast and deep, but the game leaves the phone, which breaks the "data only on the device" rule for Phases 1 to 4, and may cost money. Rejected.

## The review in detail

Items marked **(my call)** are proposals the owner did not decide; the owner can change any of them.

### When it appears

- The game result screen gets a large **"गेम रिव्यू" / "Game review"** button. The review does not start by itself, so a child who wants another game is not held up. **(my call)**
- The existing six small mistake boards on the result screen are removed: the review covers them better, and fewer things on the result screen keeps it simple. The result screen keeps: result, rating change, new badges, and the buttons. **(my call)**
- Profile gets **"पुराने गेम" / "Past games"**: the last 20 finished games of this profile, newest first (date, opponent: coach level or "दोस्त", result, accuracy once reviewed). Tapping one opens its review. **(my call: 20)**

### Analysis

- Runs after the child taps the review button (or opens a past game that was never reviewed). Every position of the game is analysed through the `Engine` interface, best line plus a second line (needed for "only good move" and for the "great" mark).
- Budget: a 40-move game (80 positions) should finish in about 10 to 20 seconds on a 3 GB Android phone. The builder picks the per-position depth or time to hit that, and measures it.
- While it runs: a progress bar ("जाँच रहे हैं… 34/80") and the board already showing the game, so the child can step through moves before the marks arrive. Marks fill in as positions finish. **(my call)**
- Leaving the screen stops the analysis; coming back continues from where it stopped. Results are saved per position as they finish.
- The coach's in-game search must not run at the same time (one engine, one search at a time, as today).

### Move marks

Every move (both sides) gets one of six marks, from how much win chance it lost (the existing `win()` in `judge.ts`):

| Mark (hi / en) | Meaning |
|---|---|
| शानदार / Great | the only good move in the position (as `judge` "great" today) |
| अच्छी / Good | best or near best |
| ठीक / OK | a small loss |
| चूक / Inaccuracy | a noticeable loss |
| गलती / Mistake | a big loss |
| बड़ी गलती / Blunder | a game-changing loss |

The thresholds are left to the builder, with one rule: "Mistake" and worse must line up with the in-game slip (`SLIP_LOSS` = 12), so the review never calls fine a move the coach stopped the child for, or the reverse. Our own colours and small symbols, from the app's palette. Opening "book" moves are not marked separately in this work.

### Accuracy

- One accuracy number per player, 0 to 100, from the win chance lost on each move (a per-move score, then averaged). The formula is ours, written down in code with tests; the builder may follow published ideas but must not copy code.
- Shown on the review's summary for every player, with a kind comparison: "पिछले गेम से 6 ज़्यादा" when it went up, and no comparison text when it went down. **(my call)**
- Accuracy per phase (opening, middle game, endgame) using the existing `phase()`. A phase with fewer than 3 of the player's moves shows no number. **(my call)**

### The coach's key moments (2 or 3)

Chosen for the reviewed player (the child; in a friend game, both players get their own):
1. The biggest loss (the worst mistake).
2. The turning point: the move after which the game went the other way (win chance crossed 50 against the player), if it is not the same move.
3. One good moment: a "Great" move, or else the player's best move in a hard position. Always included if one exists, so the review never only lists faults.

For each moment: the board shows the position, the move played (red arrow for a mistake, gold for a good one) and the better move (green arrow). The coach speaks at most two sentences (AGENTS language rule), built from computed facts (`facts.ts` + `explain.ts`). The same words show as text under the board, because the review screen is not the board screen. With no fact found, the coach says that no clear reason was found and names the better move.

Order: the coach's moments play first when the review opens ("कोच से सुनो"), and the child can skip to the full move list at any time. **(my call)**

### Stepping through every move

- Move list (numbered, both sides, each with its mark), forward and back buttons, first and last, and keyboard arrows. Tapping a move jumps there.
- A graph of the game (who was ahead, move by move) drawn in SVG. Tapping the graph jumps to that move.
- On any move: the better move as a green arrow when the move was an inaccuracy or worse. For players who chose "मैं अच्छा खेलता हूँ" or "अक्सर खेलता हूँ" in Welcome, the best line (up to 6 moves) and the evaluation number also show. **(my call)**
- **"क्यों?" / "Why?"** on any move asks the coach, using the same facts path as during a game.
- **"खुद कोशिश करो" / "Try it yourself"** on a mistake: the board goes to the position before it and the child tries to find a better move; the coach confirms or gives a hint (as "मेरी गलतियाँ" does).

### Moves the coach took back (owner decision)

With help on, the coach stops a bad move, takes it back, and the child tries again, so the saved game holds only the corrected move. The owner decided: **the child's first attempt counts.**
- The move list shows the game as it was played (the corrected moves), with a small marker on each move where the coach stopped the child. Tapping the marker shows the first attempt, its mark and the better move.
- Accuracy, the coach's key moments and "Where to improve" use the first attempt in place of the corrected move at those points.
- So the game record must keep every taken-back attempt (the move and the position before it), across save and resume, and in the 20 saved games. Help taken by the child (hint, take back) is not an attempt and is not recorded here.

### Praise and "Why?" on a good move **(my call)**

`facts.ts` mostly explains what went wrong. Add a small set of computed praise facts, each tested, with Hindi and English templates: wins material, makes a fork (the existing `forkTargets`), gives or sets up mate, stops the opponent's threat. When none applies, the coach says a fixed line without a reason ("यह अच्छी चाल थी।" / "That was a good move."), never the "no clear reason, better was…" fallback. "क्यों?" on the coach's moves, or on the other player's moves in a friend game, uses the same facts from that side's view. The new templates go to the reviewing chess coach with the rest of the coach text.

### "मेरी गलतियाँ" from the review **(my call)**

In coach games, moves the review marks "गलती" or "बड़ी गलती" are added to the child's "मेरी गलतियाँ", the same way in-game slips are today: no duplicate when the same position is already there or the review is opened again, and the existing cap applies. A successful "खुद कोशिश करो" counts as a correct answer for that position. Friend-game mistakes are never added.

### Where to improve

The last part of the summary. **(my call for the details)**
- Accuracy by phase.
- One plain sentence about the most common computed fact across the player's mistakes in this game (for example the `hangs` fact: "आप मोहरे बिना बचाव के छोड़ देते हो").
- A button to practise that theme in Puzzles, through a small table from fact ids to the puzzle themes we have (`hangs` → `hangingPiece`, `allowsFork`/`missesFork` → `fork`, `missesPin`/`breaksPin` → `pin`, `allowsMate`/`missesMate` → `mateIn1`/`mateIn2`, `backRankWeak` → `backRankMate`, endgame facts → `pawnEndgame`/`rookEndgame`). No button when no theme matches.

### Levels of player

Every player gets every feature; what changes is the order and the words. A beginner hears the coach's moments first and short words. A stronger player also sees evaluation numbers and best lines (above). **(my call)**

### Friend games

Both sides are reviewed and shown as "सफ़ेद" and "काला". Their mistakes are not added to any profile's "मेरी गलतियाँ", and they never change rating, because we do not know which child played which side. **(my call)**

## Data (on the device only)

- Per profile, the last 20 finished games: moves (PGN), the taken-back first attempts (see above), the side the child played (or friend), the opponent (coach level or friend), result, date, and, once analysed, per-position evaluation and per-move mark. Older games drop off. Unfinished games and abandoned games are not kept.
- Nothing from the PRD 8.8 manner system, no voice, no names. Lives in the profile's state with the existing store, so it goes with the profile when the profile is deleted.
- Part 2 (sync) decides later whether past games sync. Until then they stay on the phone.

## Constraints

- AGENTS "Never" list binds, especially: engine calls only through `Engine`; voice only through `Voice`; no reason that was not computed; nothing of 8.8 saved; all text in `src/content/i18n/` (Hindi in Devanagari, at most two sentences at a time); licences checked for anything new.
- Works at 360 px width; every control reachable by keyboard with a spoken label; respects reduced motion.
- First load stays under 1 MB: the review screen may be loaded only when opened.
- Analysis must not freeze the screen (it already runs in the engine worker; the main thread only collects results).

## PRD changes to record

- 6.4 Result: the six mistake boards give way to the review button.
- New screen section after 6.5: Game review (this document).
- 11.1 Local data: the last 20 games with their analysis.

## Left to the builder

- Mark thresholds (with the `SLIP_LOSS` rule above), the accuracy formula, per-position depth or time, and the graph's look.
- Exact layout of the review screen at 360 px and on a wide screen, within the app's look.
- How "Try it yourself" reuses the existing fix mode.
- Whether the in-game analysis of the child's moves seeds the re-analysis to save time.
