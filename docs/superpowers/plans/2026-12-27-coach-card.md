# Coach Card Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A student sends a weekly progress card to their academy coach over WhatsApp. The coach taps the link and sees "मेरी कक्षा" (My class) in their browser. There is no server.

**Architecture:**
- **Pure core, two files:**
  - `src/core/card.ts`: build, encode, decode and message for one card.
  - `src/core/coachClass.ts`: merge cards into a class, attention reasons, class summary, suggestions, backup parse.
- **Store:** the existing `Store` gets `loadClass`/`saveClass` on the same key-value database (key `class`).
- **Student UI:** a Profile fold.
- **Coach UI:** a separate `ClassApp` tree. `App.tsx` renders it whenever the hash is `#card=…`, `#class` or `#student=…`, before the welcome check.
- **Hosting:** a GitHub Actions Pages workflow.

**Tech Stack:** React 19, TypeScript strict, Vite 8, Vitest, Playwright; no new dependency.

**Spec:** `docs/superpowers/specs/2026-12-27-coach-card-design.md`

## Global Constraints

- **No new dependency, paid service, analytics or server call** from the app. The card data travels only after `#`.
- **The card never carries a name**, age, phone, voice or typed text. The coach types the name, 1 to 20 characters.
- **Text:** all interface text goes in `src/content/i18n/hi.json` and `en.json`. Both files must have the same keys (`i18n.test.ts`). Hindi uses आप, at most two sentences per string.
- **Weakest part:** named only when at least two of opening, middlegame and endgame have a number. This applies everywhere.
- **Attention reasons, in this order:**
  - newest card more than 7 days old
  - puzzle rating dropped by 50 or more, or game rating by 30 or more, against the previous card
  - `act` of 1 or less
- **Caps:** 12 newest cards per student; 60 students.
- **Public link base:** `https://maheshsharma4381.github.io/chess/`.
- **Look:** the app's walnut and gold. No WhatsApp or chess.com look.
- **Not touched:** Welcome, its 360×640 layout, and the 47 existing e2e tests.
- **Finish with** `npm test` (via `npx vitest run --maxWorkers=4`), `npm run e2e` and `npm run build`.

## Review Focus

1. **A card link opened in the APK's WebView or a browser that already has a student profile.** The coach view must still open, and the student's state must not be touched or saved over. Pinned in Task 5, e2e "coach view on a browser that is also a student".
2. **A card from a newer app version with more lessons** (a longer `done` mask). It must still decode, with the extra bits ignored. Pinned in Task 1, test "accepts a longer done mask".
3. **A backup file that is not ours** (random JSON, or a file from another app). Restore must refuse it and keep the class. Pinned in Task 2, `parseClass` rejects, and Task 5 e2e.
4. **The same link tapped twice.** No duplicate student and no duplicate card. Pinned in Task 2, "same day replaces", and Task 5 e2e.
5. **A long coach-typed name, or one with HTML.** It is shown as text, clipped by the 20-character limit, with no layout overflow at 360 px. Pinned in Task 5 e2e (name `<b>Very long name</b>` is cut to 20).

---

### Task 1: The card (core)

**Files:**
- Create: `src/core/card.ts`, `src/core/card.test.ts`
- Modify: `src/core/types.ts` (`AppState.cardId?: string`)
- Modify: `hi.json`/`en.json` (`ui.card.msg`, `ui.card.weakLine`)

**Interfaces:**
- Produces:
  ```ts
  export const PUBLIC_URL = 'https://maheshsharma4381.github.io/chess/';
  export type Parts = [number | null, number | null, number | null]; // opening, middlegame, endgame
  export interface Card { v: 1; id: string; d: number; act: number; les: number; gam: number; fix: number;
    pz: number; gr?: number; gn: number; parts: Parts; weak?: FactId; weakN?: number; done: string }
  export function newCardId(): string;                    // 8 chars of [A-Za-z0-9_-]
  export function buildCard(s: AppState, id: string, d?: number): Card;
  export function encodeCard(c: Card): string;            // "1.<base64url of JSON>"
  export function decodeCard(x: string): Card | null;
  export function validCard(x: unknown): Card | null;     // the range checks, reused by coachClass
  export function cardLink(c: Card): string;              // PUBLIC_URL + '#card=' + encodeCard(c)
  export function weakestPart(p: Parts): GamePhase | null;
  export function doneSet(c: Card): Set<string>;          // lesson ids from the mask
  export function cardMessage(c: Card, lang: Lang): string;
  ```

**Field rules:**
- `act`, `les`, `gam`, `fix` come from `week(s, d)`.
- `pz` is `Math.round(s.puzzles.rating)`. `gr` is present only when `s.rating.games > 0`. `gn` is `s.rating.games`.
- `parts` are `strength(s, p)` in the order opening, middlegame, endgame.
- `weak`/`weakN`: the most frequent `buildReview(g).players[g.side].weakness` over `s.games` with:
  - `date >= d - 6`
  - `opp !== 'friend'`
  - `side` set
  - `evals` set

  Ties go to the newest game.
- `done`: bit i is `LESSON_IDS[i]`, packed into bytes (LSB first) and base64url-encoded without padding.

**`validCard` rejects:**
- `v !== 1`
- an id not matching `/^[A-Za-z0-9_-]{8}$/`
- `d` not an integer from 0 to 200000
- `act` outside 0..7
- `les`, `gam`, `fix` or `gn` not integers from 0 to 999
- `pz` or `gr` outside 100..3500
- `parts` not an array of 3 items, each an integer from 0 to 100 or null
- a `weak` not in `PRIORITY` keys from `facts.ts`
- `weakN` not an integer from 1 to 99 when `weak` is set
- a `done` that is not base64url, or longer than 64 characters

A longer mask is fine: `doneSet` ignores bits past `LESSON_IDS.length`. Unknown extra keys are dropped.

**Message:**
- `ui.card.msg`:
  - hi: `♞ मेरा इस हफ़्ते का Chess Coach कार्ड\n{act} दिन · {les} सबक · {gam} गेम · {fix} गलतियाँ सुधारीं\n{weakLine}पहेली रेटिंग {pz}\n\nकोच की कक्षा में जोड़ने के लिए खोलिए:\n{link}`
  - en: `♞ My Chess Coach card for this week\n{act} days · {les} lessons · {gam} games · {fix} mistakes fixed\n{weakLine}Puzzle rating {pz}\n\nOpen to add me to your class:\n{link}`
- `ui.card.weakLine`:
  - hi: `कमज़ोर हिस्सा: {part}\n`
  - en: `Weakest part: {part}\n`
  - The part name comes from `ui.stages.<part>`. `weakLine` is `''` when `weakestPart` is null.

- [ ] **Step 1: Write the failing tests in `src/core/card.test.ts`.** Use a fixture from `fresh()` with:
  - `log` on days d-1 and d-3: lessons 2+1, games 1+0, fixed 3+0
  - `puzzles.rating` 812.4
  - `rating = { value: 640, games: 3, history: [] }`
  - `skill = { opening: { moves: 10, slips: 2 }, endgame: { moves: 10, slips: 6 } }`
  - `done = { rook: 3, bishop: 1 }`

  Tests:
  - `buildCard reads the week, ratings and parts`:
    - `act 2, les 3, gam 1, fix 3, pz 812, gr 640, gn 3`
    - `parts [80, null, 40]`
    - `doneSet(card)` equals `{'rook','bishop'}`
  - `leaves out the game rating before any rated game`: `gr` is undefined when `rating.games` is 0.
  - `picks the most frequent weakness of this week's reviewed games`: stub two games with evals by mocking `buildReview` via `vi.mock('./review.ts')` to return weaknesses `['hangs','hangs','allowsFork']` per game. Expect `weak 'hangs', weakN 2`. Games older than d-6 and friend games are not counted.
  - `round trip`: `decodeCard(encodeCard(c))` deep-equals `c`.
  - `rejects`: one case for each reject rule above, plus `'2.abc'`, `'1.!!!'` and `'1.' + base64url('not json')`. Each returns null.
  - `accepts a longer done mask`: a mask of 8 bytes decodes, and `doneSet` has only known ids.
  - `weakestPart needs two parts`:
    - `[80,null,null]` → null
    - `[80,null,40]` → `'endgame'`
    - `[50,50,70]` → `'opening'`
  - `the message carries no name and the link`: build with `s` and a profile named 'Aarav' elsewhere. `cardMessage(c,'hi')` does not contain 'Aarav', contains `PUBLIC_URL + '#card=1.'` and `'कमज़ोर हिस्सा: एंडगेम'`. With parts `[80,null,null]` it has no `'कमज़ोर'`.
- [ ] **Step 2:** Run `npx vitest run src/core/card.test.ts`. Expected: FAIL, the module does not exist.
- [ ] **Step 3:** Implement `card.ts` and the i18n keys. Use `btoa`/`atob` on a UTF-8-safe JSON string; it is ASCII-only because `weak` ids are ASCII. Swap `+/` for `-_` and strip `=`.
- [ ] **Step 4:** Run `npx vitest run src/core/card.test.ts src/content/i18n/i18n.test.ts`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(card): build, encode and check the weekly coach card`.

### Task 2: The class (core)

**Files:**
- Create: `src/core/coachClass.ts`, `src/core/coachClass.test.ts`

**Interfaces:**
- Consumes: Task 1, `Card`, `validCard`, `weakestPart`, `doneSet`.
- Produces:
  ```ts
  export const MAX_CARDS = 12, MAX_STUDENTS = 60, NAME_LEN = 20;
  export interface Student { id: string; name: string; added: number; cards: Card[] } // cards oldest first
  export interface ClassData { lang: Lang; students: Student[] }
  export const emptyClass = (lang: Lang): ClassData;
  export type AddResult = 'new' | 'added' | 'replaced' | 'old' | 'full';
  export function addCard(c: ClassData, card: Card, name?: string, now?: number): AddResult; // mutates c
  export function cleanName(x: string): string;            // trim, cut to NAME_LEN; '' when empty
  export type Reason = { key: 'stale'; n: number } | { key: 'drop' } | { key: 'low' };
  export function attention(st: Student, now: number): Reason | null;
  export function ago(d: number, now: number): { key: 'today' | 'yesterday' | 'days'; n: number };
  export function classSummary(c: ClassData): { part: GamePhase; n: number; lesson: string | null } | null;
  export function suggest(card: Card): string[];           // up to 3 lesson ids
  export const FACT_LESSON: Partial<Record<FactId, string>>;
  export function parseClass(x: unknown): ClassData | null;
  export function mergeClass(into: ClassData, from: ClassData, now?: number): void;
  ```

**Rules:**
- **`addCard`:**
  - Unknown id: needs a non-empty `cleanName(name)`, otherwise it returns `'new'` without saving. The caller asks for the name and calls again. When the class already has `MAX_STUDENTS` students, it returns `'full'`. Otherwise it pushes `{ id, name, added: now, cards: [card] }` and returns `'added'`.
  - Known id: same `d` as the newest card replaces it (`'replaced'`). A larger `d` appends (`'added'`). A smaller `d` returns `'old'` and changes nothing. Cards are trimmed to the newest `MAX_CARDS`.
- **`FACT_LESSON`:**
  - `allowsFork, missesFork → 'fork'`
  - `breaksPin, missesPin → 'pin'`
  - `backRankWeak → 'backrank'`
  - `losesOpposition → 'opposition'`
  - `kingStuckInCentre → 'castling'`
  - `openFileForRook → 'openfile'`
  - `passedPawn → 'breakthrough'`
  - `allowsMate, missesMate → 'checkmate'`
- **`suggest`:**
  - With a weakest part: the first two lessons of `lessonsIn(part)` that are not in `doneSet`.
  - Then `FACT_LESSON[weak]`, if it is not done and not already in the list.
  - At most 3.
- **`classSummary`:**
  - Consider students whose newest card has a weakest part. If there are fewer than 2, return null.
  - `part` is the most frequent weakest part. Ties go in the order opening, middlegame, endgame.
  - `n` is how many students have that part as weakest.
  - `lesson` is the lesson in `lessonsIn(part)` not done by the most of those `n` students. Ties go to the earliest. If every one of them has done all the lessons, it is null.
- **`ago`:** 0 → today, 1 → yesterday, else days with `n`.
- **`parseClass`:**
  - Needs `lang` to be 'hi' or 'en' and `students` an array of at most `MAX_STUDENTS`.
  - Each student needs an id matching the card id pattern, a non-empty `cleanName`, a numeric `added`, and `cards` as a non-empty array where every item passes `validCard` and has the student's id.
  - Anything else makes the whole result null.
- **`mergeClass`:** for each student in `from`: if unknown, add it (respecting the cap); if known, `addCard` each of its cards.

- [ ] **Step 1: Write the failing tests in `coachClass.test.ts`.** Use a `card(over)` helper built from a base valid Card.
  - `a new student needs a name`:
    - without a name → `'new'` and nothing saved
    - with `'  Aarav  '` → `'added'` and the name is `'Aarav'`
  - `same day replaces, newer appends, older is ignored`.
  - `keeps the newest 12 cards`: after 14 days of cards, 12 remain, the oldest being day 3.
  - `refuses the 61st student`.
  - `cleanName cuts to 20`: `cleanName('<b>Very long name</b> extra')` equals `'<b>Very long name</b'`. It is cut, not escaped; React escapes it on display.
  - `attention reasons in order`:
    - newest card 8 days old → `{key:'stale', n:8}`
    - pz 812→760 → `drop`; pz 812→770 → null (only 42)
    - gr 640→610 → `drop`
    - act 1 → `low`
    - stale wins over drop
  - `ago`: 0, 1, 5.
  - `classSummary`:
    - three students: endgame-weak (done none), endgame-weak (done `opposition`), opening-weak
    - gives `{part:'endgame', n:2, lesson:'opposition'}`. "opposition" is the first endgame lesson in `lessons.json`; adjust the test if it is not, by reading `lessonsIn('endgame')[0]`.
    - with one student the result is null
  - `suggest`: parts `[80,70,40]`, done empty, `weak 'losesOpposition'` → the first two endgame lessons plus `'opposition'` without a duplicate.
  - `parseClass`:
    - accepts `JSON.parse(JSON.stringify(goodClass))`
    - rejects `null`, `{}`, `{lang:'fr',students:[]}`, a student whose card id differs, a bad card, and 61 students
  - `mergeClass` adds unknown students and new cards, and skips known cards.
- [ ] **Step 2:** Run `npx vitest run src/core/coachClass.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement `coachClass.ts`.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(card): the coach's class: merge, attention, summary, suggestions, backup check`.

### Task 3: Store the class

**Files:**
- Modify: `src/data/store.ts` (the `Store` interface and `kvStore`)
- Test: `src/data/store.test.ts`

**Interfaces:**
- Produces: `Store.loadClass(): Promise<unknown>` (null when none), and `Store.saveClass(c: ClassData): Promise<void>` (throws on failure, so the UI can say so), both on kv key `'class'`.

- [ ] **Step 1:** Add the test `class round trip and kept apart from profiles` to the existing `for (const [name, make] …)` loop.
  - `saveClass(x)`, then `loadClass()` deep-equals x.
  - `profiles()` still returns an empty list.
  - `loadClass()` on an empty store is null.
- [ ] **Step 2:** Run `npx vitest run src/data/store.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement it in `kvStore`.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(card): keep the coach's class in the same local store`.

### Task 4: Student side, "कोच को भेजें"

**Files:**
- Create: `src/ui/screens/CoachCard.tsx`
- Modify: `src/ui/screens/Profile.tsx` (a new `Fold` after `ui.rep`), `src/ui/styles.css`, `hi.json`/`en.json` (`ui.card.*`)
- Test: `e2e/card.spec.ts` (new)

**Interfaces:**
- Consumes: Task 1, `buildCard`, `newCardId`, `cardLink`, `cardMessage`, `weakestPart`, `doneSet`.

**Behaviour:**
- On first render, if `s.cardId` is missing, call `update(x => { x.cardId = newCardId(); })`.
- The preview shows, in this order:
  1. the avatar
  2. `ui.card.week` (date range of `d-6`..`d`, as `d MMM`, using `Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN')`)
  3. four numbers: `ui.act`, `ui.les`, `ui.gam`, `ui.fx` (reuse the existing labels)
  4. rows: puzzle rating; game rating, only when `gr` is set; weakest part, only when named; weakness, using the `ui.weak.<id>` sentence; lessons `{n} / {total}`
- The note `ui.card.private`:
  - hi: `कार्ड में नाम, फ़ोन नंबर, उम्र या आवाज़ नहीं जाती।`
  - en: `The card holds no name, phone number, age or voice.`
- Buttons:
  - `ui.wa`: an `<a>` to `https://wa.me/?text=` plus the encoded `cardMessage`.
  - `ui.copy`: copies the message, with the same fallback as `ParentReport`.
- Fold title `ui.card.title`: hi `कोच को भेजें`, en `Send to your coach`.

- [ ] **Step 1:** Write the failing e2e `e2e/card.spec.ts › the student sends a card with no name in it`.
  - `fakeVoice`, `onboard`, `rename(page,'Aarav')`, then `openRow(page,'कोच को भेजें')`.
  - The `a[href^="https://wa.me/?text="]` inside that fold has a decoded text containing `#card=1.` and not containing `Aarav`.
  - The text `कार्ड में नाम, फ़ोन नंबर, उम्र या आवाज़ नहीं जाती।` is visible.
  - `state(page).cardId` matches `/^[A-Za-z0-9_-]{8}$/`.
- [ ] **Step 2:** Run `npm run build`, then `npx playwright test e2e/card.spec.ts`. Expected: FAIL, the row is not found.
- [ ] **Step 3:** Implement the component, fold, CSS and i18n.
- [ ] **Step 4:** Run `npm run build`, `npx playwright test e2e/card.spec.ts e2e/profiles.spec.ts` and `npx vitest run src/content/i18n`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(card): students send their weekly card from Profile`.

### Task 5: Coach side, "मेरी कक्षा"

**Files:**
- Create: `src/ui/coach/ClassApp.tsx`, `src/ui/coach/coachHash.ts`, `src/ui/coach/coachHash.test.ts`
- Modify:
  - `src/ui/App.tsx` (render `ClassApp` for coach hashes)
  - `src/ui/screens/Settings.tsx` (a web-only row via `Capacitor.isNativePlatform()`)
  - `src/ui/screens/Info.tsx` (a privacy paragraph)
  - `src/ui/styles.css`
  - `hi.json`/`en.json` (`ui.klass.*`, `ui.privCard`)
- Test: `e2e/card.spec.ts`

**Interfaces:**
- Consumes: Task 1 (`decodeCard`, `weakestPart`, `doneSet`), Task 2 (all), Task 3 (`loadClass`/`saveClass`).
- Produces:
  ```ts
  export type CoachHash = { kind: 'card'; card: Card | null } | { kind: 'class' } | { kind: 'student'; id: string };
  export function coachHash(hash: string): CoachHash | null; // '#card=…', '#class', '#student=<id>'; else null
  export function ClassApp(p: { store: Store; appLang: Lang; onLeave(): void }): JSX.Element;
  ```

**`App.tsx`:**
- Keep `const [coach, setCoach] = useState(() => coachHash(location.hash))`, updated in the existing `hashchange` listener.
- When `coach` is set, return `<ClassApp …/>` **before** the `!loaded` and welcome logic. `ClassApp` must not touch the student's state or save it.
- `onLeave` sets `location.hash = 'home'`.
- The Android back button: when in the coach view, back goes to `#class` from `#student`, and from `#class` calls `onLeave`.

**`ClassApp`:**
- **Load:** `parseClass(await store.loadClass()) ?? emptyClass(appLang)`.
- **On a card hash:** read it, then call `location.replace('#class')` straight away.
  - A null card shows the toast `ui.klass.bad` (hi `यह कार्ड पढ़ा नहीं जा सका।`).
  - `addCard` returning `'new'` opens the name sheet: label `ui.klass.nameQ`, hi `इस बच्चे का नाम लिखिए`, input `maxLength=20`. Save calls `addCard` again.
  - `'added'`/`'replaced'` show the toast `ui.klass.added` with `{name}`.
  - `'old'` shows `ui.klass.old`.
  - `'full'` shows `ui.klass.full`.
  - Every change goes through `saveClass`. On the first save, call `navigator.storage?.persist?.()`. A failed save shows `ui.klass.saveFail`.
- **Page header:** `ui.klass.title` (मेरी कक्षा / My class), `ui.klass.count`, and a two-button language switch (हिंदी / English). The switch saves `ClassData.lang`, and all coach text uses that language.
- **Class page:**
  - The summary box (`classSummary`).
  - The section `ui.klass.attn` with the rows that have a reason, then `ui.klass.ok`, newest card first.
  - Each row shows: name; the reason text, or `ago`; a part chip; puzzle rating with ↑/↓ against the previous card. The row is a button to `#student=<id>`.
  - An empty class shows `ui.klass.empty`.
  - Footer:
    - `ui.klass.sameBrowser` (the note to open links in the same browser)
    - backup: download `chess-coach-class-<yyyy-mm-dd>.json` from a Blob
    - restore: `<input type=file accept=application/json>` → `parseClass`, then `mergeClass`. A bad file shows `ui.klass.badFile`.
- **Student page:**
  - The puzzle rating as an SVG polyline over the cards, only with 2 or more cards.
  - Part bars from the newest card, or `ui.few` for null.
  - The weakness sentence (`ui.weak.<id>`) with `ui.klass.times {n}`.
  - `ui.klass.suggest` with lesson titles from `lesson(id).text[lang].title`.
  - Rename (the same 20-character input).
  - Remove, behind a confirm (`ui.klass.removeQ`).
- **Settings:** a row `ui.klass.forCoach` (hi `कोच के लिए: मेरी कक्षा`) with an open button to `#class`. It is shown only when `!Capacitor.isNativePlatform()`.
- **Privacy:** the paragraph `ui.privCard` says the card holds only the numbers shown and no name; that the web version is served by GitHub Pages, which may log visits like any website; and that the card data after `#` is not sent.

- [ ] **Step 1: Write the failing tests.**
  - **Unit `coachHash.test.ts`:**
    - `'#class'` → class
    - `'#student=abcdEFGH'` → student
    - `'#card=' + encodeCard(c)` → card equal to c
    - `'#card=junk'` → card null
    - `'#home'`, `''` → null
  - **e2e in `card.spec.ts`:**
    - `a coach opens a card link, names the student, and sees the class`:
      - Get the link from the student page (Task 4 flow).
      - In a **new browser context**, `goto('/' + link.slice(link.indexOf('#')))`.
      - The name sheet appears; fill `<b>Very long name</b> extra`; save.
      - The URL hash is `#class`.
      - The row shows `<b>Very long name</b` as text.
      - `noOverflow` at 360×640.
      - Open the same link again: the toast `का नया कार्ड जुड़ गया` shows and there is still exactly 1 row.
    - `the coach page switches language`: the English button makes the heading `My class`; a reload keeps it.
    - `a bad link or a foreign backup changes nothing`:
      - `goto('/#card=1.xyz')` shows the toast `यह कार्ड पढ़ा नहीं जा सका।` and 0 rows.
      - Restoring a file with `{"a":1}` shows `ui.klass.badFile` and the rows are unchanged.
    - `coach view on a browser that is also a student`:
      - In the student context, open the card link itself.
      - The class view shows, with no welcome.
      - Going back to `#home` shows the student's Home with progress intact (`state(page).ready === true`, same `cardId`).
- [ ] **Step 2:** Run `npx vitest run src/ui/coach`, then `npm run build` and `npx playwright test e2e/card.spec.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement it.
- [ ] **Step 4:** Run `npx vitest run --maxWorkers=4`, `npm run build` and `npx playwright test e2e/card.spec.ts e2e/coach.spec.ts e2e/journey.spec.ts`. Expected: all PASS.
- [ ] **Step 5:** Commit: `feat(card): the coach's class page, from WhatsApp card links`.

### Task 6: Hosting and documents

**Files:**
- Create: `.github/workflows/pages.yml`
- Modify:
  - `docs/PRD.md`: add "weekly coach card" to the lawyer list in section 12, next to "progress reports"; add one line in 6.8 describing the card
  - `LICENCES.md` (no change unless a new asset was added)
  - `START-HERE.md`: one paragraph telling the owner to turn on Pages (Settings → Pages → Source: GitHub Actions) and giving the public URL

**`pages.yml`:**
- `on: push: branches: [main]` and `workflow_dispatch`.
- `permissions: { contents: read, pages: write, id-token: write }`.
- `concurrency: pages`.
- Job `build`: checkout, setup-node 22 with npm cache, `npm ci`, `npm run build`, `actions/upload-pages-artifact@v3` with `path: dist`.
- Job `deploy`: `needs: build`, `environment: github-pages`, `actions/deploy-pages@v4`.

- [ ] **Step 1:** Write the workflow and documents.
- [ ] **Step 2:** Build `dist` and serve it under a sub-path to prove `base: './'` works there.
  - Copy `dist` to the scratch folder `www/chess/`.
  - Serve it with `npx vite preview --outDir <scratch>/www --base /chess/`, or with a tiny static server.
  - Load `/chess/#class` and `/chess/` in Playwright.
  - Expected: the class page and Home render, the engine file loads on a first board move, and puzzles load (no 404 in the network log).
- [ ] **Step 3:** Run the full checks: `npx vitest run --maxWorkers=4`, `npm run e2e` and `npm run build`. Expected: all green.
- [ ] **Step 4:** Commit: `ci: deploy the web app to GitHub Pages; docs for the coach card`.
