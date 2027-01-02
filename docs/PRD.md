# Chess Coach: product requirements (PRD)

Version 1.2, 23 December 2026. Audience: the AI coding agent (Claude in Antigravity) and the owner.
Working name only: "Chess Coach". Reference build: `prototype/` in this repository.

## 0. How to use this document

- Build one phase at a time (section 14). Do not start a phase until the owner has approved the one before it.
- `prototype/site/` is a working, tested build of the whole learner flow. Treat it as the reference for behaviour, wording and look. Port it; do not redesign it.
- Where this PRD and the prototype differ, this PRD wins.
- "Must" is required for the phase. "Should" may be deferred with a note to the owner.
- Never add a paid service, an API key or a new dependency without asking the owner. The one planned paid service is the AI in section 8.7, from Phase 5.

**Changed in 1.2:** price is per student, with Basic and Pro plans (4A). The AI is chosen by a blind test of three models on quality, not price (8.7). Pro has 200 AI answers a month.

**Changed in 1.1:** the AI that answers open questions now arrives before the first pilot, not after launch (8.7). The coach adapts its manner to how the learner is playing (8.8). Parent consent moves to the same phase as the AI (12).

## 1. Summary

A chess coach that sits beside the learner. The learner sees only a chess board. The coach plays against them, speaks in their language, stops them at a mistake, makes them think, and answers spoken questions. It teaches openings, middlegame and endgame, then brings the learner's own mistakes back until they are fixed.

One codebase produces a web app and an Android app. iOS is planned but blocked by a licence question (section 4).

### Goals
1. A child who knows no chess can finish the first lesson alone, by listening.
2. The core coaching is free to run: voice, engine, reasons, openings and puzzles work on the device. AI is used only for open questions, with a daily limit, and the app stays useful without it.
3. A chess academy can give it to students for practice between classes and see what each student struggles with.

### Not in version 1
Online play between people, chat between users, video lessons, tournaments between people, in-app purchase, adverts, leaderboards, training our own AI model.

Clock games and practice tournaments against the coach were on this list until 30 December 2026, when the owner added them (6.2a).

### Honest positioning
Do not put "AI" in the app name or promise "ask it anything". Do not promise "become an expert". Say "from first move to strong club player". Do not use the name, voice or likeness of any real player as a coach. Historic games may be named factually ("Morphy, Opera Game, 1858").

## 2. Users

| User | Needs | Device |
|---|---|---|
| Student, 8 to 14 (main) | Clear voice, big board, short sessions, no typing | Android phone, shared tablet |
| Adult beginner | Same, without childish design | Phone, laptop |
| Parent | One short weekly report, trust that data is safe | WhatsApp |
| Academy coach (the buyer) | Give homework, see weak areas in a minute | Laptop, phone |

## 3. Decisions for the owner

The agent must use the default until the owner answers.

| # | Decision | Default | Why it matters |
|---|---|---|---|
| D1 | Is the app code open source? | Yes, GPLv3, client only | Stockfish requires it when it ships inside the app. See section 4 |
| D2 | App name and domain | "Chess Coach" placeholder | Check trademark and Play Store before launch |
| D3 | First audience | Ages 8 to 14 through academies | Decides consent, wording, AI rules |
| D4 | Price | Basic ₹99, Pro ₹299 per student per month, plus GST, at least 20 students per academy, paid outside the app | A test price. Confirm it in the first 10 demos (4A) |
| D5 | Languages at launch | Hindi and English | Others need a human-checked translation |
| D6 | AI provider and model | Decided by the blind test in 8.7. Candidates: Claude Sonnet 5.6, GPT-6.2 Sol, Sarvam 105B | Must allow use by minors. Quality decides; the price is set to cover the dearest candidate |

## 4. Free sources and licences (read before adding anything)

"On GitHub" does not mean "free to sell". Only use what is in the Allowed table. Checked on 23 December 2026; re-check before launch.

### Allowed

| Need | Source | Licence | Notes |
|---|---|---|---|
| Rules, legal moves, PGN | `chess.js` (github.com/jhlywa/chess.js) | BSD-2-Clause | Used in the prototype |
| Opening names and moves | github.com/lichess-org/chess-openings | CC0 | About 3,800 named lines in `a.tsv` to `e.tsv`: ECO code, English name, moves |
| Puzzles | database.lichess.org, `lichess_db_puzzle.csv.zst` | CC0 | About 6.2 million, with rating and themes. Not on GitHub |
| Engine | Stockfish.js 19 lite, single-threaded (github.com/nmrugg/stockfish.js) | GPLv3 | See the engine rule below |
| Engine alternative | Arasan (github.com/jdart1/arasan-chess) | MIT, with special terms for its GUI | Use only if D1 is "closed". Needs a WebAssembly build, which is not tested |
| Pieces: Matte (default) | MPChess (`public/piece/mpchess`, by Maxime Chupin) for king, queen and bishop, a Cburnett knight head, and our own pawn and rook | GPLv3+ and GPLv2+ | Remove it if D1 is "closed". Built by `scripts/pieces/build-matte.mjs` |
| Pieces: Chessnut | lichess-org/lila `public/piece/chessnut` | Apache 2.0 | Keep the notice |
| Pieces: Fantasy, Celtic, Spatial | same repository, by Maurizio Monge | MIT | Keep the notice |
| Pieces: RhosGFX | same repository | CC0 | |
| Pieces: Cburnett ("Classic") | same repository | GPLv2+ | Remove it if D1 is "closed" |
| Voice on Android and iOS | `@capacitor-community/text-to-speech`, `@capacitor-community/speech-recognition` | MIT | Use the phone's own free voice and recogniser |
| Fonts | Mukta (Google Fonts) | SIL OFL | Self-host the files |

### Not allowed
- Any piece set or sound marked CC BY-NC-SA (for example staunty, cardinal, california, maestro, tatiana, horsey). NC means no commercial use.
- Copying lessons, studies, comments or annotations from Lichess users, Chess.com, books or YouTube. Moves of a game are facts; someone's explanation of them is their work.
- `chessground` (GPLv3) if D1 is "closed". The prototype has its own small board; port that.
- Hosted text-to-speech or speech-to-text APIs.
- The Gemini API. Its terms (effective 23 March 2026) bar apps directed at, or likely to be used by, people under 18. A parent's login does not change this, because the child is still the user.

### What the free data does not contain
The openings file has names and moves, not the reasons behind them. Puzzles have themes, not explanations. The teaching text is ours to write. The prototype holds 18 lessons of it. This text is the real product, so a qualified chess coach must review it.

### Engine rule (D1)
Stockfish is GPLv3. If it ships inside the app, the app code that is combined with it must be offered under the GPL with its source. This is a summary, not legal advice; the owner should confirm it with a lawyer before selling.

- Default: publish the client app as GPLv3 and keep the server, the academy dashboard, the brand and the reviewed lesson text separate. Charging money is still allowed.
- Closed app: replace Stockfish with a permissive engine and remove the GPL pieces.
- iOS: do not ship Stockfish in the App Store build until a lawyer confirms. Apple's terms and the GPL are widely considered to conflict, and GPL apps have been removed.

Requirement: all engine use goes through one `Engine` interface (section 7), so that it can be swapped without touching the rest.

Requirement: a Licences screen in Settings lists every component, its licence and a source link.

## 4A. Plans and price

| | Basic | Pro |
|---|---|---|
| Price per student per month, plus GST | ₹99 | ₹299 |
| Lessons, games, puzzles, openings, mistakes, voice, reasons for mistakes | Yes | Yes |
| Coach adapts to how the learner plays (8.8) | Yes | Yes |
| Homework, dashboard, weekly report | Yes | Yes |
| Open questions answered by AI | No | 200 a month, at most 20 a day |

- Sold to academies, at least 20 students. An academy may mix plans.
- Never sell or advertise "unlimited".
- Unused answers do not carry over. The count resets on the 1st, Indian time.
- No price, plan name or payment link appears inside the app. The academy pays by invoice.
- A child on Basic, or over the limit, is never shown an upgrade message. The coach simply answers from templates.

Cost of AI per Pro student, for the dearest candidates (US$2 in, US$10 out per million tokens; 2,500 tokens in and 300 out per answer; US$1 = ₹85; 18% GST on imported services, to be confirmed by the owner):

| Use | AI cost a month | Left from ₹299 before other costs |
|---|---|---|
| Typical, 60 answers (a guess, to be measured) | about ₹48 | about ₹251 |
| Full limit, 200 answers | about ₹160 | about ₹139 |

Rule: AI at the full limit must stay below 60% of the Pro price. If the model, its price or the exchange rate breaks this, change the limit or the price for new academies. Do not quietly move to a weaker model.

## 5. Learner flow

Design: `docs/superpowers/specs/2026-12-27-coaching-room-design.md`.

```
First open -> Language -> "Are you new to chess?" -> yes: first class
                                               -> no: three games with the coach (or the short test, or "I know my level") -> the plan -> first class
Today (Home) = today's class, one idea:
     warm-up (due mistakes) -> learn (the lesson) -> you tell me (guided positions)
     -> practice (6 puzzles of the idea) -> a game with the coach -> review and homework
     Result after each step -> "Next: {step}"
Learn -> the coach's picks, ten stages of the path (none locked), Openings explorer
Play -> a game with the coach, a friend game, Puzzles, Puzzle Rush
Me -> mistake notebook, progress, weekly report on WhatsApp, Settings
```

### How learning works
1. See: the coach says why each move is played and shows a green arrow.
2. Recall: the same opening without arrows.
3. Use: a full game against the coach.
4. Repair: each mistake from a real game is saved as a position and returns after 1, 3, 7 and 21 days. A wrong answer sends it back to the start. After five correct answers it is retired.

## 6. Screens

Port text from `T` in `prototype/site/app.js`. All text lives in one language file per language.

### 6.1 First open
Design: `docs/superpowers/specs/2026-12-27-coaching-room-design.md` section 7 (earlier: `2026-12-26-coach-led-flow-design.md`).
1. **Welcome:** the coach's face, what it does, three promise rows that say only what the code does, and a हिंदी | English switch. Tapping "शुरू करें" makes the coach say it is a computer program (PRD 13); without a voice the same words are on the screen. The coach is **महेश सर** / **Coach Mahesh** (owner, 1 January 2027), and every page that introduces him says he is a computer program. A class's human teacher is still called "कोच".
2. **Question:** "क्या आप शतरंज में बिल्कुल नए हैं?" (spec 2027-01-01 first games). Yes starts the first class. No offers three games with the coach, and as smaller choices "छोटा टेस्ट शुरू करें (लगभग 2 मिनट)" and "मुझे अपना स्तर पता है".
   - **The games:** no help, the coach one step stronger after a win and easier after a loss; Home shows them until the plan is taken. The results set the first stage, the mistakes found in the games the first lessons (`src/core/check.ts`). No rating is shown.
   - **The test:** six positions from `src/content/placement.json` (CC0 puzzles, one learner move each), no teaching, a "पता नहीं" button. The number right sets the first stage, the coach strength, how much the coach talks and the first puzzle rating. The first stage follows `src/core/levels.ts` (spec 2027-01-01 levels). The result says "आप यहाँ से शुरू करेंगे: {stage}", then "पहली क्लास शुरू करें". Back or Escape during the test returns to this step.
   - **Level list:** new / knows the moves / plays often / plays well. Nothing is chosen at first, and "पहला सबक शुरू करें" waits for a choice.
   - After the test or a choice the coach shows three computed lines: अभी, लक्ष्य, कैसे (spec 2026-12-29 coach route).
3. The first lesson is the first class's learn step.

No name is asked: a fun name and an avatar are given, and can be changed on Profile. The voice test is in Settings; the board shows a one-time tip for Speak.
Accept: under 30 seconds with no typing on the "I know my level" path; the test about 2 minutes.

### 6.2 Home
Four tabs: आज (Today), सीखें, खेलें, मैं. Today is today's class (`src/core/klass.ts`, spec 2026-12-27 sections 3 and 5):
- **The coach's one sentence:** the weakness from the last finished coach game whose review is complete, or the count of mistakes due, or that the class is done; otherwise the learner's stage and today's lesson. (`src/core/plan.ts`)
- **Class card, the only card:** "आज की क्लास" and the minutes left, the lesson's title, one line on the idea (`ideas.<id>`), a bar with one part per step, and the one main button inside it: "क्लास शुरू करें", then "आगे: {step}" (or "अपना खेल जारी रखें" when a game is saved).
- **The steps,** folded under "क्लास में क्या होगा?" (open beside the card on a computer), in a fixed order, each only when it has content: दोहराना (up to 3 due mistakes), सबक (the lesson), आप चाल बताइए (4 guided positions of the idea, or of the opening's line), अभ्यास (6 puzzles of the idea), कोच से खेल (a coach game, from a position of the idea when it has one; a saved game is resumed; until a beginner knows every piece, check and mate it is a small game with the piece just learnt: star hunt, pawn race or save the king, and the next lesson can start the same day), सार और गृहकार्य (the game's first slip and homework). Each row runs its step. Only sessions started from the class move it on. A class carries over to the next day until finished. Puzzles that cannot load skip their steps with a note.
- **The envelope (आज का लिफ़ाफ़ा):** opens when the class is finished and always holds something to play: the finish of a famous game (`src/content/famous.json`, 8), a puzzle a little above the learner's rating, or a game from खेल का मैदान. A beginner who has not met checkmate gets the game that fits the lesson. The order is fixed, never luck, never sold. An unopened one waits. (`src/core/gift.ts`, spec 2026-12-30 daily journey)
- **Tomorrow's clue (कल का सुराग),** once the class is done: a riddle about the next class's lesson (`clues.<id>`), taken from the coach's picks, with the line that the coach may change it.
- **Finished:** "आज की क्लास पूरी", the homework card (3 puzzles of the idea, or the lesson again) and "और खेलें".
- **Stage test:** when every lesson of a stage is done, Home and Learn offer its test (`src/core/exam.ts`, spec 2027-01-01 good coach): six positions, one move each, no help, four right to pass. Otherwise the result names the lessons to go over, and another try brings new positions. It locks nothing.
- **What else waits** (a class teacher's homework, a stage's test, an unopened envelope) is one quiet row each under the card.
- **Learn** (spec 2027-01-01 new look) answers, from the top: where am I (one stage of the ten at a time, with arrows, "आप यहाँ हैं" and a bar), what will I learn here (the coach's words: the stage's goal and the lessons left), what now (the next lesson with its button: the coach's pick when it is in this stage, otherwise the first not done), the stage's lessons with a short plain meaning each (`short.<id>`), their stars, and the stage's test at the end. None is locked. Below: खेल का मैदान, and ओपनिंग only from stage 4 on. Today's class is made from the coach's first pick (`src/core/picks.ts`). The newest coach games are analysed by themselves on Home and here. How the learner is playing, and the thinking habit, are on Profile.

The rating is on Profile, not on Home.
Play is one card with one main button (start, or continue with "new game" beside it). The strength is a chip that opens the four choices. "और विकल्प" holds play without help. Small tiles hold the friend game and Puzzles.
Accept: one main button per screen; every lesson can be opened, none is locked.

### 6.2a The way to beating the coach, and competitions (decided 30 December 2026)
1. **Beat the coach (कोच को हराओ), built up to coach 5 of 8:** a tile on Play opens a hill of eight coaches with the app's own coach at the top. Three wins in the last 5 games beat a coach and open the next. No help, no take back, no easing, and the rating does not change; the colours take turns. An unfinished ladder game has a place of its own beside the free game; giving it up is a loss. A lost game shows its costly move, the computed reason and the lesson for it. The board shows the coach's name, "बिना मदद" and the wins so far in the lesson bar's place, and that coach's face. Coaches 6 to 8 say "जल्द आ रहा है" until their lessons exist. No rating is shown for any coach until people with known ratings have played them. "पूरी ताकत" stays outside the ladder. Spec `docs/superpowers/specs/2026-12-30-coach-ladder-design.md`. **The coach test (`#trial`)** is a page for people with known ratings, reached by its link only: they type a rating, play any of the eight coaches, and send the results themselves. It asks no name and changes nothing else in the profile.
2. Not built, needs its own design note and the owner's yes: **Competition preparation (मुकाबले की तैयारी):** the date typed by the learner, days left, the day's preparation, a clock game against the coach (no help, no take back), and a practice tournament of three games against coaches. Nothing between people.

### 6.3 Board (the heart of the product)
- The board, the coach (face, last words, and in a game or lesson three ready questions: "अब क्या करूँ?", "कोई खतरा है?", "मेरी चाल गलत क्यों थी?") and the buttons. In whole games also the list of moves, both players with what they have taken, and back and forward to look at an earlier position; the coach's bubble names his last move in words. Nothing else.
- On a computer the board is as large as the height allows, the menu is on the left, and the coach, the moves and the buttons are in one panel on the right.
- On an upright phone the board takes the whole width of the screen, with the buttons at the bottom edge.
- In a lesson, a lesson bar above the board: the title ("{idea} · {step}" in a class step), a progress bar with a count, and a goal chip ("लक्ष्य: …"). Collect lessons count the pawns taken; line lessons count the learner's moves of the line. On a landscape phone the bar sits beside the board, above the coach.
- The board starts with the lesson's task; the coach's introduction is on the first open (6.1).
- In a Puzzle Rush (6.6), a rush bar in the lesson bar's place: time left, score, and three hearts for the mistakes left. Hint and Take back are hidden during a run.
- In a game from खेल का मैदान (6.6a), a game bar in the lesson bar's place: the game's name and level, its count (moves, time or score) and its stars; a boss bar is dark. In timed games Hint and Take back are hidden.
- A one-time tip above Speak ("कुछ भी पूछना हो तो यहाँ दबाइए") shows on the first board visit of a profile. Tapping it, tapping Speak or the first move puts it away for good.
- Speak or Space starts listening; a tap outside the board does nothing.
- The edge of the board shows state: red = listening, gold = speaking, dim pulse = thinking.
- Move by drag or by tap-tap. Legal squares show dots. Pawns promote to a queen; other pieces by voice.
- Android back button and Escape go Home. A free game is saved after every move.
- If voice is unavailable, the words stay in the bubble and Speak becomes Type, which opens a text box.
Accept: works at 360 px width; every square is reachable by keyboard and has a spoken label.

### 6.4 Result
After a class step the main button is "आगे: {next step}" and the second is "क्लास पर वापस". Lesson: stars (3 = no slips, 2 = one or two, 1 = more), the key idea in one or two sentences, next step. Game: win, loss or draw, the rating change, new badges and the buttons. A finished coach or friend game has a large "गेम रिव्यू" / "Game review" button (6.5a); the review does not start by itself. It replaces the earlier six small mistake boards.

A game from खेल का मैदान (6.6a): large amber stars (none on a lost boss), a line with the count, the XP gained, new badges, and a "नया पत्ता" card when a card was just earned. The main button is "अगला स्तर" when a next level has just opened, otherwise "फिर से"; the second is "खेल का मैदान". Confetti when a level or round first reaches 3 stars or on a boss's first win, never under reduced motion. A lesson result also shows "नया पत्ता" the first time the lesson is finished.

### 6.5 Mistake notebook (गलती की कॉपी)
The first row on Me. Every saved mistake with a mini board (the move played in coral, the better move in teal), "आपने: … · बेहतर: …", and when it comes back ("आज", or "{n} दिन में फिर" with "{box}/5 सही"). Chips filter by part of the game. The main button "आज की {n} दोहराइए" runs the due positions one after another; the coach confirms or gives a hint. Retired mistakes are counted at the end. Spec 2026-12-27 section 8.

### 6.5a Game review
Full design: `docs/superpowers/specs/2026-12-24-game-review-design.md`; its order since 1 January 2027: `2027-01-01-review-guided-design.md`. Opened from the result screen, or from "पुराने गेम" / "Past games" on Profile: the last 20 finished games of the profile, newest first (date, coach level or friend, result, accuracy once reviewed). Only games that reached an end (checkmate, stalemate, draw) are kept. The review screen is loaded only when opened.

- **Analysis**: on the device, after the game, through `Engine`: 150 ms per position, 2 lines. A progress line shows while it runs and the child can already step through the moves. Leaving stops it; coming back continues from where it stopped. Nothing leaves the device.
- **Report first**: the coach's one sentence, "रिव्यू शुरू करें", the graph, a table with both players' accuracy and how many moves got each mark, then the parts of the game and where to improve. After the last move the walk leads back here.
- **Marks** for every move of both sides, by the win chance it lost: शानदार / Great (`judge` says great and loss under 12), सबसे अच्छी / Best (under 3 and the engine's own first choice), अच्छी / Good (under 3), ठीक / OK (under 7), चूक / Inaccuracy (under 12), गलती / Mistake (under 25), बड़ी गलती / Blunder (25 or more). Mistake and worse start at the same loss as the in-game slip (12).
- **Accuracy**: each move scores round(100·e^(−loss/25)); the scores are averaged. Shown for every player, and per phase where the player has at least 3 moves in it. "पिछले गेम से N ज़्यादा" shows only when it went up.
- **First attempt**: where the coach took a move back, the child's first try counts for accuracy, key moments and "where to improve". The move list shows the game as played, with a marker.
- **Key moments** (up to 3 for each reviewed player): the biggest loss; the turning point (the move itself must have lost at least 7); and a great move, or a good move in a hard position, when there is one. They are heard from the report ("सिर्फ़ खास पल") and can be skipped. The words also show as text.
- **Guided walk**: the coach on top, the board after the move with its two squares lit and the mark on the piece, a bar for who is ahead, one large "अगली चाल". Also first/back/last, arrow keys, the moves as one strip, and an SVG graph that can be tapped. "बेहतर चाल" shows the better move on the position before. The coach's words for the move shown are always on the screen, for every move, and are read aloud; one button turns the voice off: what a good move did; for a move that lost something, what went wrong and then the better move with what it would have done. "देखिए आगे क्या होता" / "See what happens" plays the engine's line on the board, at most 7 half-moves. A reason is given only when it was computed; otherwise the coach says there is no single clear reason and gives the better move. Moves by the coach, by either side of a friend game, and in a ladder game are told in neutral wording. Spec 2026-12-31 review explain.
- **"What were you thinking?"** (`src/core/think.ts`, spec 2027-01-01 good coach): at the learner's own key mistakes, also those the coach took back, the coach asks before giving the reason. Five answers, "not now", or the learner's own words, typed or spoken, in Hindi, English or Hinglish (`src/core/own-words.ts`, sorted by rules on the device; the words are not saved). The reply is computed from the position. Once one answer makes up half of the last ones (at least four), Learn shows it as a habit with one piece of advice.
- **Players who know the game** (Welcome answers "अक्सर खेलता हूँ" or "मैं अच्छा खेलता हूँ") also see the evaluation and the best line, up to 6 moves.
- **खुद कोशिश करो / Try it yourself** on a mistake or blunder: the board opens before that move. It grades and gives XP only when that slip is in the mistake notebook (गलती की कॉपी) and due today; otherwise it is practice.
- **The mistake notebook (6.5)**: the child's mistakes and blunders from a coach game are added once per game, with no duplicate positions. Friend games add nothing and never change rating; both sides are shown as सफ़ेद and काला.
- **Where to improve**: accuracy by phase; one sentence about the most common computed fault; a button for the matching puzzle theme. Endgame faults go to `rookEndgame` when a rook is on the board, otherwise `pawnEndgame`. Every fault has a sentence; with no matching theme only the button is left out.

Accept: works at 360 px; every control reachable by keyboard with a label; first web load stays under 1 MB (bytes transferred, i.e. compressed).

### 6.6 Puzzles (Phase 3)
Themes: mate in 1, mate in 2, fork, pin, skewer, hanging piece, back rank mate, discovered attack, pawn endgame, rook endgame. Start near the learner's level; adjust by success. The board screen is the same as in 6.3.

**Puzzle Rush (तेज़ पहेली)**, the main button of the Puzzles tab:
- A run lasts 3 minutes and allows 3 mistakes. Puzzles come from all themes. The first is 300 below the puzzle level (kept between 500 and 1500), and each solved puzzle makes the next one 60 harder.
- A wrong move costs a heart; the arrow shows the right move, then the next puzzle comes.
- Each solved puzzle gives 2 XP and counts for the day; the puzzle level does not change.
- The result shows the score and the record (kept on the device); a new record gets a short confetti burst, never under reduced motion. Leaving mid-run ends it with no result.
- Badges: 10 and 20 in one run.

### 6.6a खेल का मैदान (fun games)
Full design: `docs/superpowers/specs/2026-12-27-fun-games-design.md`. A tile on Learn opens the Games page: four short games, a boss for each stage, and "मेरे पत्ते · {n} / 48". The rules live in `src/core/fun/`; the board screen, coach strip, voice and result are the usual ones. Nothing leaves the device.
- **तारे बटोरो / Star hunt:** one piece (rook, bishop, knight, queen), stars and rocks; collect every star in the fewest moves. 10 seeded levels per piece, par from 2 to 9; par or fewer gives 3 stars, par + 2 gives 2, more gives 1. The next level opens on any stars. Take back gives the star back. No engine.
- **प्यादों की दौड़ / Pawn race:** pawns only, learner white. First to the last rank, or taking every enemy pawn, or leaving the other side without a move, wins. Three levels (3, 5, 8 pawns), the coach a small minimax in core, not Stockfish. One star per level won.
- **मुफ़्त का माल / Free piece:** 60 seconds of hanging-piece puzzles rated up to 1200 whose answer is a capture, easiest first, no lives. 8 right gives 3 stars, 5 gives 2, 2 gives 1; the best is kept. 2 XP per right answer.
- **राजा बचाओ / Save the king:** 10 seeded check positions; the coach asks one way out (move the king, block, take the checker). Another way counts as a mistake and resets. Up to 1 mistake gives 3 stars, up to 3 gives 2. Opens after the `check` lesson.
- **Bosses (बॉस):** one per stage, opened when every lesson of the stage has stars (the 32 deep lessons of stages 7 to 10 do not count). Basics: K+Q mate in 15 moves. Opening: a level-1 game against the coach, judged after its reply to move 10 (develop, castle, material). Middlegame: fork, pin and discovered attack puzzles rated 1000 to 1300 with no wrong move. Endgame: K+R mate in 25 moves. Hints yes, take back no, no easing. A boss is not a real game: no rating, game list, notebook entry or game XP. The first win gives 50 XP, a badge and a card; later wins give 10 XP.
- **Day credit:** every finished level, round or boss attempt counts in the day's log, so it keeps the streak; it is not a lesson, game or puzzle.
- **मेरे पत्ते / My cards:** 86 cards (78 lessons, 4 games, 4 bosses), worked out from the saved state, never stored. Two across at 360 px. An earned card opens large; a locked card says how to earn it and reads as "बंद, {how}".
Accept: works at 360 px; every control reachable by keyboard with a label; an old profile with no games record loads unchanged.

### 6.7 Openings explorer (Phase 3)
Search by name in English; move through the line on the board; button "Learn with the coach" where we have a written lesson, otherwise "Play from here". While a free game is being played, the coach may name the opening once it is recognised.

### 6.8 Progress
Profile is short, on one page. At the top: the avatar, the name, the level with its points bar, and the change button. Then "इस हफ़्ते" (days, lessons, games), "मैंने क्या सीखा" (the lessons by the day each was last finished, हो गया or पक्का, the newest 7 days) and the next badge to earn. Below are rows, closed until opened; a row with nothing in it is hidden:
- all badges, including the four boss badges (6.6a)
- past games
- game rating
- puzzle rating
- which part is how strong, and whether the last games went better than the ones before
- "मेरी रिपोर्ट" ("My report"), the weekly report
- the profiles on this phone
- the account card: log in, what is saved online, the class, and the coach's own classes (6.12)

Above the folded rows, "आपकी सोचने की आदत" shows the learner's thinking habit once it has been noticed (moved here from Learn on 2027-01-01). Settings is last. The report keeps days played, lessons, games and mistakes fixed for the last 7 days, the 7-day chart, and a report to copy or send on WhatsApp. Next to it, "Send to your coach" makes the weekly coach card: the week's numbers, ratings, parts, the week's repeated mistake and lessons done, with no name. It goes as a WhatsApp link that adds the student to the coach's "My class" page in the coach's browser (web version on GitHub Pages; spec `docs/superpowers/specs/2026-12-27-coach-card-design.md`). The share of good moves in opening, middlegame and endgame shows only after 5 moves in that part. The report text is shown in full before sending.

### 6.12 Login and the coach's class
Spec: `docs/superpowers/specs/2026-12-27-login-coach-design.md`. Login is for adults only: a tick "मैं 18+ हूँ।" (self-declared) unlocks "Google से लॉगिन" and "ईमेल पर कोड भेजें" (a 6-digit code). The login box says what is saved: progress, and the email for login only; never the voice; delete everything at any time. Only a profile the adult chose is saved online; newest copy wins between phones.

A coach (any logged-in adult) makes up to 3 classes, each with a 5-character code and a WhatsApp invite link (`#join=CODE`). A student's adult logs in, picks the profile and joins. The coach sees each student's nickname, ratings, 7 days of activity, weak part, last 5 games and homework, from a small summary row, never the saved state. The coach gives homework (a lesson, puzzles of a theme, or a coach game; due tomorrow, Friday or next week), sees who finished, and can send one reminder. While a student in a class plays with the app in front, the coach can watch the board live, read-only; a game against a friend on the same phone shows only "दोस्त से गेम". The student can leave the class; the coach can remove a student.

### 6.13 A game with a friend, by link (decided 1 January 2027)
Spec: `docs/superpowers/specs/2027-01-01-friend-live-design.md`. A logged-in adult's account makes the invite; the friend opens the WhatsApp link (`#play=KEY`) and plays as a guest, with no account and no first questions. The inviter lets the friend in. No clock, 10 or 15 minutes; ready-made messages only; names only from our own list; no rating. The coach is silent in the game and goes through it with each player afterwards, each on their own phone. The server deletes a game after 7 days. Playing two on one phone stays. The choice shows only when `FRIEND_GAME` is `1` in the build.

### 6.9 Settings
Language; the app's colour (dark or light); coach strength (4); how much the coach talks (only on mistakes / explains everything); voice and speed with a test button; adjust to how I play; board; pieces; licences; privacy; erase progress with a confirmation.

### 6.10 Boards and pieces
The learner picks a board and a piece design separately, from picture swatches. The choice applies at once everywhere.

| Board | Light | Dark |
|---|---|---|
| Wood (default) | #e2c08f | #8d5a3a |
| Blue | #d6dee8 | #54779c |
| Green | #e8ead2 | #5f8a58 |
| Dark wood | #b98a5e | #5b3422 |
| Marble | #eceae6 | #8f9296 |
| Purple | #e6def0 | #8468a8 |
| Pink | #fbe3e4 | #c9788a |
| Night | #8a97a8 | #3f4b5c |

Pieces: Matte (default, on the green board), Chessnut, Fantasy, Celtic, Spatial ("Modern"), RhosGFX ("Warm"), Cburnett ("Classic", only if D1 is open). Boards are plain colours; do not import board images.

### 6.11 Look
"Coaching room" (spec 2026-12-27 section 1): light paper `#FAF7F0`, white cards, ink `#1B2A41`, teal `#0F766E` for the one thing that matters, amber for streaks and homework, coral for mistakes. Mukta for headings and text. Every text pair, in both looks, at least 4.5:1 (`src/ui/theme.test.ts`). Touch targets at least 44 px. Respect "reduce motion".

Since 1 January 2027 (spec `docs/superpowers/specs/2027-01-01-new-look-design.md`): the app is dark green by default, with a light choice in Settings ("ऐप का रंग"). Marigold marks the one main button of a screen. The coach's words are always a white bubble. All of it is in `src/ui/look.css`, loaded after `styles.css`.

## 7. Architecture

One Vite + React + TypeScript single-page app. Capacitor wraps the same build for Android. Supabase only from Phase 5, for consent, codes, sync and the AI function. No server is needed before that.

```
src/
  core/        pure logic, no React, no browser calls: judge, phase, pickReply, facts, explain, manner, intent, srs, lessons
  engine/      Engine interface, stockfish worker
  voice/       Voice and Listener interfaces: web, native
  content/     lessons, openings.json, puzzles/*.json, i18n/hi.json, i18n/en.json
  data/        Store interface: local first, Supabase later
  ui/          Board, screens
scripts/       build-openings, build-puzzles, verify-content
android/       Capacitor project
prototype/     reference only, never imported
```

```ts
interface Line { cp?: number; mate?: number; pv: string[] }          // score from the side to move
interface Engine { analyse(fen: string, o: { lines: number; ms: number }): Promise<Line[]>; stop(): void }
interface Voice { ready(lang: string): Promise<'ok' | 'missing' | 'unsupported'>; speak(text: string, o: { lang: string; rate: number }): Promise<void>; stop(): void }
interface Listener { available(lang: string): Promise<boolean>; listen(o: { lang: string }): Promise<string>; stop(): void }
interface Coach { explain(f: Facts, lang: string): string; answer(text: string, ctx: Context): Reply | null }   // null: ask the AI, if allowed
interface OpenAnswer { ask(q: string, f: Facts, o: { lang: string; manner: Manner }): Promise<Reply | null> }   // Phase 5; null: use a template
```

Rules
- The engine runs in a Web Worker, one search at a time. Use the single-threaded lite build: it needs no special server headers.
- Start analysing the learner's position while they think, so feedback after a move comes in under 1 second on a mid-range phone.
- Everything except sign-in and sync works offline after the first load.
- Settings and progress go through `Store`. Local storage first (IndexedDB), then sync.

## 8. The coach

Three layers, in this order. Each one works without the next.

```
Stockfish     what is wrong, what is better, what the opponent threatens
Our code      why: a tested fact such as "the knight has no support"   (8.2)
Words         a written template (8.3), or the AI for open questions (8.7)
```

The AI never decides what is true on the board. In the prototype, open questions are answered by Claude inside claude.ai; the real app needs its own server for that.

### 8.1 Judging a move (port from `coach.js`)
- Win chance = 100 / (1 + e^(-0.00368208 × centipawns)); mate = 100 or 0.
- Loss = best chance before the move minus chance after it.
- Loss of 12 or more is a slip: "danger" if the learner now stands below 55, otherwise "missed chance".
- The best move, when the second best is at least 15 worse, earns praise.
- First slip: take the move back and ask a question. Second: name the piece to look at. Third: show a green arrow. After that, accept any move.
- Judge a learner's first try only. Retries do not count as new slips.

### 8.2 Facts
`facts(fen, move, lines)` returns only things that can be computed and tested:

`hangs` (piece left where it can be won), `allowsMate` (in n), `missesMate`, `losesExchange`, `allowsFork`, `missesFork`, `breaksPin`, `missesPin`, `backRankWeak`, `kingStuckInCentre`, `earlyQueen`, `movedTwiceInOpening`, `undevelopedPieces`, `givesUpCentre`, `openFileForRook`, `passedPawn`, `kingInactiveInEndgame`, `losesOpposition`, `stalemateRisk`, `bestMove`, `threat` (the opponent's best reply), `worstPiece`.

Each fact has a detector, a priority and at least three tests: a position where it is true, one where it is false, and a tricky one.

### 8.3 Explaining
Choose the most important fact and fill a template. Two sentences at most: what happens, then the habit to learn. At least three wordings per fact per language, never the same one twice in a row.

```json
{ "id": "hangs", "priority": 90,
  "hi": ["{sq} पर आपका {piece} अकेला रह गया, मैं उसे मार सकता हूँ। चाल से पहले देखो, कौन सा मोहरा बिना सहारे के है।"],
  "en": ["Your {piece} on {sq} has no support, so I can take it. Before you move, check which of your pieces is alone."] }
```

If no fact is found, say so honestly: "The computer prefers {move}. Compare where each move puts your pieces." Never invent a reason.

### 8.4 Doubts by voice

| The learner asks | Reply built from |
|---|---|
| Why is this move wrong? | Facts of the last slip |
| What should I do? What is the plan? | Phase plan, then `worstPiece`, then a question back |
| What if I play knight to f3? | Parse the move, analyse it, explain the result |
| What is your threat? | `threat` |
| Who is better? | Win chance in words, no numbers |
| What is a fork, a pin, castling, stalemate? | Glossary of 40 terms |
| Which opening is this? | Openings data |
| Hint, take back, new game, home, easier, harder, teach me the endgame | Command |
| Anything else | AI in Phase 5 (8.7). Without it: "I can help with this position. Ask: why was it wrong, what is the plan, or what if I play…" |

Accept: a test set of 150 real sentences (Hindi, English and mixed; at least 50 collected from children) with 85% or more sent to the right intent, and no wrong command that loses a game.

### 8.5 Thinking habits
The coach teaches one routine: what does the opponent want; checks, captures, threats; what is the reply; improve the worst piece; is my king safe. In endgames: activate the king, push passed pawns. Repeat it in short forms through lessons and mistakes.

### 8.6 Coach strength
Four levels. Level 4 plays the best move. Lower levels choose among up to 8 good-enough moves; allowed loss 25, 12, 5 and 0. Never miss a mate in 1 on purpose above level 1. Level 1 must be beatable: accept when 5 real beginners win at least 1 game in 5.

### 8.7 AI for open questions (Phase 5)

**When it is used.** Only when 8.4 cannot answer. Commands, "why was it wrong", hints and lesson lines never call it.

**We do not train a model.** We give it facts, rules and examples:
1. Facts: position, learner's level, last slip with its fact from 8.2, Stockfish lines, and the list of moves and squares it may mention.
2. Rules: at most two short sentences; use only the facts given; ask before telling; if the facts do not answer the question, say so; speak simply and kindly; never claim to be human.
3. Examples: `content/coach-examples.json`, 60 or more question, facts and answer sets written or approved by the reviewing chess coach, in Hindi and English. Send the 4 to 6 closest ones.
4. For "what if" questions, our code runs Stockfish first and adds the result to the facts.

**Request flow**
```
App -> Supabase Edge Function -> AI provider -> checks -> App
```
- The API key lives only on the server.
- Send: facts, question text, language, level, `manner` from 8.8. Never send name, academy, age, contact, voice or student id.
- The model returns JSON: `{ "say": "...", "moves": ["Nf3"], "squares": ["e5"] }`.
- Checks before speaking: valid JSON; every move is legal in the given position and is in the allowed list; every square named in `say` is in the allowed list; length; the content filter. One failure means: use the template answer. Do not retry in a loop.
- 4 second limit, then the template answer. No network: template answer at once.
- Limits, enforced on the server: Pro plan only; 200 AI answers per student per month and 20 per day; a spending stop for the whole service, set by the owner, with an email at 50% and 80%. When a limit is reached, the coach continues with templates and does not nag. Template answers and failed checks do not count against the student.
- A "wrong answer" button in the coach dashboard saves the position, facts and answer, with no student details.
- Open questions that are not about chess get a fixed, friendly line back to the game.

**Provider rules for minors.** Claude's API may be used in products for minors if the app tells users that they are talking to an AI, follows child-safety and privacy law and says so publicly, and adds safeguards such as age checks, content filtering and monitoring. OpenAI has similar rules and requires zero data retention before processing personal data of children under 13. Re-read the provider's page before Phase 5.

**Choosing the model.** Prices on 23 December 2026, per million tokens. One answer = 2,500 tokens in, 300 out, without caching. "Full limit" = 200 answers for one student, before GST.

| Candidate | In / out | Full limit | To settle first |
|---|---|---|---|
| Claude Sonnet 5.6 | US$2 / US$10 | US$1.60 | Safeguards for minors, as above |
| GPT-6.2 Sol | US$2 / US$10 | US$1.60 | Zero data retention, because some students are under 13 |
| Sarvam 105B | ₹10 / ₹25, introductory until the end of 2026; ₹29.28 / ₹73.20 was listed in August 2026 | ₹6.50, or about ₹19 | Written confirmation that a children's chess app is allowed. Its terms let under-18s use it with verifiable parental consent |

Cheaper fallbacks to include if the owner wishes: Claude Haiku 5.5 and GPT-6 Luna, both US$0.10 / US$0.50.

Blind test:
1. Every candidate gets the same 100 cases, facts, rules and examples, and passes through the same checks.
2. Answers are shuffled and unlabelled. The reviewing chess coach marks each: correct or not, would I say this to my student, natural Hindi or not.
3. Drop any model that fails the gate below. Among the rest, choose the one with the most "I would say this" marks. If two are within 3 marks, take the cheaper.
4. Also record the time to answer and real tokens used, then recalculate 4A.
5. Keep the provider behind one adapter so that it can be changed in a day. Repeat the test every six months.

**Gate before any child uses it.** 100 test cases, chosen from real beginner mistakes and marked by the reviewing chess coach:
- After the checks, no more than 2 of 100 answers contain a wrong chess statement.
- None contains an illegal move, an unkind line or a claim to be human.
- At least 80 are marked "I would say this to my student".
- Run the same set again whenever the model, rules or examples change.

If no model passes, launch with Basic only and do not advertise open questions.

### 8.8 Adapting to the learner (Phase 2, no AI needed)

A child may be rushing, stuck or losing heart. The app cannot know feelings. It can see how the game is going and change its manner.

| Signal in this game | `manner` | What the coach does |
|---|---|---|
| 3 moves in a row under 2 seconds, with a slip among them (not lesson moves or recaptures) | `slow_down` | "आराम से। इस बार चाल से पहले पूरा बोर्ड देखो।" |
| The same fact twice | `show_differently` | Stops repeating the sentence; shows an arrow or a small easier position with the same idea |
| 3 slips in the last 4 moves | `encourage` | Points to one good move already played, lowers coach strength by one level for this game, goes to hints sooner |
| 60 seconds without a move | `offer_hint` | "इशारा चाहिए?" once, then waits quietly |
| Learner says "I can't do it", "मुझसे नहीं होगा" | `ease` | "ये मुश्किल जगह थी।" Offers a small easy task, a break or going on |
| 30 minutes without a break | `break` | Suggests a short break once |
| 5 good moves in a row | `stretch` | Fewer words, slightly stronger play |

Rules
- The learner's words come first, then `encourage`, `show_differently`, `slow_down`, `offer_hint`, `break`, `stretch`. At most one change of manner every 5 moves.
- Never name a feeling or judge the child. Not "you are upset", "you are not paying attention" or "that was careless". Describe the board and the next step.
- Praise only what was really good, and say what it was. No empty praise.
- Signals stay in memory for the current game. Do not save, sync or report them, and do not show them to parents or coaches. The AI receives only the `manner` word.
- The coach is warm but is a computer. It does not say it is a friend, has feelings, or will miss the child. It never pressures the child to keep playing.
- Settings has a switch, "Adjust to how I play", on by default.
- If a child speaks of being hurt, unsafe or in serious distress, stop the lesson and give a fixed message, never an AI one: this matters, please tell your parent, teacher or another adult you trust now; in India, Childline is 1098. A child-safety expert must review the wording and the trigger list, and the owner must confirm the number before launch.

Accept: every row has tests for "fires", "does not fire" and "cooldown"; the owner and the reviewing coach approve every line; nothing about manner appears in storage or network traffic.

## 9. Voice (free)

| Platform | Speaking | Listening |
|---|---|---|
| Web | `speechSynthesis` | `SpeechRecognition` where it exists (Chrome, Edge); otherwise a text box |
| Android | text-to-speech plugin | speech-recognition plugin |

- Do not use the Web Speech API inside the Android app: speaking in Android WebView is unreliable. Use the plugins.
- On first use check that a Hindi voice exists. If it is missing on Android, open the voice install screen through the plugin and show captions meanwhile.
- Pick the best local voice for the language; let the learner test it.
- Never listen while speaking. Listen only after a touch, stop after 1.5 seconds of silence or 9 seconds in total. Never listen in the background.
- In web browsers, speech recognition may send audio to the browser maker's server. Say so in the privacy text. Do not store audio.
- Write Hindi speech in Devanagari, with chess words spelled as they are said (बिशप, रूक, क्वीन). Speak squares as "e4".
- Normalise what was heard before intent matching: knight / night / नाइट / घोड़ा; rook / रूक / हाथी; bishop / ऊँट; queen / क्वीन / रानी / वज़ीर; king / राजा; pawn / प्यादा; "ef three" to f3.

Later improvement, still free: the lesson lines are fixed text, so they can be recorded once as audio files, by a human or by an open-source Indian-language voice, and shipped with the app. AI4Bharat Indic-TTS code is MIT and covers 13 Indian languages; check the licence of the exact voice model before using it.

## 10. Content

### 10.1 Lessons
18 are ready in `prototype/site/coach.js`: 6 basics, 4 openings (Italian, London, Queen's Gambit, Caro-Kann), 5 middlegame (fork, pin, back rank mate, Opera Game, king attack), 3 endgame (opposition, Lucena, queen mate). Move them to JSON:

```ts
type Lesson = { id: string; stage: 'basics'|'opening'|'middlegame'|'endgame'; side: 'w'|'b'; piece: string
  goal: 'collect'|'line'|'best'|'mate'|'queen'; fen?: string; line?: string[]; best?: string
  text: Record<Lang, { title: string; steps: string[]; win: string }>
  reviewedBy?: string }
```

Target for launch: 40 lessons. Eight deeper ones (stage 7) were added on 1 January 2027, and 24 more (stages 8 to 10) the same day, and six on defending and planning (stages 3 and 4) on 2 January 2027, 78 in all; a line lesson may start from a position (`fen` with `line`). Add check, checkmate and stalemate, castling, piece values, two-rook mate, skewer, discovered attack, deflection, weak squares, trading when ahead, open files, pawn structure, Philidor, passed pawns, and four openings (Scotch, French, Sicilian basics, King's Indian setup).

### 10.2 `verify-content` script (must pass in CI)
- Every position is legal; every line is playable; steps match the learner's moves.
- For `best`: the engine's first choice is that move and the second choice is clearly worse.
- For `mate`: a forced mate exists. For `collect`: solvable within 8 moves.
- In opening lines, no learner move loses more than 6 points of win chance.
- Every lesson has all launch languages. Release builds need `reviewedBy`.

This matters: in the prototype this check caught three wrong teaching positions.

### 10.3 `build-openings`
Download `a.tsv` to `e.tsv`, replay each `pgn` with chess.js, write `openings.json` keyed by position. Lazy-load it.

### 10.4 `build-puzzles`
- Columns: PuzzleId, FEN, Moves, Rating, RatingDeviation, Popularity, NbPlays, Themes, GameUrl, OpeningTags, DailyDate.
- In this data the FEN is the position before the opponent's move. The first move in `Moves` is the opponent's; the learner answers from the second move on.
- Keep Popularity 90 or more, NbPlays 1,000 or more, RatingDeviation 90 or less, Rating 600 to 1,800.
- 330 to 660 per theme in 26 themes, spread over ratings 600 to 2600 (the 16 harder themes from 1100), split into one file per theme, each under 100 KB. Do not commit the full download.
- Accept a different final mate in 1 as correct.

### 10.5 Classic games (Phase 7)
Ten games from before 1930, moves from two independent sources that agree, replayed by chess.js, with explanations written by us.

## 11. Data

### 11.1 Local (Phases 1 to 4)
Settings, lesson stars, the class's envelope and the ones opened, slips `{fen, played, best, box, due}`, day log, skill counts, current game, and the last 20 finished games with the child's first attempts and, once reviewed, their analysis (per profile; deleted with the profile). See `prototype/site/store.js`. No name and no account are needed, and nothing leaves the device unless a logged-in adult saves the profile online (11.3).

### 11.2 Supabase (Phase 5)

| Table | Columns |
|---|---|
| academies | id, name, owner_id, plan, seats, created_at |
| members | user_id, academy_id, role (owner, coach) |
| students | id, academy_id, display_name, login_code_hash, plan (basic, pro), active |
| guardians | id, user_id, student_id, consent_status, consent_method, consent_text_version, ai_allowed, consent_at, withdrawn_at |
| ai_usage | student_id, day, answers (a count only, no text) |
| answer_reports | id, fen, facts, question, answer, reason, created_at (no student id) |
| progress | student_id, lesson_id, stars, updated_at |
| slips | id, student_id, fen, played, best, box, due |
| day_log | student_id, day, lessons, games, fixed, moves |
| homework | id, academy_id, student_id, lesson_id or theme, due |

- Row-level security on every table, with tests: a coach reads only their own academy; a student only their own rows.
- Students sign in with an academy code and a personal code. No child email or phone number.
- Sync rule: best star wins, latest `updated_at` wins for the rest, day log takes the larger value.
- The free plan pauses a project after a week without activity and has a 500 MB database. Move to a paid plan before the pilot.

### 11.3 Supabase for the login and the class (built ahead of Phase 5)

Tables `consents`, `profiles` (the whole saved state, owner only), `classes`, `members`, `student_stats` (the summary the coach reads), `homework`, `homework_progress`, `nudges`, with row-level security on each, in `supabase/migrations/0001_cloud.sql`. Tests: `supabase/tests/rls.sql` (one block that acts as each user and rolls itself back). Live boards use private Realtime channels `live:{profile_id}`: only the profile's owner sends, only the owner of its class receives. "Delete my account" is the Edge Function `delete-account`; every row is deleted with the user. Project: "chess" (`qmfcfxejneqoafiagqsm`, Sydney). The build reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`; without them every account screen is hidden. The 11.2 tables for academies stay for Phase 5 and 6.

## 12. Children and privacy

India's DPDP law treats everyone under 18 as a child and requires verifiable consent from a parent before their personal data is processed, with limits on tracking and a ban on targeted adverts. Rules were notified in November 2025 with about 18 months to comply (mid-May 2027). Educational institutions have limited exemptions; do not assume this app has one. The owner must get legal advice before Phase 5 goes live.

Build for it from the start:
- Phases 1 to 4 collect no personal data and need no account.
- The optional login (6.12) is for adults only (18+, self-declared). The only email is the adult's, for login. The coach sees the profile's nickname, which the adult can change. Live board data is sent only while the profile is in a class and the app is in front; nothing live is kept. A lawyer should read the privacy notice before the app goes to academies.
- No advert, analytics or tracking SDK. Crash reports only if they carry no personal data and the owner approves.
- Phase 5: a parent signs in and gives consent before the child's row becomes active. The parent adds the child; the child then uses a code. A parent can see, export and delete the data, and withdraw consent.
- AI answers need the Pro plan and a separate yes from the parent (`ai_allowed`). Without it the child gets the full app with template answers.
- The consent screen says in plain Hindi and English: what is stored, that typed or spoken questions go as text to a named AI provider, that the coach is a computer and can be wrong, and how to stop.
- A tick box is not enough for "verifiable" consent. The lawyer must approve the method.
- Question text is not kept after the answer, except in a report made by a coach.
- Adapting to the learner (8.8) stays on the device and is forgotten after the game. Ask the lawyer to confirm that this, progress reports and the weekly coach card are acceptable for children.
- A friend game by link (6.13) is the one case where data leaves a phone without an account: the moves, the clock, ready-made messages, the picture and a name from our own list. A lawyer should confirm it for under-18s with the rest of this section.
- Privacy page in Hindi and English. The coach says that it is a computer program at the first start, and whenever asked.
- Fill in Play Console's target audience, data safety and Families answers truthfully.

## 13. Quality

| Area | Requirement |
|---|---|
| Speed | First screen under 3 s on 4G; feedback under 1 s after a move; 60 fps drag on a 3 GB RAM phone |
| Size | First web load under 1 MB before the engine (bytes transferred, i.e. compressed); engine about 2 MB, loaded in the background; APK under 40 MB |
| AI | Answer in under 4 s or a template instead; the gate in 8.7 passed |
| Offline | Lessons, games, mistakes and downloaded puzzles work with no network |
| Access | Keyboard use, screen reader labels, captions, contrast 4.5:1 |
| Support | Last 2 versions of Chrome, Edge, Safari, Firefox; Android 8 and later |
| Safety | No secrets in the client; dependencies checked for licence in CI |

### Tests
- `core/`: written first, 90% coverage. Start by porting `prototype/test.mjs`.
- Whole journeys in Playwright: port `prototype/e2e.mjs`, with fake voice, plus a run with no voice at all.
- On a real phone, by a person, each phase: hear Hindi, speak ten questions, drag pieces, lose the network, press back.

### Known traps from the prototype
1. Basic lessons use boards without kings: create `Chess` with `skipValidation`.
2. Do not add a pause after each capture in basic lessons; quick taps get lost.
3. Cancel old speech and old searches when a new lesson starts (the prototype uses a `run` counter).
4. A won position may slip into stalemate: treat it as a missed chance.
5. Hindi nouns change before "को": प्यादा becomes प्यादे, घोड़ा becomes घोड़े.
6. Speech, AI answers and real microphones were never tested in the prototype, only fakes.

## 14. Phases

Each phase ends with a demo to the owner, passing tests, and a short note of what changed.

**Phase 0, setup.** Repository, tooling, CI, Licences file, empty app on web. Accept: `npm test` and `npm run build` pass; prototype runs with one command.

**Phase 1, board and engine.** Port `core/`, Board, engine worker, themes, 18 lessons, all screens from 6.1 to 6.5, 6.8 to 6.10, local store. Web voice with captions. Accept: the ported Playwright journey passes; the look matches `prototype/screens/`.

**Phase 2, the coach.** Facts, templates in Hindi and English, spoken doubts, glossary, speech normaliser, adapting to the learner (8.8). Accept: section 8.1 to 8.6 and 8.8 tests; no network call while coaching; the reviewing coach checks the answers to 50 mistakes and at least 45 are right and useful, with none wrong; the owner plays three games.

**Phase 3, free content.** Openings explorer, puzzles, content scripts, lessons up to 40. Accept: `verify-content` passes; a chess coach has reviewed the lessons.

**Phase 4, Android.** Capacitor, native voice, back button, icons, signed test build. Accept: the phone checklist passes on two real phones, one of them low-cost.

> **Stop here and sell.** The owner demonstrates it to 10 academies on his own phone. Quote ₹299 for Pro and ₹99 for Basic every time, and write down each reaction. Continue only if at least 3 pay an advance, which counts towards their first month. If most refuse the price, change the plan before building Phase 5. Say clearly that open questions are coming in the pilot.

**Phase 5, AI and consent.** (The adult login, online save and the coach's class with homework and live boards were built ahead of this phase, 6.12 and 11.3.) Supabase, parent sign-in and consent, student codes, sync, AI function with checks and limits, examples, the blind test of three models. Accept: the gate in 8.7; row-level security tests; consent, refusal, withdrawal and deletion work end to end; limits and the spending stop are tested; the key is not in the client; legal review done.

**Pilot.** 2 or 3 academies, 4 weeks, told in writing that it is a test version. Measure answers used per student and the real AI bill, and recalculate 4A. Then decide: launch with AI, or without it.

**Phase 6, academies.** Coach dashboard (students, last active, weak part, homework), weekly report, limits per academy. Accept: a coach finds a student's weakest part in under a minute.

**Phase 7, launch.** Play Store listing, privacy page, classic games, recorded lesson audio, support contact. A new personal Play account needs 12 testers opted in for 14 days in a row before it can publish; plan for it.

**Later.** iOS after the licence answer, more languages.

## 15. Running costs

| Item | Cost |
|---|---|
| Voice, engine, reasons, openings, puzzles | ₹0 |
| AI answers, from Phase 5 | Up to about ₹160 per Pro student a month at the full limit, about ₹48 in typical use (estimates, 4A) |
| Web hosting | Static files; the owner's existing hosting is enough |
| Play Store account | US$25 once |
| Supabase | US$0 to start; US$25 a month from the pilot, because free projects pause |
| Apple account (later) | About US$99 a year |
| Chess coach to review lessons, legal advice | To be quoted |

## 16. Success measures

| Measure | Target in the pilot |
|---|---|
| Finish the first lesson | 80% of students |
| Play on 3 or more days in week 2 | 40% |
| Saved mistakes solved on the second try | 60% |
| Academies that pay after the pilot | 3 of 10 |

Measure these by asking pilot academies, or from Phase 5 data with consent. Do not add tracking for them.

## 17. Sources

- Openings: https://github.com/lichess-org/chess-openings
- Puzzles: https://database.lichess.org/
- Piece licences: https://github.com/lichess-org/lila/blob/master/COPYING.md
- Stockfish.js: https://github.com/nmrugg/stockfish.js
- Stockfish and the GPL: https://stockfishchess.org/blog/2021/our-lawsuit-against-chessbase/
- Arasan: https://github.com/jdart1/arasan-chess
- Voice plugins: https://github.com/capacitor-community/text-to-speech and https://github.com/capacitor-community/speech-recognition
- Indic-TTS: https://github.com/AI4Bharat/Indic-TTS
- Gemini API terms: https://ai.google.dev/gemini-api/terms
- Claude API and minors: https://support.claude.com/en/articles/9307344-responsible-use-of-anthropic-s-models-guidelines-for-organizations-serving-minors
- Claude API prices: https://platform.claude.com/docs/en/about-claude/pricing
- OpenAI API prices: https://developers.openai.com/api/docs/pricing
- Sarvam prices and terms: https://docs.sarvam.ai/api/pricing and https://www.sarvam.ai/terms
- OpenAI API and minors: https://developers.openai.com/api/docs/guides/safety-checks/under-18-api-guidance
- Children's data in India: https://www.livelaw.in/articles/dpdp-child-data-rules-demand-edtech-platforms-555317
- Play testing rule: https://support.google.com/googleplay/android-developer/answer/14151465
- Supabase pricing: https://supabase.com/pricing
