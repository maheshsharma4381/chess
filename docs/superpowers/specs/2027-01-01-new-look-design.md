# New look and simple tabs (1 January 2027)

The owner asked for a look as professional as the large chess sites, moves and captured pieces on the game screen, no wasted space, and Today and Learn that a student understands alone. They approved a clickable prototype of every page and asked for the real app to be the same. It keeps our own name, pieces, drawings and words.

## Decisions
- **Look:** dark green room, marigold for the one thing to do next, white paper for the coach's words. A light choice in Settings. One file, `src/ui/look.css`, after `styles.css`.
- **Game screen:** moves, both players with captured pieces, back and forward, three ready questions. Phone: the board is full width and the coach's bubble takes the space that is left. Computer: menu left, board, one panel right.
- **Today:** one card, one button. Steps folded. Anything else waiting is a quiet row. The week and the path are gone from here.
- **Learn:** one stage at a time, the next lesson on top, a plain meaning of a few words for each of the 72 lessons, the test at the end. Openings from stage 4.
- **Profile:** the thinking habit and whether play is getting better moved here.
- **The coach's name:** महेश सर / Coach Mahesh. Always said to be a computer program.

## The prototype
`src/proto/` and `src/ui/friend/` are in the build only with `VITE_PROTO=1`: sample data, a pretend server, and the live friend game played by the computer. The real app has the friend game on one phone until the server part has the owner's yes (spec 2027-01-01 friend live).

## Open
- The 72 short meanings and the lessons need a human chess coach's check.
- Not tried on a real phone.
