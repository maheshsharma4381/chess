# Phase 2: the coach

Goal (PRD 14): facts, templates in Hindi and English, spoken doubts, glossary, speech normaliser, adapting to the learner (8.8). Accept: 8.1 to 8.6 and 8.8 tests; no network call while coaching; the reviewing coach checks the answers to 50 mistakes, at least 45 right and useful, none wrong; the owner plays three games.

Built
1. `src/core/facts.ts`: 22 facts with priorities (PRD 8.2), every one computed from the board and Stockfish lines. Tests in `facts.test.ts`.
2. `src/core/explain.ts`: picks the top fact and fills a Hindi or English template; if no fact is found it says so (AGENTS rule).
3. `src/core/intent.ts`: spoken doubts (why, plan, what if, threat, better, define, opening, commands, distress). 160 test sentences, 47 or more in Devanagari.
4. `src/core/manner.ts`: adapting to how the learner plays (PRD 8.8). Worked out during a game, never saved or sent.
5. `src/play/session.ts`: the slip ladder (question, then piece hint, then arrow and reason), what if, threats, opening name, distress to a safety screen.
6. `scripts/review-mistakes.ts` writes `docs/review/mistakes-50.md`: the coach's real words for 50 real blunders from Lichess games, for the reviewing coach.

Not done by the agent (needs people)
- The coach's review of the 50 answers.
- 50 or more sentences collected from real children for the intent tests (the current 160 are written by the agent).
- A child-safety expert to check the distress wording and the Childline number (1098).
- The owner's three games.
