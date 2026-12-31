# The ladder: beating the coach means being an expert (2026-12-30, approved by the owner; steps 1 and 3 built)

**Why.** The owner: "beating the coach must mean the student has become that expert". So the last coach is a standard, not a prize. It never eases off, and a lucky run must not pass it.

**"Expert" here** is playing strength of about 2000, the level the US Chess Federation calls Expert. It takes most people years, and many never reach it. The app says what was done ("you beat the last coach"), never that a learner will become an expert (PRD 1).

**What a first measurement showed** (30 December 2026, 9 to 20 games a pair, short thinking times, so rough)

| Pair | Score |
|---|---|
| Today's Medium (labelled 900) against the engine set to 1320 | 7.5 / 12 |
| Today's Hard (labelled 1200) against the engine set to 1320 | 9.5 / 10 |
| Today's Hard (labelled 1200) against the engine set to 1800 | 7.5 / 9 |
| Engine set to 2000 against engine set to 1700 | 11.5 / 20 (about 17 expected) |

1. Our labels look too low, Hard's by a lot.
2. The engine's own numbers cannot be taken as they are at these thinking times: the last row should be far more one-sided. Nor are they human ratings.

So no number is shown until people with known ratings have played the coaches.

**Approaches for the coaches' strength**
- (a) The engine's Elo setting alone: simple, but starts at 1320, too strong for beginners, and see point 2.
- (b) Our own allowed-loss method alone: reaches beginners, but the weak moves are random and not like a person's.
- (c) Ours for the lower coaches, the engine's setting for the upper ones, all placed on one scale by measuring: chosen, then changed by step 1. Ours alone reached the whole range, and the engine's setting was off the scale we needed it for (below).

**The ladder.** Eight coaches, aimed at 600, 800, 1000, 1200, 1400, 1600, 1800 and 2000. Each has an invented name, a face and a style. "पूरी ताकत" stays outside the ladder as "the machine": even grandmasters lose to it, so losing to it means nothing.

**Passing**
- Coaches 1 to 7: 3 wins in the last 5 games. No help, no take back, no easing.
- Each loss leads to the lesson for the mistake that lost it, using the coach's existing picks.
- Coach 8, the final test: a match of 10 games with a clock, at least 6 points, colours alternating, spread over days. An abandoned game is a loss. One match a month.
- To enter the final: coach 7 beaten, every lesson firm, and an endgame test passed.

Chance of passing against a 2000 coach, by the learner's true strength (calculated, draws ignored):

| Strength | 3 of 5, one try | 6 of 10, one try |
|---|---|---|
| 1700 | 2.7% | 0.1% |
| 1800 | 9.4% | 1.6% |
| 1900 | 25% | 11% |
| 2000 | 50% | 38% |
| 2100 | 75% | 73% |

"3 of the last 5" can also be tried without end, so luck would pass it in time. That is fine on the way up, not for the final.

**Not repeatable.** The coach varies its openings and moves, so a memorised win does not work twice.

**Limits, said plainly.** The app cannot see whether someone else, or another chess program, helped. The final is therefore a personal milestone, not a certificate; a real tournament rating is the proof.

**The gap in teaching.** The 40 lessons and puzzles up to 1800 do not take anyone to 2000. The upper coaches need more: calculation, planning, deeper endgames, openings. Each needs content checked by a strong player. Until it exists, the ladder opens to coach 5 and the rest show as "coming".

**Order of work**
1. Build the coaches and measure them against each other with enough games.
2. People with known ratings play them; set the scale and correct `COACH_RATING`. Decide what happens to learners' present ratings.
3. The ladder screen and coaches 1 to 5.
4. Upper lessons, then coaches 6 to 8 and the final.

## Step 1: the coaches' strength (built 30 December 2026)

`src/core/ladder.ts`: a coach is how many moves ahead it looks (`depth`) and how often it strays from the best move (`stray`). Depth, not seconds, so that the same coach is as strong on a slow phone as on a fast one.

Measured with `scripts/measure-coaches.ts` (450 games, each opening made random by four plies) and `scripts/coach-puzzles.ts` (the same 300 Lichess puzzles for each):

| Coach | Depth, stray | Score of the next coach against it | Puzzle rating |
|---|---|---|---|
| 1 | 1, 60 | 60% | 345 |
| 2 | 1, 20 | 66% | 840 |
| 3 | 1, 7 | 73% | 1361 |
| 4 | 2, 2.5 | 66% | 1585 |
| 5 | 2, 1.2 | 69% | 1634 |
| 6 | 3, 0.8 | 72% | 1771 |
| 7 | 4, 0.7 | 78% | 1860 |
| 8 | 6, 0.7 | | 2022 |

- The order holds: each coach beats the one before it. With about 34 games a pair, a score can be off by about 8 points either way, so coach 2 over coach 1 is the least sure in games; puzzles separate those two clearly.
- **The puzzle rating is not a playing rating.** It is the only number here that comes from people, but it measures tactics alone, and the puzzles end at 1800, so 1860 and 2022 are stretched beyond them. Coaches 3 to 5 may see tactics better than they play.
- The engine's own rated settings are no scale: in 464 games its 1320 and 2000 came out 410 points apart, not 680.
- So coach 8 is **aimed at** 2000, not proven to be 2000. Step 2 (people with known ratings) decides, and may move every number.

## Step 3: the ladder screen and coaches 1 to 5 (built 30 December 2026)

Sketch approved by the owner: `docs/superpowers/mockups/coach-ladder.html`. Built before step 2, so no rating is shown and a ladder game does not change the learner's rating.

- **Clean memory.** The app searches deeply to judge the learner's move, and the engine remembers it. In 25 positions that memory changed coach 3's favourite move in 13. So the engine's memory is cleared before every ladder move (`fresh` in `Engine`); then nothing changed in 25 of 25. Measured again that way (181 games, about 25 a pair): the next coach scores 65, 57, 68 and 76%, so the order holds.
- **State.** `AppState.ladder`: days won, the last five results, the unfinished game, the last loss's costly move. Rules in `src/core/ladder.ts`.
- **Leaving is no take-back:** a ladder game is saved as soon as the learner has moved, before the coach answers.
- **The coach on the board stays quiet:** no praise, opening names or phase remarks, as they would be help.
- **Limit:** a game left within about a second of a slip is saved with the move, but that slip is not remembered as the costly one. The game review still finds it.

## Step 2: the coach test page (built 30 December 2026, waiting for testers)

`#trial`, by its link only, also on a phone that never had the app. The tester types a rating and whose it is (FIDE, Chess.com rapid, Lichess rapid: the three scales differ, so they must not be mixed). The page suggests the coach aimed nearest that rating, then one up after a win and one down after a loss, because close games say the most. Any coach can be picked. Six games are asked; colours take turns; giving up is a loss.

The tester sends the results as a message ending in a code, such as `T1 1650 fide 6w+23 7b-41`: coach 6 with white, won in 23 moves; coach 7 with black, lost in 41. Nothing is sent by the app, and no name is asked. Limits: the rating is taken on trust, and help from another program cannot be seen.
