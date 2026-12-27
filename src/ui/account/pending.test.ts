import { expect, test } from 'vitest';
import { clearPending, markPending, resumePending } from './pending.ts';

function mem(): Storage {
  const m = new Map<string, string>();
  return { getItem: k => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: k => void m.delete(k), clear: () => m.clear(), key: () => null, get length() { return m.size; } };
}

test('a login mark outlives a closed app and gives back where to go and the class code', () => {
  const local = mem(), session = mem();
  session.setItem('after-login', 'join'); session.setItem('join', 'ABCDE');
  markPending(local, session, 1000);
  const fresh = mem();
  expect(resumePending(local, fresh, 1000 + 60_000)).toBe(true);
  expect(fresh.getItem('after-login')).toBe('join');
  expect(fresh.getItem('join')).toBe('ABCDE');
  clearPending(local);
  expect(resumePending(local, fresh, 1000 + 60_000)).toBe(false);
});

test('a mark older than 15 minutes is dropped, and a broken one too', () => {
  const local = mem(), session = mem();
  markPending(local, session, 1000);
  expect(resumePending(local, session, 1000 + 15 * 60_000 + 1)).toBe(false);
  expect(local.getItem('login-pending')).toBeNull();
  local.setItem('login-pending', '1');
  expect(resumePending(local, session, 1000)).toBe(false);
  expect(local.getItem('login-pending')).toBeNull();
});
