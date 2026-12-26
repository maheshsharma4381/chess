# Coach-led flow: design

Date: 2026-12-26. Status: the owner approved all six mockup screens ("सब screens theek हैं, design doc बनाओ और शुरू करो"). Mockups: `.superpowers/brainstorm/714-1798253924/content/coach-flow.html` (git-ignored); generator `scratchpad/make-flow.mjs`.

## Why

The owner walked through the app and found the flow, UI and UX unconvincing. The app reads as a list of features, not a coach walking with you. The coach appears only on the board screen; everywhere else there are buttons, tiles and numbers, and no one guides the learner. Specific problems from the walkthrough (390 px phone, new user):

- **First open:**
  - Never says what the app is or why it beats free videos.
  - A large static board sits under every step.
  - It is a different colour (tan) from the rest of the app.
  - There are four steps (language, level, name, how to talk).
- **First lesson:** the coach introduces itself before the task, so the task ("capture all the pawns") is not on screen. There is no lesson title or progress.
- **Home:**
  - "Rating 400" comes first, which means nothing to a beginner.
  - The lesson card does not say why this lesson or how long it takes.
  - Half the card is a picture board.
- **Play:**
  - Every choice is out at once: four strengths, the no-help switch, the friend game, the board flip.
  - "New game" comes before the strength choice.
  - Three gold buttons compete.
- **Profile:** about 15 screens long. A new user sees 12 grey badges and zeros everywhere.

## Goals

- The coach is the guide on every main screen: first open, home, board, play.
- Each screen has one main button (PRD 6.2 already asks this) and says what to do next and why.
- First open takes two steps and ends on the board.
- Home is "today's plan":
  - three steps, each with an estimated time
  - a coach line built from the learner's own data
  - one "next" button
- One theme everywhere (PRD 6.11 already says "One theme").

## Non-goals

These are later changes, each of its own:

- A new visual theme, new illustrations or new animation.
- The Learn and Puzzles tabs, and the Review screen.
- Fixing आप/तुम in old lines (lesson steps, coach lines). New lines in this change use आप.
- Level-based coach wording.
- Lesson headers for puzzles and "My mistakes".

## Anti-goals

- The coach's home line must state only what was computed: a reviewed weakness, a due count or plan progress. Never an invented fact. The mockup line "your knight was left undefended twice" is an example of the computed kind and appears only when the review found it.
- No lesson is locked. No data leaves the device. No name is asked for (the fun name and avatar are assigned, and can be changed on Profile).
- One main button per screen.

## Approaches

These were considered in the audit message:

- **A. Clean-up only:** one colour, आप, less empty space, tidier home and profile.
- **B. Coach-led flow:** A, plus the coach guiding every screen, a today's plan on home, a lesson goal and progress on the board, a simpler Play screen and a short Profile.
- **C. Full new look:** B, plus a new theme, cards, animation and illustrations.

The owner chose **B**. The biggest gap is the coach's absence, not the look; C can follow later.

## The screens

The owner approved them as in the mockup.

### 1. Welcome (first open, step 1)

- Same dark theme as the app; the tan welcome and the MiniBoard go.
- **Top right:** a small हिंदी | English switch. It changes the language at once.
- **Centre:**
  - the coach face, large (about 104 px), with a gold ring
  - "मैं आपका चेस कोच हूँ"
  - one line on what it does, including that it is a computer program (PRD 13 / privacy: the coach says it is a computer program at the first start)
- **Three promise rows:**
  1. reason for each mistake, not just the right move
  2. remembers your mistakes and practises them
  3. a 10-minute daily plan, for children and adults
- **Bottom:** one big "शुरू करें", and the small line "कोई खाता नहीं चाहिए। सब कुछ इसी फ़ोन पर रहता है।"
- **Tapping "शुरू करें":**
  - The coach speaks the hello line (that it is your chess coach, a computer program). This is a user gesture, so speech is allowed.
  - `greeted` is set, and the app moves to step 2.
  - Without voice, the line is already on screen.

### 2. Level (step 2)

- **Top:** back arrow and two step dots.
- **Coach bubble:** "आप शतरंज कितना जानते हैं? इसी से तय करूँगा कहाँ से शुरू करें।"
- **The four level cards,** as today. Picking one only selects it; it no longer moves on at once.
- **Bottom button:** "पहला सबक शुरू करें".
- **On press:**
  - The level sets start, strength, talk and rating, as today.
  - The fun name and avatar are assigned, as today's suggestion.
  - `ready` is set, and the first lesson starts.
- **Removed:**
  - the name and avatar step (still editable on Profile)
  - the "how to talk" step and its voice test (the voice test stays in Settings; the board shows the Speak tip)

### 3. Lesson board

Additions to the board screen in learn mode:

- **Lesson bar** above the board:
  - the lesson title
  - a progress bar with a count. Collect lessons count captured pieces out of the starting total. Line lessons count the move step out of the steps. Other goals show the bar only at 0, then full at the end.
- **Goal chip** under the bar, with fixed text per goal:
  - collect: "लक्ष्य: सारे काले प्यादे मारिए N/M". The wording follows the side and piece: "प्यादे" when only pawns are targets, else "मोहरे".
  - line: "लक्ष्य: बताई गई चालें चलिए N/M"
  - best: "लक्ष्य: सबसे अच्छी चाल ढूँढिए"
  - mate: "लक्ष्य: मात दीजिए"
  - queen: "लक्ष्य: प्यादे को क्वीन बनाइए"
- **The coach speaks the lesson step first.** There is no hello on the board any more (it moved to Welcome).
- **First-time tip** above बोलिए: "कुछ भी पूछना हो तो यहाँ दबाइए".
  - It shows once per profile, on the first board visit.
  - Tapping it, tapping बोलिए or making the first move dismisses it for good.
  - A new saved flag `tips: string[]` holds `'speak'`.
- **Layout:**
  - Portrait: the bar and the chip sit above the board, and the board reserve grows by their height in learn mode.
  - Landscape: they go in the side column above the coach.
  - 360×640 must still fit without scrolling.

### 4. Home: today's plan

- **Header:**
  - weekday (small)
  - "नमस्ते, {name}"
  - streak chip (flame icon, "N दिन"), shown only when the streak is above 0
  - the rating is no longer on Home (it stays on Profile)
- **Coach card:** the face and a bubble with the coach line. First match wins:
  1. The last finished coach game has a reviewed weakness: "पिछले गेम में: {review.weak.<id>}" and "आज उसी पर अभ्यास करेंगे।"
  2. Due mistakes: "आपकी {n} पुरानी चालें आज दोहरानी हैं।"
  3. Every plan step is done: "आज का प्लान पूरा हो गया। चाहें तो एक और गेम खेलिए।"
  4. Otherwise: "आज का प्लान तैयार है, लगभग {m} मिनट।"
- **"आज का प्लान · लगभग {m} मिनट":** three steps in order, each with a title, an estimate and a status. The status is done (tick), now (gold border, the first not-done step) or later.
  1. **Lesson:** the next lesson, about 3 min. Done when a lesson was finished today.
  2. **Practice:** first match wins.
     - Due mistakes: "मेरी गलतियाँ", about 2 min.
     - Else, a reviewed weakness with a theme: a puzzle of that theme, "आपकी गलती से बनी", about 2 min.
     - Else, today's puzzle theme, about 2 min.
     - Done when, today, a mistake was fixed or a puzzle solved.
  3. **Game:** "कोच से एक छोटा गेम", about 5 min, with the strength name. If a saved game exists, it is "अपना गेम पूरा कीजिए" instead. Done when a game finished today.
- **One main button:** "अगला: {the now step}". When all are done: "एक और गेम खेलिए".
- **"सीखने का रास्ता" line:** a thin progress bar and "{done} / {total} सबक". Tapping it opens Learn.
- The plan is a pure function, `todayPlan(state, day)`, with unit tests. The estimates are fixed numbers in content and are labelled "लगभग".

### 5. Play

- **One big card:**
  - a mini board, "कोच से खेलिए", "हर चाल पर कोच साथ है"
  - a strength chip, "{strength} · बदलें". Tapping it opens the four-strength choice inline.
- **Main button:** "गेम शुरू करें". With a saved game, the main button is "गेम जारी रखें" and a plain "नया गेम" sits beside it.
- **"और विकल्प"** (closed by default): the no-help switch.
- **Two small tiles:**
  - "दोस्त के साथ · एक ही फ़ोन पर" opens a small panel with the flip question and Start.
  - "मेरी गलतियाँ" shows the due count or "अभी कुछ बाकी नहीं".

### 6. Profile: short

- **Header:** avatar, name, "लेवल N · x/y पॉइंट" with a bar, and the existing change button.
- **"इस हफ़्ते":** three tiles: days, lessons, games.
- **"अगला बैज":** only the nearest unearned badge. "सारे बैज" opens the full grid.
- **Collapsible rows,** closed by default. Rows with nothing in them are hidden:
  - पुराने गेम (with count)
  - गेम रेटिंग
  - पहेली रेटिंग
  - कौन सा हिस्सा कितना मज़बूत
  - मम्मी-पापा को रिपोर्ट
  - इस फ़ोन की प्रोफ़ाइलें
- **Last:** a सेटिंग button.

## PRD changes

- **6.1:** two steps (welcome with the language switch, then level), ending on the first lesson. The coach says it is a computer program when Start is tapped. The voice test is in Settings. Still under 30 seconds with no typing.
- **6.2:** Home is today's plan (lesson, practice, game) with a computed coach line and one main button. The learning path lives on Learn.
- **6.3:** in a lesson, a lesson bar and a goal chip above the board. A one-time Speak tip.
- **6.8 / Profile:** the short profile with collapsible rows.

## Calls I made (the owner delegated; each can be changed)

1. **No name step at first open.** The fun name and avatar are assigned; they are changeable on Profile. This keeps "two steps", and asks nothing personal.
2. **Where the hello moved.** The computer-program line is spoken on Welcome's Start tap, not on the first board, so the board starts with the task.
3. **No minutes on the level step's button.** First lessons differ in length, so the button says "पहला सबक शुरू करें". Plan estimates say "लगभग".
4. **Profile stays one page.** The collapsible rows avoid new routes.
5. **The rating** leaves Home and stays on Profile.

## Builder check answers

A builder-check reviewer read this document against the code. Nothing needed the owner. The answers below are binding and override the sections above where they differ.

1. **The coach line "आज उसी पर अभ्यास करेंगे"** shows only when the practice step really is the weakness-theme puzzle. Otherwise, line 1 is just "पिछले गेम में: {review.weak.<id>}"; if that reads oddly, the line moves on to the next rule.
2. **The weakness** comes only from the latest finished non-friend game whose review has been fully analysed (`buildReview(...).players[side].weakness`). Reviews do not start by themselves, so a learner who never opens one never sees line 1. That is fine: honest beats invented.
3. **Practice puzzle wording.** It is a Lichess puzzle of the same theme, not built from the learner's own game. The row reads "{theme name} · आपकी गलती वाले विषय से". There is no invented title.
4. **New day counts:**
   - `DayLog.solved` counts puzzles solved, set where `countPuzzle` runs with `solved`.
   - `DayLog.played` counts the learner's own moves in coach games (free mode), not lesson moves.
   - The practice step is done when `fixed > 0 || solved > 0` today.
5. **The game step** is "कोच से खेलिए · 10 चालें", about 5 min. It is done when `games > 0 || played >= 10` today. A game ends only at mate or draw (there is no resign), so a "5-minute game" could not be promised. With a saved game, the title is "अपना गेम जारी रखिए · 10 चालें".
6. **Pawn lesson.** It is `collect` and also promotes. Its chip shows the collect count, then switches to the queen goal once the pawns are gone. The bar counts captures plus 1 for the promotion.
7. **Line lessons.** N/M counts the learner's own moves in `lesson.line`. In recall mode the chip reads "लक्ष्य: याद से चालें चलिए N/M".
8. **Plan rows are tappable** and start their own step. If the puzzle step fails to load (offline), its row shows the existing offline notice and the main button moves to the next step.
9. **When every lesson is finished,** the lesson row is left out and the minutes are summed over the remaining steps.
10. **"एक और गेम खेलिए" with a saved game** resumes it ("गेम जारी रखें"). It never discards it.
11. **Next badge:** the first unearned badge in `BADGE_IDS` order.
12. **Hello line.** A new short hello is spoken on Welcome's Start: "नमस्ते, मैं आपका चेस कोच हूँ, एक कंप्यूटर प्रोग्राम। चलिए शुरू करते हैं।" (and the English equivalent). The hello branch in `Session.begin` is removed. The old `ui.hello` / `ui.helloType` lines go if nothing else uses them.
13. **Add-profile Cancel** stays on both Welcome steps.
14. **Level step.** No card is pre-selected, and the main button is disabled until one is picked.
15. **Minutes `{m}`** are the sum of the shown steps' estimates (lesson 3, practice 2, game 5). The heading and the coach line use the same number.
16. **Speak tip.** It shows on any first board visit where the Speak/Type button shows, and its wording follows the button: "…यहाँ दबाइए" for both. Existing profiles see it once too.
17. **No ✕ in the lesson bar.** Home in the button row already leaves.
18. **Profile rows:**
    - "कौन सा हिस्सा कितना मज़बूत" holds the skill bars.
    - "मम्मी-पापा को रिपोर्ट" holds the weekly counts, the 7-day chart and the text with copy/WhatsApp.
    - "गेम रेटिंग" is hidden with no rated games. "पहेली रेटिंग" is hidden with 0 puzzles tried.
19. **Welcome copy.** It must not over-claim: "गलती होने पर रोककर कारण बताऊँगा" replaces "हर चाल पर बताऊँगा". The promise rows likewise say what the code does.

## Checks

- **Unit tests:**
  - `todayPlan`: each step's choice and done state, the now step, the all-done case and a saved game
  - the coach-line choice, including that a weakness appears only from a reviewed game
  - lesson goal progress for collect and line lessons
  - tip dismissal saved
- **e2e:**
  - first open in two steps lands on the lesson board, with the hello spoken once
  - the lesson bar and goal chip update after a capture
  - the tip shows once and stays gone
  - Home shows the plan, and the main button starts the now step
  - Play starts a game from the main button, and the chip changes strength
  - Profile is no taller than about two screens with everything closed
  - existing journeys updated
  - 360×640 and 740×360 fit checks for the lesson board
- **Finish:** `npm test`, `npm run e2e` and `npm run build`.

## Left to the builder

- Exact spacing and type sizes, within the current theme.
- The weekday format.
- The flame icon drawing.
- How "सारे बैज" opens: inline expand.
