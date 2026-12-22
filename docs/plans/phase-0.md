# Phase 0: setup

Goal (PRD 14): repository, tooling, CI, licences file, empty app on web. `npm test` and `npm run build` pass; the prototype runs with one command.

Steps
1. Git repository in this folder (the old project in the parent folder is not touched).
2. Vite + React + TypeScript (strict). Vitest for `src/core`, Playwright for journeys.
3. `scripts/copy-engine.mjs` copies the Stockfish 19 lite single-threaded build from the `stockfish` package into `public/engine/` (not committed).
4. `npm run prototype` serves `prototype/site` on http://localhost:8123 with no install.
5. `LICENCES.md` lists every component, its licence and source. The app shows the same list in Settings → Licences.
6. CI (GitHub Actions): install, typecheck, unit tests, build, licence check of dependencies.

Owner decisions used: defaults from PRD section 3 (D1 open source GPLv3 for the client, D5 Hindi and English).
