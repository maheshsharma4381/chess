# Coach card: design

Date: 2026-12-27. Owner approved the mockup (`.superpowers/brainstorm/4197-1798310775/content/coach-card.html`) and decided:
- the coach types the student's name
- the web app goes on GitHub Pages
- the coach page comes in both languages

## Why

Academies are the likely buyers (PRD 4A). An academy coach wants to "see weak areas in a minute" (PRD section 2), but the real dashboard needs a server, sign-in and parent consent (Phases 5 and 6, after a lawyer). The coach card gives a working version of that minute for the demos in weeks 3 and 4, with no server and no personal data collected by us.

Success: in a demo, a coach opens 3 to 5 cards from WhatsApp and says who is behind and in what, in under a minute.

## Goals

- **A student sends a weekly card from the app.**
  - The card is built only from numbers the app already computes.
  - It is shown in full before sending.
  - It goes out as a WhatsApp message (or is copied).
- **The message reads well on its own.** A short summary plus one link.
- **The coach taps the link and the student joins "मेरी कक्षा" (My class).**
  - The class is saved in the coach's browser, on their phone or laptop.
  - The first card from a student asks the coach for a name. Later cards from the same student update that row.
- **The class page.**
  - Students who need attention come first.
  - It shows the weakest part of the whole class and one lesson to teach next.
  - Tapping a student shows their detail.
- **Hindi and English** on the coach page, with its own switch.
- **The web app is hosted on GitHub Pages**, deployed by CI from `main`.

## Non-goals

- Homework from the coach to the student (Phase 6).
- Any sync, account, server, or automatic sending.
- Changing the parent report. It stays as it is.

## Anti-goals (a failure even if it works)

- The card carries a name, age, phone, voice, or anything typed by the child.
- A number on the card or the class page that was not computed, or a "suggestion" that is not traceable to the card's numbers.
- Card data reaches any server. It stays after `#` in the link, and the app removes it from the address bar after reading it.
- The coach page breaks the student flow: Welcome, the 360×640 layout, and the existing e2e tests.

## Constraints (AGENTS.md and PRD)

- **No paid service, analytics or new dependency.** GitHub Pages and `actions/deploy-pages` are free and run in CI, not in the app.
- **Text:** all interface text goes in `src/content/i18n/`. Hindi uses आप, at most two sentences at a time.
- **Data:** Phases 1 to 4 keep data on the device. The card leaves only by the user's own action, like the parent report (PRD 6.8 already sends that on WhatsApp).
- **Lawyer:** add "weekly coach card" next to "progress reports" in the list for the lawyer (PRD 12).
- **Privacy page:** add one short paragraph. It says what the card holds, that it holds no name, and that the web version is served by GitHub Pages, which may log visits like any website, while the card data after `#` is not sent.
- **Way of working:** test first; finish with `npm test`, `npm run e2e` and `npm run build`.

## Approaches considered

1. **Link with the data after `#` (chosen).**
   - The message carries a link to the hosted web app, and the card is encoded in the fragment.
   - One tap for the coach, on a phone or a laptop, and the class view is built from it.
   - Costs: hosting is needed (the owner said yes to GitHub Pages). The link is long-ish, about 120 characters.
2. **A code to paste.**
   - The coach copies the message and pastes it into an "add" box. No hosting is needed.
   - Rejected: clumsy on a phone, and the coach would still need the app.
3. **Image card only.**
   - Looks nice in a chat, but there is no class view and nothing is aggregated.
   - Rejected: it does not deliver "see weak areas in a minute".

Honest limit: without a server, anyone can edit the numbers in a link. That is fine for demos. Phase 5 replaces this with real sync.

## What the card holds (version 1)

Built by a pure function `buildCard(s: AppState, d = today())` in a new `src/core/card.ts`:

| Field | Source |
|---|---|
| `v` | 1 |
| `id` | Random 8-character id for this profile, made once and stored in `AppState.cardId`. It is how the coach's page knows two cards are the same student. |
| `d` | Day number the card was made (`today()`) |
| `act`, `les`, `gam`, `fix` | `week(s, d)`: active days, lessons, games, mistakes fixed in the last 7 days |
| `pz` | `s.puzzles.rating` |
| `gr`, `gn` | `s.rating.value`, `s.rating.games` (`gr` is left out when `gn` is 0) |
| `parts` | `strength(s, p)` for opening, middlegame and endgame. Each is a number or null. These are all-time figures, labelled "अब तक" / "so far". |
| `weak`, `weakN` | The most frequent `weakness` among this week's finished, reviewed, non-friend games (`buildReview`), and how many games had it. Absent if there are none. |
| `done` | The lessons finished, as a 40-bit mask in the order of `lessons.json` (base64). |

**Encoding:** compact JSON, then base64url: `#card=1.<base64url>`. `decodeCard(str)` returns `Card | null`. It rejects:
- a wrong version
- bad base64 or bad JSON
- numbers out of range: days 0 to 7; counts 0 to 999; ratings 100 to 3500; parts 0 to 100 or null
- a `weak` that is not a known `FactId`
- a `done` mask of the wrong length

**Link base:** a constant `PUBLIC_URL = 'https://maheshsharma4381.github.io/chess/'`, because the APK runs from `capacitor://localhost`, not from the public address.

**Message text** (i18n, filled from the card):
- `ui.card.msg` hi: `♞ मेरा इस हफ़्ते का Chess Coach कार्ड\n{act} दिन · {les} सबक · {gam} गेम · {fix} गलतियाँ सुधारीं\n{weakLine}पहेली रेटिंग {pz}\n\nकोच की कक्षा में जोड़ने के लिए खोलिए:\n{link}`
- The en version follows the same pattern.
- `weakLine` is the weakest part, or empty.

**Weakest part, everywhere** (card preview, message, chips, class summary, suggestions): named only when at least two parts have a number. This is the same rule the parents' report uses. With fewer, no part is named.

## Student side

- **Where:** Profile gets a new fold "कोच को भेजें" / "Send to your coach", right after the parents' report.
- **What it shows:**
  - The card preview, as in mockup screen 1, without a name: the avatar and "इस हफ़्ते का कार्ड" with the date range.
  - The line "कार्ड में नाम, फ़ोन नंबर, उम्र या आवाज़ नहीं जाती।"
  - Two buttons: "WhatsApp पर भेजें", which opens `https://wa.me/?text=` with the message (as the parent report already does), and "कॉपी करें".
- **The weakness line** uses the existing `ui.weak.*` / facts names. If no reviewed game exists this week, the row is left out, not filled with a guess.

## Coach side

**Routes.** Two new routes, `class` and `student`. Both are allowed **before** the `s.ready` check in `App.tsx`, so a coach who has never used the app does not land in Welcome.

**Opening a link.**
- `#card=…` is read on load and on `hashchange`. After reading, the app calls `location.replace('#class')`, so the data leaves the address bar and history.
- **Unknown `id`:** a small sheet asks "इस बच्चे का नाम लिखिए" / "Student's name". It allows 1 to 20 characters. Then the student is saved.
- **Known `id`:** the card is added and the toast "✓ {name} का नया कार्ड जुड़ गया" shows. A card with the same `d` as the newest card replaces it; an older card is ignored.
- **Bad link:** the toast "यह कार्ड पढ़ा नहीं जा सका" shows and nothing is saved.

**Storage.**
- A new `ClassStore` in `src/data/classStore.ts`, using the same IndexedDB database with a new key, `class`, and the same localStorage fallback pattern as `store.ts`.
- Shape: `{ lang: Lang; students: { id; name; added: number; cards: Card[] }[] }`.
- It keeps the newest 12 cards per student and at most 60 students.

**Class page (`#class`, mockup screen 3).**
- **Header:** "मेरी कक्षा", the student count, and a हिंदी / English switch, saved in `ClassStore.lang`. It defaults to the app's language.
- **Summary box:**
  - The weakest part: the part that is lowest on the most students' newest cards, with the count.
  - The lesson to teach next: the first lesson in that part's stage, in `lessons.json` order, that the most of those students have not done according to `done`.
  - Hidden when fewer than 2 students have parts.
- **"ध्यान दीजिए" / "Needs attention":** students whose newest card meets any of these:
  - it is more than 7 days old ("{n} दिन से कार्ड नहीं")
  - the puzzle rating dropped by 50 or more, or the game rating by 30 or more, against the previous card ("रेटिंग गिरी"). Smaller moves are normal noise (puzzle K is 32).
  - `act` is 1 or less ("इस हफ़्ते कम खेला")

  The first matching reason is shown.
- **"ठीक चल रहे हैं" / "On track":** the rest, newest card first.
- **Each row:** name, how long ago the card came ("आज", "कल", "{n} दिन पहले"), a chip with the weakest part, and the puzzle rating with an arrow against the previous card.
- **Empty class:** one line explains that cards arrive as WhatsApp links from students.

**Student page (`#student`, mockup screen 4).**
- The puzzle rating across the stored cards, as a small line, shown only with 2 or more cards.
- The three parts as bars, from the newest card.
- The weakness and its count, when the card has one.
- "सुझाव" / "Suggestion": up to two lessons not yet done in the weakest part's stage, plus the lesson matching the weakness, when one exists. That mapping comes from a small table in `card.ts` from FactId to lesson id; a weakness without an entry gets none.
- Rename and remove (remove asks for confirmation).
- The coach page uses the app's look (walnut, gold), not chess.com's or WhatsApp's.

**A way in without a link.** Settings gets a row "कोच के लिए: मेरी कक्षा" / "For coaches: My class", on the web only. The APK cannot receive card links, so the row is hidden there. Welcome is not changed.

**Keeping the class safe.** The class lives only in the coach's browser, which can lose it: Safari clears it after weeks without a visit, a private window loses it, and so does clearing browser data.
- On the first save, the page calls `navigator.storage.persist()`.
- The class page has "बैकअप फ़ाइल बनाएँ" / "Save a backup file", which downloads the class as JSON, and "बैकअप से वापस लाएँ" / "Restore from backup", which reads it back with the same checks as `decodeCard` for each card.
- One line on the page tells the coach to open card links in the same browser each time.
- If the class is lost, the next card from each student simply asks for the name again.

## Hosting

- A new workflow `.github/workflows/pages.yml` runs on push to `main`: `npm ci`, `npm run build`, then upload `dist/` with `actions/upload-pages-artifact` and `actions/deploy-pages`.
- `vite.config.ts` already uses `base: './'`, so the `/chess/` path works.
- Check on the live site: the engine wasm, the puzzles and the piece CSS load from the sub-path.
- **The owner must turn Pages on once:** repo Settings → Pages → Source: GitHub Actions. We cannot do this from here without a token.

## Tests

- **Unit, `card.test.ts`:**
  - `buildCard` against a fixture state: the week numbers, a missing game rating, null parts, the weakness picked by frequency, the `done` mask.
  - The encode and decode round trip.
  - Each reject case.
  - The message holds no profile name.
- **Unit, `class.test.ts`:**
  - Merge rules: new student, same day replaces, older card ignored, the 12-card cap.
  - The attention reasons and their order.
  - The class summary and the lesson suggestion.
  - Relative days.
- **e2e:**
  - The student opens Profile → "कोच को भेजें"; the WhatsApp link holds `#card=1.` and the text has no name.
  - A fresh browser opens the link, names the student, and sees the class. The address bar has no card data. A second card updates the row.
  - The language switch works.
  - A bad link shows the toast.
  - The class page fits 360×640 with no sideways scroll.
- The existing 47 e2e tests stay green, including the Welcome tests.

## Calls made after the builder check (mine, not the owner's)

- **Rating drop:** a drop counts only past 50 puzzle points or 30 game points.
- **Weakest part:** named only with two or more parts known, as in the parents' report.
- **Losing the class:** the page asks for persistent storage, adds a backup file and a restore, and hides the class row in the APK.

## Left to the builder

- Component split and CSS names, following the existing screens.
- Exact Hindi and English wording beyond the strings above, within the आप and two-sentence rules.
- The FactId-to-lesson table, using only lessons that teach that idea (for example `allowsFork`/`missesFork` → `fork`, `backRankWeak` → `backrank`, `losesOpposition` → `opposition`).
