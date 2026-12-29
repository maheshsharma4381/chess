# The coach picks the next lessons from the student's games (2026-12-29)

**Why.** The owner: the lesson page should follow the student, until they are strong, with the coach analysing how they play. Until now the list came only from the level chosen at the start.

**Approaches.** (a) Reorder the whole list after each game: the learner loses their place. (b) Three picks on top, each with its reason, and the full list below: chosen, the owner approved it. (c) Ask the AI to plan: costs money, and can state reasons nobody computed.

**Decided with the owner**
1. Three picks with a reason. Today's class is made from the first one.
2. A lesson is "हो गया" (done) or "पक्का" (firm). A mistake that comes back brings its lesson back.
3. The three parts of the game in per cent, and how accuracy has changed.
4. The full list stays open below.
5. No promise of "expert" (PRD 1): 40 lessons cannot do it. Harder lessons are separate work and need a chess coach.

**How**
- `src/core/picks.ts`, pure. Order: a mistake that repeats, the weakest part, the next lesson on the path, lessons done but not firm.
- A mistake counts from the last 5 analysed coach games, when it was the main weakness of at least 2 of them or of the newest. Games from before the lesson was last finished do not count, so doing a lesson clears its reason.
- A learner still in the basics stays on the path. Only a basics lesson already done can come back.
- Firm: 4 of 6 class practice puzzles right first time, or three stars where the lesson has no puzzles; and the mistake not seen since.
- Accuracy change: mean of the last 5 analysed games against the 5 before, with at least 3 on each side.
- Games are analysed by themselves on Home and the lesson page (`useAutoAnalysis`), at most the 5 newest coach games, one position at a time. It stops when the learner leaves the page. Until now only opening the review did this. As in the review, the mistakes found go to the notebook.

**My calls:** which weakness leads to which lesson (`WEAK_LESSON`). The reviewing chess coach should check that table and the 4 of 6.
