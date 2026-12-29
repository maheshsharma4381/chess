# Login first on the Welcome screen, and a cleaner login

Date: 2026-12-29. The owner asked for login in place of "शुरू करें" on the first screen, and for login management that feels "proper and professional". The owner added: a child can open the app with the login of an adult at home. They then said "khud decide karo", and shared chess.com's home and sign-up pages for reference. From those I took the flow (separate sign-up and log-in buttons, one clear form), not the look, since AGENTS.md says not to recreate it.

## Intent
Most people should start by logging in. The adult at home logs in once on the child's phone, and the phone stays logged in. The progress is then safe and comes back on any phone. The login page should feel like a finished app: separate tabs for log in and new account, a password eye, a second password box, and no tick in the way of someone who already has an account.

## Constraints
- Login stays for adults (18+, self-declared, PRD 6.12). No child data is asked for.
- PRD 11 says the app needs no account and works offline. A first open without internet, or an academy demo, must still be possible.
- All text goes in `src/content/i18n/`, in Hindi and English.

## Approaches
1. **Login only.** Every first open goes to the login page. This breaks offline first use and demos, and goes against PRD 11.
2. **Login and "without an account" as two equal buttons.** This is safe, but login does not stand out as the owner asked.
3. **An account first: "नया खाता बनाइए" (filled) and "लॉगिन करें" (outlined) as two big buttons, with a small "बिना खाते के शुरू करें" link under them (chosen, my call).** This gives what the owner asked, follows the sign-up and log-in split of the reference, and keeps the offline and demo path.

## What changes
**Welcome, first step.** This applies when the build has a server and nobody is logged in:
- two big buttons, "नया खाता बनाइए" and "लॉगिन करें", each open the login page on its own tab;
- then comes a small link, "बिना खाते के शुरू करें", which leads to the usual welcome.

When someone is already logged in, the button stays "शुरू करें" and a line shows the email, masked as on the account card (r•••@gmail.com). A build with no server keeps "शुरू करें".

**After a login from the Welcome screen:**
- If the account brought back a ready profile, the app opens it, as before.
- Otherwise the login marks the profile greeted, so the welcome goes on at the test-or-level step, not back at the first step. A new profile added later while logged in still starts with the coach's hello.

**Login page:**
- There are two tabs, "लॉगिन" and "नया खाता". The heading follows the tab, and the tabs replace the link at the bottom.
- The 18+ tick shows only where an account can be made: the "नया खाता" tab, Google (which can make one), and email codes. Logging in with a password does not ask for it.
- A new account asks for the password twice and says when the two differ, before anything is sent.
- The password box has an eye button ("पासवर्ड दिखाइए", pressed or not) in place of the tick box. The "मेरा खाता" password change uses the same box.
- While the profile is not set up yet, the bottom tabs are hidden, since they lead nowhere then.

## The look (added the same day)
The owner compared our screens with chess.com's and approved this: their way of doing it, our own look.

**First screen.** A moving board replaces the coach's big face and the three points. The learner (White) plays 3.Nh4, the coach stops, a red arrow shows the queen taking the knight, the coach gives the reason, the move is taken back and 3.d4 is played. All words follow the chosen language.
- The reason comes from `facts()` and the usual templates, not from written text. The two engine lines in `src/ui/demo.ts` were checked with Stockfish 19 at depth 16.
- The coach does not speak here: a browser allows sound only after a tap.
- There is a pause button. With reduced motion, the board stands still at the reason.
- From 860 px wide, the board is on the left and the line and buttons on the right. Below that, the board is on top. Every way in shows without scrolling from 360×640 up.

**New account.** One centred card, in two steps: the 18+ tick and the email (or Google), then the password twice. The email can be changed from the second step. "नियम और शर्तें" is one folded line.

**The 18+ words (owner's decision, 2026-12-29).** The old line read as if children could not use the app. That line is gone, and so is the family line on the first screen; both points are now in the folded "नियम और शर्तें" (it was "क्या सेव होगा"), next to the button that makes the account. The tick is a small "मैं 18+ हूँ।" under the email, and the profile card is "अपना खाता". The tick itself stays (PRD 12). Its new wording is recorded as terms version 2. Google sits below the form, so the tick always comes before it.

## Not in this change
"पासवर्ड भूल गए?" by email needs the mailer (owner setup, SMTP). Until then it gives the honest answer. The flow itself was added the same day behind `VITE_PASSWORD_RESET`: a 6-digit code by email, then the code with a new password twice, then logged in.
