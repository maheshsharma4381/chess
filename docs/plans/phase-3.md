# Phase 3: free content

Goal (PRD 14): openings explorer, puzzles, content scripts, lessons up to 40. Accept: `verify-content` passes; a chess coach has reviewed the lessons.

Built
1. `scripts/build-openings.ts`: downloads lichess chess-openings (CC0), writes `src/content/openings.json` (3,865 named lines, keyed by position, loaded only when needed). Openings screen: search, step through the line, "Learn with the coach" where a lesson exists, otherwise "Play from here". The coach names the opening once in a free game.
2. `scripts/build-puzzles.ts`: reads the Lichess puzzle file (CC0, about 300 MB, not committed), keeps popularity 90+, 1,000+ plays, rating deviation 90 or less, rating 600 to 1,800; 400 per theme spread over ratings; one file per theme under 100 KB in `public/puzzles/`. Puzzles start near the learner's level; the level moves with each result (Elo, K = 32). A different final mate in 1 counts as right.
3. 22 new lessons (40 in all): check, checkmate, stalemate, castling, piece values, en passant; Ruy Lopez, Scotch, French, Sicilian, King's Indian; skewer, discovered attack, deflection, weak square f7, remove the defender, two rooks on an open file, smothered mate; mate with two rooks, mate with a rook, rule of the square, pawn breakthrough. `verify-content` passes for all 40.

Differences from the PRD list
- Philidor: the defence is a draw with several equal moves, so the app cannot check one right answer. Replaced by "mate with a rook". It can come back when lessons can have a "hold the draw" goal.
- Trading when ahead: no position with one clearly best trade was found that the checker accepts. Replaced by "remove the defender". Pawn structure is taught through the pawn breakthrough.

Not done by the agent (needs people)
- A chess coach's review of all 40 lessons (`reviewedBy` in `lessons.json`; `verify-content --release` refuses to pass without it).
