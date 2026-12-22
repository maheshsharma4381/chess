# Phase 1: board and engine

Goal (PRD 14): port `core/`, Board, engine worker, themes, 18 lessons, screens 6.1 to 6.5 and 6.8 to 6.10, local store. Web voice with captions. The ported Playwright journey passes; the look matches `prototype/screens/`.

Order (tests first)
1. `src/core/judge.ts`: win chance, judge, pickReply (PRD 8.1, 8.6: allowed loss 25/12/5/0 among up to 8 moves, never miss mate in 1 above level 1), phase, toSan. Tests ported from `prototype/test.mjs`.
2. `src/core/srs.ts`: lesson order, stars, slips returning after 1, 3, 7, 21 days, streak, week, strength. Tests ported.
3. `src/content/lessons.json`: the 18 prototype lessons in the PRD `Lesson` shape. `scripts/verify-content.ts` replays every line and checks every `best` with Stockfish (PRD 10.2).
4. `src/engine/`: `Engine` interface; Web Worker implementation (one search at a time, `stop()`); Node implementation for scripts and tests.
5. `src/voice/`: `Voice` and `Listener` interfaces; web implementation (speechSynthesis, SpeechRecognition where it exists, otherwise a text box). Captions when no voice.
6. `src/data/`: `Store` interface, IndexedDB implementation, memory implementation for tests.
7. `src/play/session.ts`: the lesson / game / mistakes controller, free of React, tested with a fake engine.
8. `src/ui/`: Board (drag, tap-tap, dots, keyboard, spoken labels, arrows, coloured edge), screens: first open, home, board, result, progress, settings, boards and pieces, licences.
9. `e2e/journey.spec.ts`: port of `prototype/e2e.mjs` with fake voice, plus a run with no voice.

Changes from the prototype (PRD wins)
- Only Hindi and English (D5). No AI anywhere (AI is Phase 5).
- Coach strength uses PRD 8.6 values.
- Store is IndexedDB through `Store`, not localStorage.
