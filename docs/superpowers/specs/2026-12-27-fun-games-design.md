# Fun games ("खेल का मैदान"): design

Date: 2026-12-27. Status: approved by the owner ("design theek hai, design doc banao aur shuru karo"), after seeing the mockup in `.superpowers/brainstorm/7441-1798347923/content/fun-games.html`.

## Why

Most learners are children aged 8 to 14. The owner asked for "something interesting for students, so they don't get bored and it's fun". The daily class (spec 2026-12-27 coaching room) teaches well, but it is all lessons and serious games. Children come back to an app when it feels like play.

Each game below practises one thing a lesson teaches: how a piece moves, pawn play, spotting a free piece, and the three ways out of check. A child who plays them is still learning chess.

## Goals

- A "खेल का मैदान" (Games) page, opened from the Learn tab. It holds four short games that a child can finish in one to three minutes.
- Each game gives up to three stars, and the page shows the stars earned so far.
- Each of the four stages gets a "boss" game, a stage's final challenge. Winning it gives a badge, XP and a boss card.
- A card collection ("मेरे पत्ते"): one card per lesson, one per game and one per boss, 48 in all. Each new card is shown on the result screen.
- A short confetti burst on a new 3-star result and on a boss win, never under reduced motion.
- Works in Hindi and English, at 360 px, by keyboard, and with no voice.

## Non-goals

- A daily challenge: the daily class already is one.
- Leaderboards, playing against other people, or online play.
- New sound files or image files. Stars, rocks and card art are drawn in CSS or inline SVG by us, or use the existing piece sets.
- Locking stages. Lessons stay open as today. A boss is a final challenge, not a gate.
- Putting the games into the daily class. They are optional, for children and adults alike.

## Anti-goals (a failure even if it works)

- Comparing one child with another, or showing a child as "behind".
- Making the games a way around learning. Every game is chess practice with a coach line that teaches.
- Childish copy that puts adults off. The games are called "खेल" and the words stay plain and polite (आप).
- Naming feelings (AGENTS.md). "तीन तारे!" praises the work. "आप खुश हैं" names a feeling and is not allowed.

## Constraints (from AGENTS.md and the PRD)

- No new dependency, image, sound or data file without a licence check. This design adds none: the capture pool is drawn from the puzzle files we already ship.
- All interface and coach text goes in `src/content/i18n/`. Spoken Hindi is in Devanagari, simple and polite, at most two sentences at a time.
- Engine calls only through `Engine`. Voice only through `Voice` and `Listener`.
- The board screen shows only what PRD 6.3 allows. This design adds a "game bar" to 6.3, the same way the rush bar was added (see section 7).
- The coach never states a reason that was not computed.
- Everything stays on the device. No analytics.
- Test first. Finish with `npm test`, `npm run e2e` and `npm run build`.

## Approaches considered

1. **Every game as a new mode inside `Session`.** This reuses the board, voice, hint and result plumbing, but `session.ts` is already 995 lines and would grow by several hundred more.
2. **A separate game session class** that has the same surface as `Session` for `BoardScreen`. This is cleaner, but `BoardScreen` reads many `Session`-only getters, so it needs an interface pulled out first. That is a large refactor for no gain to the learner.
3. **Pure rules in `src/core/fun/`, with thin modes in `Session`.** The rules live in pure core modules: level makers, the shortest-path count, the pawn-race opponent, scoring and cards. `Session` gets one `mini` mode and one `boss` mode that only hand moves to those rules. **Chosen** (my call, since the owner leaves technical choices to me). The rules can be tested without a browser, `Session` grows a little, and the board, coach strip, result screen and voice are reused.

## The design

### 1. Where it lives

- The Learn tab gets a second tile under Openings: "खेल का मैदान", with the subtitle "खेलते-खेलते चालें पक्की कीजिए".
- It opens a new route, `games`.
- The `games` page lists the four games, then the four bosses, then a "मेरे पत्ते · {n} / 48" button that opens the `cards` route.
- Back from `games` goes to Learn. The board's exit button reads "खेल का मैदान" when the session started from `games`.
- Each game row shows its icon (an existing piece glyph from the current piece set), its name, a one-line rule and its stars. A locked row shows why it is locked.

| Game | Name (hi / en) | Opens | Stars shown on the page |
|---|---|---|---|
| Star hunt | तारे बटोरो / Star hunt | always | `★ {got} / {max}` across all its levels |
| Pawn race | प्यादों की दौड़ / Pawn race | always | levels won, 0 to 3 |
| Free capture | मुफ़्त का माल / Free piece | always | best round's stars, 0 to 3 |
| Save the king | राजा बचाओ / Save the king | after the `check` lesson | best round's stars, 0 to 3 |

### 2. Star hunt (तारे बटोरो)

- **Rule:** one white piece, some stars and some rocks are on the board. Collect every star in as few moves as possible.
- **Pieces:** rook, bishop, knight and queen. The page shows four small buttons, one per piece.
- **Levels:** 10 per piece, made by a pure, seeded function `starLevel(piece, n)`. There is no data file.
  - Each level has 2 to 6 stars and 0 to 6 rocks, and both counts grow with `n`.
  - Every star must be reachable. For the bishop, the stars sit on its square colour.
  - The level's `par` (fewest moves to collect every star) grows with `n`: about 2 at level 1 and about 9 at level 10.
- **Moves:** the piece moves as in chess.
  - Rocks block sliding pieces and cannot be landed on. A knight jumps over them.
  - A star is collected only when the piece lands on it. A star does not block.
- **Par:** worked out by `starPar(level)`, a breadth-first search over (square, stars left). There are at most 64 squares × 2⁶ star sets, so it is instant.
- **Stars:** at most `par` moves gives 3, `par + 2` gives 2, more gives 1.
  - Level `n + 1` opens after level `n` is finished with any stars.
  - "फिर से" (try again) restarts the level.
- **Game bar:** "{piece} · स्तर {n}", then "चालें {used} / {par}", then the stars collected.
- **Coach:**
  - On start: one line with the piece's rule, from the existing lesson texts or new short lines.
  - On a hint: where the nearest star is, using the BFS's next square.
  - At the end: the result.
  - There are no engine calls in this game.
- **Board:** stars and rocks are not chess pieces. `Session` keeps them as square sets, and `BoardScreen` draws a star or rock mark on those squares through a new read-only `session.mark(sq)`.
  - Inside `Session`, the board may model rocks as pieces that cannot be captured, so that chess.js blocks sliders. That is the builder's choice, but `pieceAt` must not show them as pieces, and only the hero piece can be picked up.
  - Every square label is spoken with its mark, e.g. "e4, तारा" / "e4, star".
- **Take back:** allowed. It undoes the last move and gives the star back.

### 3. Pawn race (प्यादों की दौड़)

- **Rule:** only pawns are on the board. The learner is white and the coach is black. Pawns move and capture as in chess, including the double step and en passant.
  - **Win:** be the first to reach the last rank, take every enemy pawn, or leave the other side with no legal move on its turn.
  - **Lose:** the same things happen to you.
- **Levels:**

  | Level | Pawns each | Coach |
  |---|---|---|
  | 1 | 3 (files c, d, e) | 1 ply, picks at random among moves that do not hand over a winning race |
  | 2 | 5 (files b to f) | 3 plies |
  | 3 | 8 (all files) | 4 plies |

- **Opponent:** a pure function `pawnReply(fen, depth, random)` in core, a small minimax. Its evaluation counts promotion, material, passed pawns and how far pawns have advanced. Stockfish cannot play positions without kings, so the engine is not used.
  - Level 3 must answer in under 1.5 s on a mid-range phone. If depth 4 is slower than that, the builder may lower it and must say so in the ledger.
- **Stars:** each level won is a star (0 to 3). The next level opens after a win. A loss offers "फिर से".
- **Game bar:** "प्यादों की दौड़ · स्तर {n}", then "आपके {a} · कोच के {b}" (pawns left).
- **Coach:**
  - On start: one rule line ("जो पहले आख़िरी लाइन तक पहुँचे, वो जीता।").
  - During play: says nothing unless asked.
  - On a hint: names a pawn that can run free, if the evaluation finds one. Otherwise it says the plain move.
  - At the end: the result.
- **Take back:** allowed. It undoes one move pair.

### 4. Free capture (मुफ़्त का माल)

- **Rule:** in 60 seconds, find the capture that wins a piece in as many positions as possible.
- **Pool:** puzzles from `hangingPiece.json` with rating ≤ 1200 whose first learner move is a capture. Today that is 183 positions.
  - The position shown is the puzzle's FEN after its first move. The answer is the puzzle's second move.
  - Only the first learner move is asked.
- **Round:**
  - A right move scores 1, and the next position comes after a short pause.
  - A wrong move shows the right arrow for about 1 s, then the next position comes. There are no lives.
  - Positions are not repeated within a round. The round starts with the easiest positions and gets slowly harder.
  - The builder should extend the rush code (clock, pool, no repeats), not copy it.
- **Stars:** 8 or more right gives 3, 5 or more gives 2, 2 or more gives 1. The best score is kept.
- **Game bar:** the clock, "{n} पकड़े", and no hearts. Hint and Take back are hidden, as in the rush.
- **XP:** 2 per right answer.

### 5. Save the king (राजा बचाओ)

- **Rule:** the white king is in check. The coach names one of the three ways out, and the learner must get out of check that way:
  - "राजा को चलाइए": move the king.
  - "बीच में रोकिए": block.
  - "चेक देने वाले को मारिए": capture the checking piece.
- **Positions:** 10 per round, made by a pure, seeded function `kingTask(seed)`.
  - Each position has a white king, one or two other white pieces, one black checking piece (rook, bishop or queen), and a black king placed legally.
  - The asked way must have at least one legal move.
  - A round asks each way at least twice.
- **Answers:**
  - A legal move of the asked kind is right. The king taking the checking piece counts as both "move the king" and "capture".
  - A legal move of another kind gets the coach line "ये भी बचाता है, पर इस बार {way}।" and the position resets. This counts as one mistake.
  - Illegal moves cannot be played, as everywhere.
- **Stars:** 0 or 1 mistakes gives 3, 2 or 3 gives 2, more gives 1. The best is kept.
- **Game bar:** "राजा बचाओ", then "{i} / 10", then the asked way as a short chip.
- **Opens:** after the `check` lesson has any stars. Locked text: "\"चेक\" सीखने के बाद खुलेगा".

### 6. Bosses (बॉस)

One boss per stage. A boss opens when every lesson in its stage has any stars. The locked row shows "{done} / {total}".

| Stage | Boss | Win | Lose |
|---|---|---|---|
| basics | "रानी से मात दीजिए": K+Q vs K from `8/8/4k3/8/8/2K5/8/3Q4 w - - 0 1` | checkmate within 15 of the learner's moves | 15 moves used, stalemate, or the queen is lost |
| opening | "अच्छी शुरुआत": a game against the coach at level 1 from the start position, learner white | after the learner's 10th move: both knights and both bishops are off their first squares, the learner has castled, and the learner's material is not below the coach's | any of these fails at move 10, or the game ends before then without a learner win |
| middlegame | "तीन वार": three puzzles in a row, one each from fork, pin and discovered attack, each rated 1000 to 1300 | all three solved with no wrong move | one wrong move ends the boss |
| endgame | "हाथी से मात": K+R vs K from `8/8/8/4k3/8/8/8/R3K3 w - - 0 1` | checkmate within 25 of the learner's moves | 25 moves used, stalemate, or the rook is lost |

- **Opponent:** the coach plays through `Engine` at full strength in the two mating bosses, and at level 1 in the opening boss.
- **Hints:** allowed. **Take back:** not allowed.
- **A boss is its own simple path, not a coach game.**
  - The coach does not stop on a slip and does not take moves back.
  - There is no automatic easing (`adapt`), and "easier" or "harder" does not change the boss.
  - Every move the learner plays counts towards the move limit.
  - This way, the lose conditions can really happen.
- **A boss is not a real game.** It does not change the rating, `wins[]`, the game list or Game Review, the mistake notebook, `skill`, or game XP. It gives only the boss rewards below. A K+Q mate must not count as beating the coach at full strength.
- **When the opening boss is judged:** after the coach replies to the learner's 10th move. Material uses the usual values (1, 3, 3, 5, 9). The loss line names the first test that failed, in this order: development, then castling, then material.
- **Game bar:** dark (ink) background, "👑 बॉस", then the goal, then the moves left. The crown is the Unicode glyph in text; no image is added.
- **Coach:**
  - The start line says the goal and the reward ("…तो बैज मिलेगा"), not "the next stage opens".
  - On a loss: one line naming what ran out (moves, or the piece lost), then "फिर से".
- **Reward on the first win:** 50 XP, a badge (`boss_basics`, `boss_opening`, `boss_middlegame`, `boss_endgame`), the boss card and confetti. Wins after the first give 10 XP.

### 7. Board screen (PRD 6.3 addition)

PRD 6.3 gets this line:

> In a game from खेल का मैदान (6.6a), a game bar in the lesson bar's place: the game's name and level, its count (moves, time or score) and its stars; a boss bar is dark. In timed games Hint and Take back are hidden.

Speak stays in every game, as in the rush. The tip and Space-to-listen behave as on any board.

### 8. Result screen

A new outcome kind, built by the builder from these fields:

```
{ kind: 'mini'; game: 'stars' | 'pawns' | 'capture' | 'king' | 'boss';
  piece?, level?, stage?, won: boolean, stars: number, score?: number,
  best?: number, newCard?: string, badges?: string[] }
```

The result screen shows:
- the stars, as large amber stars;
- a line with the count (e.g. "3 चालें, सबसे कम में"), plus the XP gained;
- a "नया पत्ता" card when `newCard` is set;
- new badges, as today;
- confetti when this result first reaches 3 stars in that level or round, or on a boss's first win, never under reduced motion.

Buttons:
- **Main:** "अगला स्तर" when a next level exists and has just opened. Otherwise "फिर से".
- **Second:** "खेल का मैदान".

Lesson results also show "नया पत्ता" the first time a lesson is finished.

### 9. Cards (मेरे पत्ते)

- **48 cards in all:**
  - 40 lesson cards: the lesson's piece glyph, its title and its `ideas.<id>` line, which already exist in i18n.
  - 4 game cards: one new line each, earned on the first finish of any level or round with at least 1 star.
  - 4 boss cards: one new line each.
- **Earned** is derived from the saved state (`done`, the games' records, the boss wins). No card list is stored. `cardsOf(state): string[]` is pure.
- **Telling a card is new:** compare `cardsOf` before and after a result.
- **The `cards` route:** a grid of cards, two across at 360 px. A locked card shows a grey back with how to earn it. Opening a card shows it large with its line. A card is read by a screen reader as "{title}, {line}" or "बंद, {how}".

### 10. Saved state

Add to `AppState`, as optional fields, so that old profiles load unchanged:

```
fun?: {
  stars: Record<string, number>;      // "stars:n:3" -> best stars for that level
  pawns: number;                      // highest pawn-race level won, 0..3
  capture: number;                    // best free-capture score
  king: number;                       // best save-the-king stars
  boss: Partial<Record<Stage, number>>; // day of the first win
}
```

- **XP for star hunt:** 5 for each new star, counting only improvement.
- **XP for the other games:** pawn-race win 10, free capture 2 per right answer, save the king 1 per right answer, boss as in section 6.
- **Badges:** the four boss badges join `RULES` in `rewards.ts`.
- **Day credit:**
  - Every finished game level, round or boss attempt adds 1 to a new optional `fun` count in that day's `DayLog`.
  - So a day on which a child only played games still keeps the streak and counts as an active day in "इस हफ़्ते".
  - It does not count as a lesson, a game or a puzzle, and it does not move the daily class.

### 11. Text

- All new strings go under `ui.fun.*` and `coach.fun.*` in both `hi.json` and `en.json`.
- Spoken lines have at most two sentences.
- The game, piece and way names are as written above.

### 12. Docs

- **PRD:**
  - New 6.6a "खेल का मैदान".
  - 6.3 gets the game bar line.
  - 6.4 gets the result additions.
  - 6.8 gets the cards row on the Games page and the badges.
- **`LICENCES.md`:** unchanged, since nothing new is added. The builder must confirm this in the final check.

## Left to the builder

- The exact seeded generators (`starLevel`, `kingTask`), within the ranges above, pinned by unit tests: solvable, par in range, legal, and the asked way available.
- How rocks are modelled inside `Session`.
- The pawn-race evaluation weights, and whether level 3 needs depth 3 for speed.
- The card art layout, within the coaching-room tokens.
- The exact wording of the new lines, following the language rule.

## Calls I made (the owner can overrule)

- The games are open to adults as well, and never forced into the class.
- No stage locking. A boss gives a badge and a card, not access.
- Star hunt, pawn race and free capture are always open. Save the king opens after the `check` lesson.
- Star hunt shows a star total on the page, not three stars, because it has 40 levels.
- Pawn race: a side with no legal move loses. This is a common rule in children's pawn games, and the coach says it at the start.
- Free capture has no lives, only the clock, so it is gentler than the Puzzle Rush.
- The mockup's "अगला स्टेज खुलेगा" line becomes "बैज मिलेगा", since stages are not locked.
- These were settled after the builder check:
  - Bosses do not stop on slips or take moves back, and they are not counted as real games.
  - Games keep the streak, but they are not lessons or games.
  - The opening boss is judged after the coach's reply to move 10.
  - In Save the king, the king taking the checking piece counts as both "move the king" and "capture".
