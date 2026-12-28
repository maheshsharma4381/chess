# My account page (account management)

Date: 2026-12-28. Builds on `2026-12-27-login-coach-design.md`.

## Why

Login by email and password works on the real server. The owner said "login management proper nahi hai" and then
"khud decide karo". Today everything sits in one small card on the "मैं" tab: masked email, the saved line, class
links, logout and delete. There is no way to change a password, no answer for a forgotten one, and no view of which
profiles on this phone are saved online.

## Goals

1. A page of its own, **मेरा खाता** (route `account`, under the "मैं" tab), opened from the account card.
2. **Change password** while logged in: current password, new password (at least 8), a show-password tick.
3. **Log out on every other phone and browser**, staying logged in here.
4. **Profiles on this phone**: each one says whether it is saved online with this account, only on this phone, or
   saved with another account. A phone-only profile has a button to save it online (the adult's explicit choice,
   AGENTS.md "Never"; uses the existing `linkProfile`).
5. **Delete the account** moves from the card to this page, with the same question.
6. On the login page, **"पासवर्ड भूल गए?"** gives an honest answer: email reset needs a mailer, which is not set up
   yet. The answer says to change it in "मेरा खाता" on a phone that is still logged in.

The card on "मैं" stays short: email, the saved line, the class lines, then **मेरा खाता**, कोच की कक्षा and लॉगआउट.

## Non-goals

- Password reset by email. It needs custom SMTP (owner setup step 4). When the mailer works and `EMAIL_LOGIN` is on,
  it can be added as its own change.
- Changing the email, a display name for the adult, or a list of devices. Supabase gives no device list to the client.
- Setting a first password for an account made by Google or an email code. Neither way is on in the live build.

## Interface

`Cloud` gains:

- `changePassword(current: string, next: string): Promise<void>`. It checks the current password by logging in again
  with the account's email, then sets the new one. Errors: `'bad login'` (current is wrong), `'weak'`, `'same'`
  (the new one equals the old one). Supabase codes: `invalid_credentials`, `weak_password`, `same_password`.
- `signOutOthers(): Promise<void>`. Supabase `auth.signOut({ scope: 'others' })`. It throws when offline, and nothing
  changes. The fake checks the account (and `cloud-fake-down`) and otherwise does nothing, because it has no other
  devices.

## Text

All new words go in `src/content/i18n/` (hi and en). The Hindi is polite (आप). `pwKeep` no longer says the password
cannot be changed.

## Tests

- Unit: the fake's `changePassword` (right, wrong, weak, same) and `signOutOthers` (offline throws). The real
  wrapper: error mapping, re-login before `updateUser`, and `scope: 'others'`.
- e2e (fake server): open मेरा खाता from the card; change the password, then log out and log in with the new one;
  the old one is refused; "logout everywhere else" confirms; profile rows and the save-online button; delete from
  the page; the "forgot password" answer on the login page; no sideways scroll at 360 px.

## Left to the builder

The layout follows the existing card styles (`card`, `acct-*`, `login-form`).
