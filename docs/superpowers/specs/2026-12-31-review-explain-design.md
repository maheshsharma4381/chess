# Game review: the coach explains every move

**Asked for by the owner (31 Dec 2026):** the review does not explain well; the coach should say for every move why it is right or why it is wrong. Plan approved the same day.

**Measured first**, on 20 games played by the engine at beginner strength: no reason for 35 of 99 mistakes and blunders, and nothing but "good move" for 664 of 891 good moves. The reason showed only after pressing "Why?".

## What changes
1. The coach's words for the move shown are always on the screen. A button reads them aloud.
2. A move that lost something gets two sentences: what went wrong, then the better move and what it would have done.
3. New reasons, all computed (`src/core/why.ts`): a piece that could have been won, a piece lost a few moves later, a piece that could have been won in a few moves. The last two are read from the engine's own line, counted where the captures have ended.
4. "See what happens" plays the engine's line on the review board, at most 7 half-moves: the mistake and its answer, or the better move when the point is what was missed.
5. A good move says what it did: castled, brought a piece out, took the centre, pinned, attacked, defended, gave a piece more room, and so on. The last resort is that nothing can be won from the player next move, when that is so.

## Rules kept
- Never a reason that was not computed. With no reason for a mistake the coach says so, gives the better move and offers the line.
- Two sentences at most. One wording per reason, so the words do not change while the screen redraws.
- In a ladder or friend game, and for the opponent's moves, the words are neutral: no "I" and no "you".
- The coach during a game, the mistake notebook and "where to improve" are unchanged.
- No new engine work: it uses the lines the review already keeps.
