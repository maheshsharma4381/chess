# The path by skill, and one clear Home (2027-01-01)

**Why.** The owner cannot follow the flow, and wants coaching that fits the student's skill.

**Found.** Lessons were ordered by part of the game: basics, all openings, all middlegames, all endgames. "I play well" began with endgames, "I know the moves" with nine openings and no lesson on checkmate. Learn was one list of 40. Home opened with a week row and a long three-line text; the main button said only "Next: Learn".

**Now**
1. **Six stages (पड़ाव)** in `src/core/levels.ts`, easy to hard. From the third on, each mixes openings, tactics and endgames: 1 how the pieces move, 2 check, mate and the rules, 3 first tactics, 4 solid play, 5 attack and plans, 6 deeper preparation. They are not called "level": that word is the XP level on Profile.
2. **Where a learner starts:** new 1, knows the moves 2, plays often 3, plays well 4. Placement test: 0–1 right 1, 2–3 right 2, 4–5 right 3, all six 4. Stages 1 and 2 are left out for those who know them; a passed-over stage 3 comes at the end.
3. **The learner's own games still come first:** a repeated mistake puts its lesson ahead of the path, at any stage. In stages 1 and 2 only lessons of those two stages may do so.
4. **Learn:** the coach's three picks, the six stages with only the present one open, then playing strength, Openings and Games. Nothing is locked.
5. **Home:** one sentence from the coach, today's class with one main button and its steps right below it, then "Your path" (six dots, now, goal, how) and the week. The first button says "Start the class"; the steps have plainer names.

**Added the same day** (`2027-01-01-good-coach-design.md`): a test for each stage, and a seventh stage.

**To be checked by the reviewing chess coach:** the order of the lessons in `levels.ts`.

**Saved progress.** Stars and answers stay as they are; only the order changes. Someone who answered "I know the moves" now gets stage 2 before the openings.
