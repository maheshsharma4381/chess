# A live game with a friend, by link (2027-01-01; the owner said yes to building it, with the friend as a guest)

**Why.** The owner: a learner wants to play friends, and goes to Chess.com if they cannot do it here. The game also brings the friend to our coach, who goes through it with both of them. That is what sets it apart.

**Goal.** Send a link on WhatsApp, both play on their own phones, and afterwards the coach shows each player their own mistakes.

**Not in it.** Strangers, a list of who is online, search, free chat, leaderboards, rating changes, tournaments, messages to a closed app. Games between students of one class can come later.

**Must never happen.** A child meeting someone they did not invite; a name, photo or free text passing between the phones; a friend's board shown to a class coach.

## Who needs an account
| | Inviter | Friend | |
|---|---|---|---|
| (a) | logs in | logs in | Fits today's rule exactly, but the friend meets a sign-up form before the first move, and many would leave |
| **(b) recommended** | logs in | plays as a guest | The friend is playing after one tap. The guest has no account, and nothing is kept that says who they are |
| (c) | no account | no account | Easiest, but anyone can fill the server with games, and nobody is responsible for one |

(b) changes a rule in `AGENTS.md`: today data leaves a phone only for a profile whose logged-in adult saved it online. The new exception would be: *the moves of a game joined by an invite link, under a name from our own list*. Only the owner can make that change. A lawyer should confirm it for under-18s together with the rest of PRD 12.

## What happens
1. **Play → "दोस्त के साथ":** "इसी फ़ोन पर" (as today) or "दोस्त के फ़ोन पर". The second needs a login.
2. **Choose and invite:** time (no clock, 10 or 15 minutes) and colour (white, either, black), then "WhatsApp पर भेजिए", or copy the link. The link lasts 24 hours and opens one game for one friend.
3. **The friend opens it:** who invites them (a name from our list), one button "खेलना शुरू करें", and "मुझे खेलना नहीं आता", which opens the first lesson. No welcome questions first. Hindi and English are both on the screen.
4. **The inviter lets them in:** "चतुर ऊँट आ गए" with "शुरू करें" or "ये मेरा दोस्त नहीं", which closes the game and the link. So a link passed on to others lets nobody play unseen.
5. **The game:** the colour chosen, then in turns in the next games. A draw can be offered; the friend accepts or plays on. The coach is silent: no hints, no take back. Each player sees their own side at the bottom, whose turn it is, and whether the friend is there.
6. **Ready-made messages only:** नमस्ते, अच्छी चाल, सोचने दीजिए, आपकी चाल, बढ़िया खेल. The other phone shows them in its own language. One button hides them.
7. **Leaving:** without a clock, a lost connection, a closed app or a phone call ends nothing; the game waits and goes on from the last move. Each player may have one such game unfinished at a time. Resigning asks once. A game with no move for 3 days closes without a result. With a clock, a lost connection stops the clock and the player has 3 minutes in all per game to come back; after that the other player wins.
8. **Afterwards:** result, "गेम रिव्यू" (main), "फिर से खेलें" (both must tap). The review runs on each player's own phone, as for a coach game: "you" is that player, the coach asks what they were thinking, and their mistakes go into their own notebook. The rating does not change.
9. **The guest then** gets "इसी कोच से सीखना शुरू करें", which leads to the usual first question. The game and its mistakes are already in their profile on that phone.

## How it works
- **The server keeps the game, not the phones.** One new table, `friend_games`: id, the inviter's account, a hash of each player's secret key, two names as numbers from our list, colours, the moves, the state, times. Nothing else about the guest.
- **Nobody reads or writes the table directly.** Phones call server functions: make, look, join, let in, move, message, resign, rematch. Each checks the secret key. The guest needs no account and no anonymous sign-in, so existing rules for logged-in users are untouched.
- **The link** carries a random key of 20 characters after `#play=`. What follows `#` is not sent to the website's server. It works once: joining swaps it for the guest's own key, kept on their phone.
- **A move** carries its number. The server takes it only when it is that player's turn and the number is the next one, so a repeat or a late copy changes nothing. Both phones check every move with chess.js; an impossible one stops the game with a plain message. The server does not know chess. That is enough for an unrated game between friends, and not enough for anything competitive.
- **Live:** after each change the server sends "something changed" on the game's private channel, and the phone fetches the game. If the live channel fails, the phone asks every 3 seconds while the game is open. A move that could not be sent is kept and sent again, with "भेज रहा हूँ" on the screen.
- **Clock:** the server counts the time, from one accepted move to the next, never the phone. It is built after the game without a clock works.
- **Limits:** 3 open invites per account, 20 games a day, 1 message in 3 seconds. Games are deleted from the server after 7 days; each phone keeps its own copy. Deleting the account deletes its games.
- **The class coach** sees only "दोस्त से गेम", as today.
- **Code:** the calls sit behind `Cloud` (`src/cloud/`), with the pretend server for tests. `Session` gets the online friend as a third kind of opponent beside the coach and the friend on one phone. Without a server in the build, the choice is not shown.

## Look and flow
The owner asked for the professional look and flow of Chess.com's friend game (seen 1 January 2027: a large board, a bar with name and clock above and below, one panel beside it). We take that arrangement, which is common to chess sites, and not their logo, name, pieces, drawings, wording or dark-grey-and-green look. Ours: a deep teal game room, marigold for the one main button on each screen, our own pieces, Mukta.
- **Computer:** menu on the left, board in the middle as large as the window allows, one panel on the right that changes from choosing to inviting, letting in, the move list and the result.
- **Phone:** choosing and inviting fill the screen without a board. In the game, top to bottom with no empty gap: a strip of all moves that scrolls to the newest; the friend's name, captured pieces, lead in points and clock; the board edge to edge; the same for the learner; whose turn it is and the last move in words; a bar with options (draw, resign), message, back and forward. The app's menu is hidden. The board never moves when something opens.
- **Looking back:** back, forward or a tap on a move shows that position. No move can be made there; one button returns to the game.
- Moves by tap or drag, a short slide, the last move marked, dots for possible moves, captured pieces beside the name.
- The sample seen by the owner is clickable, in both languages. If the owner likes it, the same look can go to the whole app as separate work.

## Cost and size
Supabase's free plan allows 200 live connections at a time (read 1 January 2027), so at most about 100 such games at once, fewer while classes are being watched. Past that the 3-second check carries the game. It includes 2 million live messages a month. What happens on the free plan beyond those is not stated on the pages we read. A free project is also paused after a week without use. The paid plan starts at US$25 a month.

## Steps
1. Database: the table and functions, with tests of who may do what. **Applying it to the real project needs the owner's yes.**
2. Invite, join and let in.
3. The game without a clock, the connection, the messages and the draw offer; then the clock.
4. Result, review on both phones, playing again, and the guest's way into the lessons.
5. Privacy text and terms in both languages, `AGENTS.md`, PRD 1 and 6.

Tests: two phones in one browser test, covering a whole game, a dropped connection, a double tap, a second person on the same link, a wrong key and a refused guest. Then a try on two real phones, which only the owner can do.

## For the owner
1. May the friend play as a guest, without an account? **Yes** (1 January 2027).
2. Calls made here, to change if wrong: no free chat, no rating, names only from our list, 24 hours for a link, 3 days for an idle game.
