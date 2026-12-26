# Coach on the Board Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Under the board, show the coach's face, the coach's last words and four buttons that are always visible (layout B).

**Architecture:**
- A pure function picks the bubble text: the last caption, or a turn line.
- A small SVG component draws the face. Its ring shows the coach's state.
- `BoardScreen` stacks three parts: board, coach strip, button row. The listen-on-tap-outside handler is removed.

**Tech Stack:** React 19, TypeScript strict, Vitest, Playwright, plain CSS in `src/ui/styles.css`.

**Spec:** `docs/superpowers/specs/2026-12-26-coach-on-board-design.md`

## Global Constraints

- All interface text goes in `src/content/i18n/{hi,en}.json`. New Hindi uses the आप form, in Devanagari.
- The bubble shows only `session.caption`, or the fixed turn line. It never shows any other coach text.
- No new files in `public/`, no fonts, no dependencies. The face is inline SVG drawn by us, and is recorded in `LICENCES.md` as own work.
- Board size, flat: `min(100vw - 40px, 100dvh - 240px, 900px)`, still rounded down to 8 px. 3D: `min(100vw - 40px, (100dvh - 240px) / .85, 900px)`.
- Buttons are at least 44 px tall and reachable by keyboard, each with a label.
- At 360×640 the board, `#coach` and `#tools` all fit on screen without scrolling, flat and 3D.
- Keep the ids `#tools`, `#cap`, `#ask`, `#txt`, `#ring`, and the exit button's label `वापस: {tab}`.

## Review Focus

- **Friend game:** both players are people, so "आपकी चाल" is wrong. Show "सफ़ेद की चाल" / "काले की चाल" (Task 1 test).
- **No microphone:** the Speak button reads "लिखिए" / "Type" and opens the text box. The text box takes the bubble's place, and Escape closes it (novoice e2e, Task 2).
- **Long caption:** a two-sentence Hindi line must not push the buttons off screen at 360×640. The bubble holds at most 3 lines and then cuts off; the full text stays in `aria-live` (coach e2e, Task 2).
- **3D board:** the far-rank piece tips stick out above the board, and the strip must not overlap the near rank (coach e2e at 360×640, 3D, Task 2).
- **Escape and the Android back button** still go back (journey e2e, unchanged).

---

### Task 1: Bubble text

**Files:**
- Create: `src/ui/coachLine.ts`
- Create: `src/ui/coachLine.test.ts`
- Modify: `src/play/session.ts` (add a public getter)
- Modify: `src/content/i18n/hi.json`
- Modify: `src/content/i18n/en.json`

**Interfaces:**
- Produces: `coachLine(x: { caption: string; mood: Mood; busy: boolean; over: boolean; friend: boolean; turn: 'w' | 'b' }): { key: string } | { text: string }`
  - It returns the caption as `text` when there is one.
  - Otherwise it returns an i18n key:
    - `ui.coach.thinking` when `mood === 'think'`, or when `busy && !over && !friend`
    - `ui.coach.whiteMove` or `ui.coach.blackMove` when `friend`
    - otherwise `ui.coach.yourMove`
  - When `over` is true, it returns `{ text: '' }`.
- Produces: `Session.turn` (getter, returns `'w' | 'b'`, from `this.g.turn()`), `Session.over` (getter, returns `boolean`, from `this.g.isGameOver()`) and `Session.isFriend` (public getter, same as the private `friend`).
- New i18n keys under `ui.coach`:

  | Key | hi | en |
  |---|---|---|
  | `yourMove` | "आपकी चाल" | "Your move" |
  | `thinking` | "सोच रहा हूँ…" | "Thinking…" |
  | `whiteMove` | "सफ़ेद की चाल" | "White to move" |
  | `blackMove` | "काले की चाल" | "Black to move" |
  | `speak` | "बोलिए" | "Speak" |
  | `type` | "लिखिए" | "Type" |
  | `face` | "कोच" | "Coach" |

- [ ] **Step 1: Write the failing tests** in `src/ui/coachLine.test.ts`:
  - caption 'e4 अच्छी चाल है।' gives `{ text: 'e4 अच्छी चाल है।' }`
  - empty caption, mood idle, not busy, not friend gives `{ key: 'ui.coach.yourMove' }`
  - mood think gives `ui.coach.thinking`
  - busy with idle mood, not friend, not over gives `ui.coach.thinking`
  - friend with turn 'b' gives `ui.coach.blackMove`; with turn 'w' it gives `ui.coach.whiteMove`
  - over with an empty caption gives `{ text: '' }`
  - a test that every new key exists in both hi.json and en.json
- [ ] **Step 2: Run the tests and see them fail.** Run: `npx vitest run src/ui/coachLine.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement** `coachLine`, the three session getters and the i18n keys.
- [ ] **Step 4: Run the tests and see them pass.** Run: `npx vitest run src/ui/coachLine.test.ts src/play`. Expected: PASS.
- [ ] **Step 5: Commit:** `feat(play): the coach's bubble text: last words or whose move it is`

### Task 2: Coach strip and button row on the board screen

**Files:**
- Create: `src/ui/CoachFace.tsx`, as `CoachFace({ state }: { state: '' | 'talk' | 'think' | 'hear' })`:
  - an inline SVG 48×48, a round friendly face, `role="img"` with label `ui.coach.face`
  - its wrapper span has `data-s={state}`, so the CSS ring can follow the state
- Modify: `src/ui/screens/BoardScreen.tsx`
- Modify: `src/ui/styles.css` (lines 114–164: `#game`, `#stage`, `#cap`, `#ask`, `#tools`, the 3D `#stage` rule, safe areas)
- Modify: `src/ui/screens/Settings.tsx:56`: remove the captions row, because the bubble is always on and nothing else reads `captions`. Keep the stored field.
- Modify: `LICENCES.md`, `src/content/licences.json`, `public/licences.txt`: add "Coach face: drawn for this app, same licence as the app".
- Modify: `e2e/journey.spec.ts:24,97-100`, `e2e/novoice.spec.ts:20,35,45`, `e2e/board3d.spec.ts:74-80`
- Create: `e2e/coach.spec.ts`

**Interfaces:**
- Consumes: `coachLine`, `Session.turn`, `Session.over` and `Session.isFriend` from Task 1.
- DOM, in order inside `#game`:
  1. `#stage` (unchanged inside)
  2. `div#coach`, containing `CoachFace` and either `p#cap` (the bubble, `aria-live="polite"`) or `form#ask`
  3. `div#tools`, always shown, containing:
     - the exit button
     - Hint (`hidden={!session.canHint}`)
     - Take back (`hidden={!session.canUndo}`)
     - `button.mic`, labelled `ui.coach.speak` when `micOk` and `ui.coach.type` otherwise, with `aria-pressed={listening}`
- The `#game` onClick that opened the mic is removed, together with the `onBoard` ref. Space still toggles listening.
- The exit button calls `leave()` directly (`listener.stop(); back()`).
- Layout: `#game` becomes a flex column, centred, with a 12 px gap and padding `16px 20px`, plus safe-area insets. `#tools` is no longer fixed.
- `#cap`:
  - not positioned absolutely
  - text on the left, 15 px
  - `display: -webkit-box; -webkit-line-clamp: 3; overflow: hidden`
  - the `.quiet` class is removed
- The face ring uses the existing `--talk` and `--hear` colours and `#7d6552` for think, as the board's `#ring` does.

- [ ] **Step 1: Write the failing e2e test** `e2e/coach.spec.ts`. Use `fakeVoice`, start a game the way journey.spec does, then check:
  - On arrival, `#coach` is visible, with `[role=img][aria-label="कोच"]` inside, and `#cap` reads "आपकी चाल". `#tools` shows the buttons 'वापस: होम' and 'बोलिए'.
  - At 360×640, flat and then 3D (switch as board3d.spec does), the bounding boxes of `#stage`, `#coach` and `#tools` all lie within 0..640 vertically, and `#coach` starts below the near rank, so it does not overlap `#board [data-s=e1]`.
  - `page.mouse.click(4, 600)` outside the board: `#game` does not get `data-s="hear"`.
  - Clicking 'बोलिए' gives `#game` `data-s="hear"`, or the coach answers (the said count rises).
  - Set `#cap` content through a coach reply with a long Hindi line. `#tools` stays within the viewport.
  - Clicking 'वापस: होम' once makes the "गेम जारी रखो" button visible.
- [ ] **Step 2: Run it and see it fail.** Run: `npx playwright test e2e/coach.spec.ts`. Expected: FAIL (`#coach` not found).
- [ ] **Step 3: Implement** `CoachFace`, the new `BoardScreen` layout, the CSS, the Settings row removal and the licence lines.
- [ ] **Step 4: Update the old e2e tests.**
  - journey: `#tools` is visible on arrival. Click Home directly, with no tap outside first.
  - novoice: click the 'Type' button instead of `mouse.click(4, 30)`. Drop the `.quiet` check and keep the `#cap` text check.
  - board3d: the two `#tools` hidden checks become `expect(page.locator('#game')).not.toHaveAttribute('data-s', 'hear')`.
- [ ] **Step 5: Run the tests and see them pass.** Run: `npx playwright test e2e/coach.spec.ts e2e/journey.spec.ts e2e/novoice.spec.ts e2e/board3d.spec.ts`. Expected: all pass.
- [ ] **Step 6: Commit:** `feat(ui): coach face, words and always-visible buttons under the board`

### Task 3: PRD and the full check

**Files:**
- Modify: `docs/PRD.md` 6.3:
  - **First bullet:** "The board, and under it the coach strip (face with a state ring, the coach's last words) and the buttons Home, Hint, Take back, Speak. No move list, no other panels."
  - **Second bullet:** "Speak or Space starts listening; a tap outside the board does nothing."
  - **Last bullet:** "If voice is unavailable, the words stay in the bubble and Speak becomes Type, which opens a text box."
- Modify: `docs/PRD.md` 6.9: drop "captions on or off".

- [ ] **Step 1: Edit the PRD** as above.
- [ ] **Step 2: Run the full checks.**
  - `npx vitest run --maxWorkers=4`, expected: all pass
  - `npm run typecheck`, expected: clean
  - `npm run e2e`, expected: all pass
  - `npm run build`, expected: built
- [ ] **Step 3: Look at it in Chrome.** Use `npm run build`, then the preview at http://localhost:4173. Check flat and 3D, at a phone size and at desktop size.
- [ ] **Step 4: Commit:** `docs(prd): 6.3 allows the coach strip under the board`
