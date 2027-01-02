# Rules for the coding agent

Read `docs/PRD.md` before any work. `prototype/` is a working reference: read it, port from it, never import from it or edit it.

The owner is not a programmer. Explain in simple Hinglish, without jargon. Give exact commands to copy.

## Way of working
1. Work on one phase from PRD section 14 at a time. Never start the next without the owner's clear yes.
2. Before code: ask about anything unclear, then write a short plan in `docs/plans/phase-N.md` and wait for approval.
3. Test first: write a failing test, make it pass, tidy up. Commit in small steps.
4. When something breaks, find the cause before changing code. Do not guess and retry.
5. Build only what the phase asks for. No extra features, no copied code.
6. Finish a phase by running `npm test`, `npm run e2e` and `npm run build`, and show the real output. Say plainly what was not tested.

## Never
- Add a paid API, a hosted voice service, analytics or adverts. The only exception is the AI function in PRD 8.7, and only in Phase 5.
- Put an AI key in the client, or send the AI a name, age, contact, voice or student id.
- Speak an AI answer that has not passed the checks in PRD 8.7.
- Name a child's feelings, or save, sync or report the signals in PRD 8.8.
- Add a dependency, image, sound or data file without checking its licence against PRD section 4. Nothing marked NC. Record it in `LICENCES.md`.
- Use the Gemini API in the product, even behind a parent's login.
- Put engine calls outside the `Engine` interface, or voice calls outside `Voice` and `Listener`.
- Show anything except the board on the board screen, apart from what PRD 6.3 allows.
- Let the coach state a reason that was not computed. If no fact is found, say so.
- Collect a child's name, phone, email or voice. Data leaves the device only for a profile whose logged-in adult (18+) chose to save it online, and live board data only while that profile is in a class. The one exception (owner, 1 January 2027): a game joined by an invite link sends its moves, clock, ready-made messages, the picture and a name from our own list, also for a friend without an account; never a typed name or free text (spec `docs/superpowers/specs/2027-01-01-friend-live-design.md`).
- Commit secrets.

## Stack
Vite, React, TypeScript (strict), Vitest, Playwright, Capacitor for Android, Supabase for the adult login, online save and the coach's class (behind the `Cloud` interface in `src/cloud/`; spec `docs/superpowers/specs/2026-12-27-login-coach-design.md`). The rest of Phase 5 (parent consent for children, student codes, AI) is still later.

## Language
All interface and coach text goes in `src/content/i18n/`. Spoken Hindi is in Devanagari, simple and polite (आप). At most two sentences at a time.
