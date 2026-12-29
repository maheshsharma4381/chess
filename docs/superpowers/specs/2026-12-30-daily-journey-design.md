# The daily journey: today, the envelope, tomorrow's clue (2026-12-30)

**Why.** The owner: a student should be surprised and eager every day, know what today and tomorrow bring, get ready for competitions, and one day beat the coach. The owner tried the clickable sketch (`docs/superpowers/mockups/`) and approved building its first part, and adding clock games and practice tournaments to the PRD.

**Approaches.** (a) Random rewards and streak warnings: they bring people back by luck and worry, wrong for children. (b) An envelope earned by the class, always with something to play, and a riddle about tomorrow: chosen. (c) Video or story chapters: not in version 1, and costly.

**This part**
1. Home: the week, the sealed envelope on today's card, tomorrow's clue.
2. The envelope opens when the class is finished. One not opened waits; a later class does not replace it.
3. Profile: what was learnt, day by day.

**How**
- `src/core/gift.ts`, pure. In turn: a famous game's finish, the coach's challenge (rated 50 to 250 above the learner, unseen), a short game. A piece's lesson brings star hunt with that piece, a pawn lesson the pawn race, the check lesson "save the king". A famous game never comes twice; when they run out, the challenge takes their turn.
- State: `gift` (what it holds, the day, opened, played) and `gifts` (those opened). Both are part of the saved profile.
- A session started from the envelope carries `gift`; only its result marks it played. It never moves the class on.
- `tomorrow()` in `src/core/klass.ts` asks the class builder about the next day on a copy, so the clue is the lesson that will come if nothing changes. A new game can change it, and the card says so.
- Lessons finished before the app kept the time do not show in "मैंने क्या सीखा".

**Rules kept.** No lottery, nothing sold, no lost streak message, motion off under "reduce motion", no new dependency.

**Checked.** The eight games are legal and end in mate; Stockfish finds the shown mate as the fastest at every step, and in the Lasker game castling mates too, which the board accepts. The years and places other than Fischer's game were not looked up, so the reviewing chess coach should check the stories and the clues.

**Later, each with its own note:** the ladder of coaches, then competition preparation (PRD 6.2a).
