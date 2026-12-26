# Matte pieces and the green board

Owner's choice on 26 December 2026, after mockups: the "Mulayam matte" piece set on a green and cream board, as the new default.

## What changes
- A new piece set, `matte`, first in Settings and the default:
  - King, queen and bishop: MPChess shapes (Maxime Chupin, GPLv3+), resized to one height ladder (pawn < rook < knight < bishop < queen < king).
  - Pawn and rook: drawn new for this app.
  - Knight: the Cburnett horse head (Colin M.L. Burnett, GPLv2+) on the shared base.
  - Every piece: one outline width on both colours, a soft top-to-bottom fill, a light shade on the right half, and a contact shadow.
- The green board (`wood: 'green'`) becomes the default, with the colours from the mockup: light `#eeeed6`, dark `#6e9452`.
- A profile that still has the old untouched defaults (Chessnut on walnut) moves to matte on green once. Anyone who picks something else keeps it.
- The board snaps to a whole number of pixels per square, so thin lines look the same on every square.

## Sources and licences
- `scripts/pieces/build-matte.mjs` builds the 12 SVGs in `art/pieces/matte/` and the `matte` block in `src/ui/pieces.css` from the inputs in `scripts/pieces/src/`.
- MPChess is GPLv3+ and Cburnett GPLv2+. Both fit D1 (the app is GPLv3). Recorded in `LICENCES.md`, `src/content/licences.json`, `public/licences.txt` and PRD section 4.

## Tests
- Unit: a fresh profile gets matte on green; an old profile with Chessnut on walnut moves once; any other choice is kept.
- Unit: every set in Settings has a CSS block with all 12 pieces.
- Existing e2e journey still picks other boards and sets.

## Not in this change
- The coach's face and words on the board screen (PRD 6.3 change). That is the next piece of work.
