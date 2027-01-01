# What a good coach also does: asks, tests, goes deeper (2027-01-01)

**Why.** The owner asked for what our own comparison with a good coach marked as missing: asking why a move was chosen, a test before the next stage, and deeper lessons.

**1. "What were you thinking?" (review).** At the learner's own key mistakes, before the reason is told, the coach asks what the move was for. Five answers: attack, save a piece, a better square, did not see the reply, played fast; or "not now". A move the coach took back is part of the walk, so it can be asked about.
- The coach's answer is computed from the position (`core/think.ts`): did the move attack anything new, was a piece in danger, is it still, did the piece get more room. Then the reason; the better move comes with its button, so there are never more than two sentences at once.
- Answers are kept with the game (`GameRecord.thoughts`). From four answers on, one that makes up at least half of the last twelve is the learner's habit: shown on Learn with one piece of advice, and when it is "fast" or "did not see the reply", said at the start of a new game.

**2. Stage test (`core/exam.ts`).** When every lesson of a stage is done, Home and Learn offer its test: six positions, one move each, no help. Themes come from the stage's lessons, difficulty rises with the stage, line lessons give up to two positions. Four of six passes. Otherwise the coach names the lessons to go over, and another try brings other positions. Wrong answers go to "My mistakes". Nothing is locked; only the highest finished stage is asked for. The pass mark and ratings are our first guess.

**3. Stage 7, eight deeper lessons.** Catalan, Nimzo-Indian, the bishop sacrifice on h7, Lasker's two bishops (1889), Torre's windmill (1925), triangulation, Philidor's defence, queen against a pawn about to queen. Each is played move by move with the reason for each move; a line may now start from a position. Checked with Stockfish. They do not count for bosses and badges, so nobody loses what was open.

**Not built.** This does not make an expert: there are 48 lessons, and a strong player needs many more. The coach cannot understand free speech about a plan, only the five answers.

**To be checked by the reviewing chess coach:** the eight lessons, the five answers and the coach's replies, the pass mark.
