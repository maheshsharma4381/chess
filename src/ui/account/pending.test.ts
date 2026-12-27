import { expect, test } from 'vitest';
import { bindPending, clearPending, markPending, resumePending } from './pending.ts';

function mem(): Storage {
  const m = new Map<string, string>();
  return { getItem: k => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: k => void m.delete(k), clear: () => m.clear(), key: () => null, get length() { return m.size; } };
}

test('a login mark outlives a closed app and gives back where to go and the class code', () => {
  const local = mem(), session = mem();
  session.setItem('after-login', 'join'); session.setItem('join', 'ABCDE');
  markPending(local, session, 1000);
  const fresh = mem();
  expect(resumePending('u1', local, fresh, 1000 + 60_000)).toBe(true);
  expect(fresh.getItem('after-login')).toBe('join');
  expect(fresh.getItem('join')).toBe('ABCDE');
  clearPending(local);
  expect(resumePending('u1', local, fresh, 1000 + 60_000)).toBe(false);
});

test('a mark older than 15 minutes is dropped, and a broken one too', () => {
  const local = mem(), session = mem();
  markPending(local, session, 1000);
  expect(resumePending('u1', local, session, 1000 + 15 * 60_000 + 1)).toBe(false);
  expect(local.getItem('login-pending')).toBeNull();
  local.setItem('login-pending', '1');
  expect(resumePending('u1', local, session, 1000)).toBe(false);
  expect(local.getItem('login-pending')).toBeNull();
});

test('a login that failed after the account was in waits for that account however long, and never fires for another', () => {
  const local = mem(), session = mem();
  session.setItem('after-login', 'join'); session.setItem('join', 'ABCDE');
  markPending(local, session, 1000);
  bindPending('u1', local, session);
  const later = 1000 + 3 * 24 * 3600_000, fresh = mem();
  expect(resumePending('u2', local, fresh, later)).toBe(false);
  expect(fresh.getItem('join')).toBeNull();
  // Another account logged in on this phone: the old account's mark is gone.
  expect(local.getItem('login-pending')).toBeNull();
  markPending(local, session, 1000);
  bindPending('u1', local, session);
  expect(resumePending('u1', local, fresh, later)).toBe(true);
  expect(fresh.getItem('join')).toBe('ABCDE');
});
