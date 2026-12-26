# Puzzle Rush ("तेज़ पहेली"): design

Date: 2026-12-26. The owner asked for "student ke liye kuch interesting, taki woh bore nahi ho aur maza aaye", then said "u decide the best, apni samajh se shuru karo". Every choice below is the builder's call, made on the owner's behalf.

## Why
Everything in the app today is a task with a reward: lessons, the day's plan, badges. Nothing is played just for the thrill of it. A short race against the clock gives a reason to open the app, works for a child of 7 and for an expert, and needs no new data: the 4,000 Lichess puzzles (CC0, 10 themes) are already shipped.

## What the learner gets
- **Entry:** a card at the top of the Puzzles tab: "तेज़ पहेली", "3 मिनट, 3 गलतियाँ। जितनी हो सकें हल कीजिए।", the learner's record, and one main button "शुरू करें".
- **The run:** 3 minutes on the clock, 3 lives. Puzzles come one after the other, mixed from all ten themes. The first ones are easy and each solved puzzle makes the next one a little harder.
  - The board turns to the side to move.
  - A right move plays on. The last right move solves the puzzle: score +1, and the next puzzle comes at once.
  - A wrong move costs a life. The coach shows the right move with the arrow for a moment, then the next puzzle comes.
  - Hint and Take back are hidden during a run. Speak stays.
- **Rush bar** above the board, in place of the lesson bar: time left (m:ss), score, and three hearts.
- **End:** when time runs out or the third life goes. The result screen shows the score, the record, and "नया रिकॉर्ड!" with a short confetti burst when it is one. Buttons: "फिर से खेलें" (main), Puzzles, Home.
- **Leaving** the board mid-run ends the run with no result. Puzzles already solved still count for the day.

## Rules (numbers)
- `RUSH_MS = 180000`, `RUSH_LIVES = 3`.
- Starting difficulty: `clamp(puzzleRating − 300, 500, 1500)`. Target for the puzzle after `n` solved: `start + 60·n`. Pick an unused puzzle among the 6 closest to the target.
- XP: +2 per solved puzzle (`XP.rush`). The puzzle rating does not change: speed play would distort it.
- Each finished rush puzzle counts in the day log through `countPuzzle`, so a run also ticks the plan's practice step. Ids join `puzzles.seen`.
- Saved per profile, on the device: `rush: { best, runs }`.
- Badges: `rush10` (10 in one run) and `rush20` (20 in one run).

## Coach lines (computed facts only)
- Start: "तीन मिनट, तीन गलतियाँ। चलिए शुरू करते हैं!"
- Wrong: "यह नहीं। सही चाल तीर में है।"
- Time up / lives out: "समय पूरा! आपने {n} पहेलियाँ हल कीं।" or "तीन गलतियाँ हो गईं। आपने {n} पहेलियाँ हल कीं।"
- Then either "यह आपका नया रिकॉर्ड है!" or "आपका रिकॉर्ड {best} है।"
- A right move gets no speech. The side to move is shown as the caption, not spoken, so the run stays fast.

## Constraints kept
- No new dependency, image, sound or data file. The hearts and confetti are CSS/SVG drawn here.
- Data stays on the device. No leaderboard, because Phases 1–4 keep data on the device only.
- Confetti is off under `prefers-reduced-motion`.
- PRD 6.3 gets a line allowing the rush bar. 6.6 describes the rush.

## Approaches considered
1. **Rush inside the existing Session as a new mode** (chosen). It reuses the board, the puzzle move check, sounds, voice and the result flow. It costs a few more branches in `session.ts`.
2. **A separate RushSession class.** Cleaner separation, but it duplicates board sync, speech and move handling (about 150 lines).
3. **Timer only in the UI.** Simpler, but the end of the run would live in React and could not be unit-tested with the fake clock.

## Not now (possible later)
- Square-spotting game (tap the named square).
- Story/world map.
- Rush on the Home plan.
- Pausing when the app goes to the background (the clock keeps running, as in a real race).
