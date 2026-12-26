# Coach on the board: design

Date: 2026-12-26. Status: waiting for the owner's approval.

## Why

The owner tried the app and felt it was not worth paying for. Two of the reasons are on the board screen:

- The coach cannot be seen. PRD 6.3 shows only the board, so a new player does not notice there is a coach at all.
- The controls are hidden. Home, Hint and Take back show only after a tap outside the board, and that tap also turns on the microphone. In the owner's test, Home did nothing.

The owner approved showing the coach's face and its words on the board, and chose layout B: the coach sits under the board. There is one coach for children and adults.

## Goals

- The coach's face and its last words are always visible under the board, on every screen that uses the board (game, lesson, puzzle, my mistakes, try it yourself).
- Home, Hint, Take back and Speak are always visible and work with one tap.
- Everything still fits at 360 px wide in both the flat and the 3D board.

## Non-goals (later, each a change of its own)

- Wording that changes with the player's level.
- Fixing आप/तुम mixing in the Hindi lines. This change only uses the आप form in the new lines it adds.
- Animated faces, more than one coach, or picking a coach.

## Anti-goals

- The board must not shrink so much that the pieces feel small on a phone.
- The words under the board are only what the coach really said (`session.caption`). Nothing new is invented, and no reason appears that was not computed.
- No new image files, fonts or dependencies.

## Approaches

Layouts A (coach above the board), B (below the board) and C (a floating bubble over the board) were shown as mockups. The owner chose **B**:

- The coach sits near the controls and the thumb.
- The bubble never covers a piece.
- The board stays at the top of the screen, where the eye goes first.

A needs the eye to jump over the board to reach the buttons. C covers squares while a game is on.

## How it works

The board screen, from top to bottom:

1. **Board.** Same as today, but a little smaller in height so that the strip and the buttons fit.
2. **Coach strip,** as wide as the board:
   - **Face:** a round face drawn in code as an SVG (our own drawing, no file).
   - **Ring around the face:** shows what the coach is doing. Gold while speaking, a slow dim pulse while thinking, red while listening. The board edge keeps showing the same state, as now.
   - **Bubble:** holds the coach's last words, at most two sentences, as the coach already speaks them.
   - **When nothing has been said yet:** the bubble shows a short turn line, "आपकी चाल" / "Your move" when it is the player's turn and "सोच रहा हूँ…" / "Thinking…" while the coach thinks.
   - **Captions setting:** the bubble shows whether captions are on or off. The strip is now the coach's place on screen, so the captions setting is no longer needed here (it stays for the review screen).
3. **Button row,** always visible, at least 44 px tall:
   - **होम** (or the name of the place the player came from, as today)
   - **इशारा**, shown only when a hint is allowed, as today
   - **चाल वापस**, shown only when a take-back is allowed, as today
   - **बोलिए:** starts listening. Tapping it again while listening stops it.
   - **When the microphone is missing or refused:** the Speak button opens the text box instead, as today.

## Calls I made (the owner asked me to decide; each can be changed)

1. **No more mic from a tap outside the board.** A tap outside the board no longer opens the microphone. The Speak button and Space do that. The old way surprised the owner.
2. **Bubble always on.** The bubble shows whether captions are on or off.
3. **Our own face drawing.** The face is drawn by us: a simple friendly face, not a real person and not a known character. It is recorded in `LICENCES.md` as our own work.
4. **Board size.** The board gives up about 110 px of height so that the strip and the buttons fit:
   - Flat board: `min(100vw − 40px, 100dvh − 240px, 900px)`.
   - 3D board: the same height budget.
   - Desktop: the board stays capped at 900 px.
5. **Fixing the Home bug.** Home is fixed by finding why the click did nothing before changing code. The always-visible row is the new home for the button.
6. **Settings.** "Captions" in Settings stays, and now affects only the review screen.

## PRD change

PRD 6.3 is rewritten to:

- **Visible:** the board, the coach strip (face, state ring, last words) and the four buttons. No move list and no panels.
- **Listening:** starts with the Speak button or Space.
- **Without voice:** the words stay in the bubble and the text box replaces the microphone.
- **Acceptance:** unchanged. The screen works at 360 px, and every control is reachable by keyboard and has a label.

The AGENTS "Never" rule ("only what PRD 6.3 allows") then allows the strip.

## Checks

- **Unit:** the turn line chooses "your move" or "thinking" correctly. The strip shows `session.caption` when there is one.
- **e2e:**
  - Strip and buttons are visible on arrival.
  - Home goes home with one tap.
  - Speak starts listening; a tap outside the board does not.
  - Hint and Take back work.
  - No-voice mode shows the words and the text box.
  - At 360×640 the board, the strip and the buttons are all on screen without scrolling, flat and 3D.
- **Existing e2e:** tests that expect `#tools` to be hidden are updated.
- **Finish:** `npm test`, `npm run e2e` and `npm run build`.

## Left to the builder

- Exact colours and spacing, taken from the current theme.
- The face drawing details.
- The CSS names.
