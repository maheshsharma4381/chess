# The first question, and three games to find the level (2027-01-01)

**Why.** The owner: after the login ask whether the learner is a beginner. Yes: full coaching from the start. No: the coach plays a few games, understands the level, and makes the plan from them. Also: the sign-up tick should accept the terms as well, and the terms must be easy to read.

**Now**
1. **"Are you completely new to chess?"** after Start or a login. Yes opens the first class at once.
2. **No:** the coach says how it goes, then three games. The first is against Medium; a win makes the next coach one step stronger, a loss one easier. No help in them: the coach says so at the start, and after each game tells one thing, the costliest move with its computed reason and the better move. The two-minute test and "I know my level" stay as smaller choices.
3. **Home during the games** shows the three games and one main button. Any finished game against the coach counts, not a class game or one of the ladder. After one game the plan can be made early. Before any real play the answer can be changed.
4. **The plan:** the stage where the path starts, the goal, and the first three lessons with reasons. The start comes from the results (`startFrom` in `src/core/check.ts`); the lessons also from the mistakes in the games, found on the device.
5. **Sign-up:** one tick, "I am 18+ and I accept the Terms and Conditions". The words open the terms in a sheet. Opening or closing it never ticks the box.

**Not proven.** The limits in `startFrom` are our own first guess until rated players have tried them. So the learner sees a stage, never a rating. Three games can misjudge someone; the coach's picks go on changing with later games.
