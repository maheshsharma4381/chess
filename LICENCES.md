# Licences

Every component shipped in the app, its licence and where it comes from (PRD section 4).
The app shows the same list in Settings → Licences. Re-check before launch.

The client app code in this repository is offered under the **GNU GPL v3 or later**, because it ships Stockfish (owner decision D1, default "open").
The full licence text is in [`LICENSE`](LICENSE) (GPL v3, copied unchanged from https://www.gnu.org/licenses/gpl-3.0.txt).
The server, the academy dashboard, the brand and the reviewed lesson text are kept separate.

| Component | Used for | Licence | Source |
|---|---|---|---|
| Stockfish.js 19 lite, single-threaded | Engine, in a Web Worker | GPLv3 | https://github.com/nmrugg/stockfish.js |
| chess.js | Rules, legal moves, PGN | BSD-2-Clause | https://github.com/jhlywa/chess.js |
| React, React DOM | Interface | MIT | https://github.com/facebook/react |
| @supabase/supabase-js 2 (with auth-js, realtime-js, postgrest-js, storage-js, functions-js, phoenix), iceberg-js, tslib | Login and online save, only for a logged-in adult who chose it; loaded only when the app is built with Supabase settings | MIT; tslib 0BSD | https://github.com/supabase/supabase-js |
| Matte pieces (default) | Piece design: king, queen and bishop from MPChess; knight head from Cburnett; pawn, rook and the matte look drawn for this app. Built by `scripts/pieces/build-matte.mjs`, sources in `scripts/pieces/src/`. Only while the app is open source | MPChess GPLv3+, by Maxime Chupin; Cburnett GPLv2+, by Colin M.L. Burnett | https://github.com/lichess-org/lila/tree/master/public/piece/mpchess |
| Coach face | The face under the board (`src/ui/CoachFace.tsx`), drawn for this app | Same licence as the app | This repository |
| Chessnut pieces | Piece design | Apache 2.0, by Alexis Luengas | https://github.com/lichess-org/lila/tree/master/public/piece/chessnut |
| Fantasy, Celtic, Spatial pieces | Piece designs | MIT, by Maurizio Monge | https://github.com/lichess-org/lila/tree/master/public/piece |
| RhosGFX pieces | Piece design | CC0 1.0 | https://github.com/lichess-org/lila/tree/master/public/piece/rhosgfx |
| Cburnett pieces ("Classic") | Piece design, only while the app is open source | GPLv2+, by Colin M.L. Burnett | https://github.com/lichess-org/lila/tree/master/public/piece/cburnett |
| Mukta (via @fontsource/mukta) | Text font, self-hosted | SIL OFL 1.1 | https://fonts.google.com/specimen/Mukta |
| Capacitor core, Android, App plugin | Android app shell, back button | MIT | https://github.com/ionic-team/capacitor |
| @capacitor-community/text-to-speech | Phone's own voice on Android | MIT | https://github.com/capacitor-community/text-to-speech |
| @capacitor-community/speech-recognition | Phone's own speech recogniser on Android | MIT | https://github.com/capacitor-community/speech-recognition |
| Lichess chess-openings (`src/content/openings.json`) | Opening names and moves | CC0 1.0 | https://github.com/lichess-org/chess-openings |
| Lichess open game database, the first 6 million games of November 2026 counted into move trees (`src/content/explorer/*.json`, built by `scripts/build-explorer.ts`) | How often each opening move is played, by level | CC0 1.0 | https://database.lichess.org/#standard_games |
| Eight historic games, moves only (`src/content/famous.json`) | The envelope after a class | Facts, no licence needed; the stories are our own words | Checked with chess.js: each is legal and ends in mate |
| Lichess puzzle database (`public/puzzles/*.json`) | Puzzles, 330 to 660 per theme | CC0 1.0 | https://database.lichess.org/#puzzles |
| Lichess puzzle database, six of the puzzles above (`src/content/placement.json`, built by `scripts/build-placement.ts`) | Placement test positions | CC0 1.0 | https://database.lichess.org/#puzzles |
| Lichess puzzle database, positions of the deflection lesson and of lessons in stages 8 to 10 (`src/content/lessons.json`) | Lesson positions | CC0 1.0 | https://database.lichess.org/#puzzles |

Development only (not shipped): Vite, Vitest, Playwright, TypeScript, fake-indexeddb, Capacitor CLI (MIT / Apache 2.0).

`npm run licences` checks every production dependency against the allowed list and fails CI otherwise.
Nothing marked NC (non-commercial) may be added.
