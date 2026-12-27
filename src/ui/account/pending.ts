// A login that has started but not finished (spec 2026-12-27 login and coach, section 3). It lives in localStorage, so
// it outlives Google's round trip even when Android closes the app meanwhile, and it goes once the login is finished.
// Before the account is in, the mark counts for 15 minutes. Once the account is in but the saving after it failed
// (offline), the mark names that account and waits for it however long: only that account finishes it.
import { AFTER_LOGIN, JOIN } from './useCloud.ts';

const KEY = 'login-pending', TTL = 15 * 60_000;
interface Mark { at: number; account?: string; after: string | null; join: string | null }

/** Before Google's page or the email code: where to go afterwards and the class code from an invite go with the mark. */
export function markPending(local: Storage = localStorage, session: Storage = sessionStorage, now = Date.now()) {
  local.setItem(KEY, JSON.stringify({ at: now, after: session.getItem(AFTER_LOGIN), join: session.getItem(JOIN) } satisfies Mark));
}

/** The account is in but finishing failed: the mark now belongs to this account and does not run out. */
export function bindPending(account: string, local: Storage = localStorage, session: Storage = sessionStorage, now = Date.now()) {
  local.setItem(KEY, JSON.stringify({ at: now, account, after: session.getItem(AFTER_LOGIN), join: session.getItem(JOIN) } satisfies Mark));
}

/** A mark for this account puts its keys back in this tab's sessionStorage and says so; any other mark is dropped. */
export function resumePending(account: string, local: Storage = localStorage, session: Storage = sessionStorage, now = Date.now()): boolean {
  const raw = local.getItem(KEY);
  if (!raw) return false;
  try {
    const m = JSON.parse(raw) as Mark;
    if (typeof m.at !== 'number') throw new Error('broken');
    if (m.account !== undefined ? m.account !== account : now - m.at > TTL || now < m.at) throw new Error('not this one');
    if (m.after) session.setItem(AFTER_LOGIN, m.after);
    if (m.join) session.setItem(JOIN, m.join);
    return true;
  } catch { local.removeItem(KEY); return false; }
}

export function clearPending(local: Storage = localStorage) { local.removeItem(KEY); }
