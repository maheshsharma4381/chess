# Opening explorer: all openings, real reply odds, practice against them

Date: 2026-12-29.

## Why

The owner opened "Openings" and saw only a search box. They asked for two things:
- every opening listed;
- the coach to show what the other side can play, with how likely each move is, and to take them through the game
  from there.

The owner left the design decisions to me ("khud decide karo").

## What exists

- `src/content/openings.json`: 3,865 named lines in 149 families, from lichess-org/chess-openings (CC0). Today they
  are reachable only by search (`src/ui/screens/Openings.tsx`).
- The opening page shows a small board you can step through, plus "learn with the coach" (when a lesson exists)
  and "play from here".
- The game session (`src/play/session.ts`, `reply()`) picks the coach's move with the engine at the player's
  strength. Lesson lines use a fixed "book".

## Goals

1. **All openings, without searching.** With the search box empty, the page lists:
   - the most played openings at the chosen level first;
   - then every family A–Z.
   Tapping a family lists its named lines, most played first. Search stays as it is.
2. **Reply odds.** On an opening, at the position on the board, a panel lists the moves played there and the share
   of games for each, for example "e5 · 41%". Tapping a move plays it, so you can walk on past the named line while
   data lasts. Each move also gets the engine's verdict: अच्छी, ठीक or कमज़ोर. The verdict comes from the score lost
   against the engine's best, computed through the `Engine` interface. It is not written by hand.
3. **Level.** There are three levels: शुरुआती (Lichess rating under 1400), बीच के (1400–1799) and मज़बूत (1800+).
   - A game counts for a level when the two players' average rating falls in it.
   - The default is the level nearest the player's own rating; a chip changes it.
4. **Practice the opening with the coach** (the "whole game"):
   - Two buttons: play as white or as black.
   - The game starts from the initial position. While the game is still on the chosen opening's line, the coach
     plays the line's moves, so a Sicilian practice really reaches the Sicilian.
   - After that, while the data has the position, the coach answers with a move drawn at random, weighted by the real
     shares at the chosen level.
   - When the data runs out, the coach plays on with the engine at the player's strength, as in any free game.
   - The usual coach still stops you on a mistake and explains it from computed facts.
   - At most once per opening phase, the coach may say how common its reply is ("यहाँ ज़्यादातर लोग e5 खेलते हैं,
     41%"). That share is a counted fact.

## Non-goals

- Written plans per opening ("in the Sicilian Black attacks on the queen side"). These are not computed, so the coach
  cannot say them (AGENTS.md). Curated text for the top 20 openings can be a later, separate change.
- Live calls to the Lichess explorer. They need internet and a token, and a token cannot live in the app.
- A masters database.

## Data

**Source.** The Lichess open database (https://database.lichess.org, CC0). I use the latest full month,
`lichess_db_standard_rated_2026-11.pgn.zst` (29 GB, 95 million games). The file is streamed and decompressed with
Node 24's built-in zstd. Reading **stops after about 6 million games**, roughly 2 GB downloaded. Nothing but the
results is written to disk.

**Filter.** Only blitz, rapid and classical games count. A game counts when Lichess's own length estimate (base +
40 × increment) is at least 180 seconds, so 2+1 is bullet and 3+0 is blitz. Correspondence games, and games with a
missing rating, are dropped.

**Counting.** The moves are counted as a tree of SAN sequences, up to the first 16 plies (8 moves each). There is no
need to replay positions: the PGN's SAN is trusted, and lookups follow the line being shown.

**Pruning.**
- A node is kept when at least 30 games of that level reached it.
- At most 8 replies are kept per node.
- The threshold is raised if a level's file passes about 1 MB.

**Output.**
- `src/content/explorer/{beginner,club,strong}.json`, lazy-loaded only by the openings page and the practice game.
- `scripts/build-explorer.mjs` builds them and prints the month, the number of games per level and the file sizes.
- The source goes into `LICENCES.md`: Lichess database, CC0.

## Interface

- `src/content/explorer.ts`:
  - `loadExplorer(level): Promise<Tree>`;
  - `replies(tree, sans: string[]): { san: string; games: number; share: number }[]`, empty when unknown.
- The session gains an option `practice?: { level, side, line? }`, and its dependencies gain
  `bookReplies?(level, history): Promise<Reply[]>`. In `reply()`, a free game with `practice` asks for book replies
  first and draws one weighted by share, using the session's own random source so tests can seed it.
- Level from rating: `levelFor(rating: number): Level`.

## Tests

**Unit:**
- the PGN counter: header filter, ply limit, pruning;
- `replies` shares add up to 100% (±1 for rounding);
- `levelFor` at its edges;
- the weighted draw with a seeded random source;
- the session in practice mode plays a book move, then hands over to the engine once the data runs out.

**e2e:**
- the openings page lists families with the box empty;
- a family opens its lines;
- an opening shows the reply panel with percentages, and tapping a reply moves the board;
- the level chip changes the numbers;
- "practice as black" starts a game, and the coach's first move is one of the listed replies;
- no sideways scroll at 360 px.

## Left to the builder

The layout follows the existing `list`, `card` and `seg` styles. All text goes in i18n, in hi and en.
