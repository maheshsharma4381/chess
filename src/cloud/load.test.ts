import { expect, test, vi } from 'vitest';
import { emailOn, friendOn, googleOn, makeLoader, resetOn } from './load.ts';
import type { Cloud } from './Cloud.ts';

test('a failed load is not kept: it rejects, the next call tries again, and a loaded cloud is kept', async () => {
  const cloud = {} as Cloud;
  const pick = vi.fn<() => Promise<Cloud | null>>().mockRejectedValueOnce(new Error('chunk')).mockResolvedValue(cloud);
  const load = makeLoader(pick);
  await expect(load()).rejects.toThrow('chunk');
  await expect(load()).resolves.toBe(cloud);
  await expect(load()).resolves.toBe(cloud);
  expect(pick).toHaveBeenCalledTimes(2);
});

test('no server in the build is an answer, kept like a loaded one', async () => {
  const pick = vi.fn(async () => null);
  const load = makeLoader(pick);
  expect(await load()).toBeNull();
  expect(await load()).toBeNull();
  expect(pick).toHaveBeenCalledTimes(1);
});

test('login by email code shows only when the build turns it on, and the e2e fake keeps it unless told not to', () => {
  const store = (o: Record<string, string>) => ({ getItem: (k: string) => o[k] ?? null });
  expect(emailOn(store({}), undefined)).toBe(false);
  expect(emailOn(store({}), '')).toBe(false);
  expect(emailOn(store({}), '1')).toBe(true);
  expect(emailOn(store({ 'cloud-fake': '1' }), undefined)).toBe(true);
  expect(emailOn(store({ 'cloud-fake': '1', 'cloud-fake-noemail': '1' }), '1')).toBe(false);
});

test('Google login shows only when the build turns it on, and the e2e fake keeps it unless told not to', () => {
  const store = (o: Record<string, string>) => ({ getItem: (k: string) => o[k] ?? null });
  expect(googleOn(store({}), undefined)).toBe(false);
  expect(googleOn(store({}), '1')).toBe(true);
  expect(googleOn(store({ 'cloud-fake': '1' }), undefined)).toBe(true);
  expect(googleOn(store({ 'cloud-fake': '1', 'cloud-fake-nogoogle': '1' }), '1')).toBe(false);
  // Each way has its own switch.
  expect(googleOn(store({ 'cloud-fake': '1', 'cloud-fake-noemail': '1' }), undefined)).toBe(true);
});

test('a new password by email shows only when the build turns it on', () => {
  const store = (o: Record<string, string>) => ({ getItem: (k: string) => o[k] ?? null });
  expect(resetOn(store({}), undefined)).toBe(false);
  expect(resetOn(store({}), '1')).toBe(true);
  expect(resetOn(store({ 'cloud-fake': '1', 'cloud-fake-noreset': '1' }), '1')).toBe(false);
});

test('a live game with a friend shows only when the build turns it on', () => {
  const store = (o: Record<string, string>) => ({ getItem: (k: string) => o[k] ?? null });
  expect(friendOn(store({}), undefined)).toBe(false);
  expect(friendOn(store({}), '1')).toBe(true);
  expect(friendOn(store({ 'cloud-fake': '1' }), undefined)).toBe(true);
  expect(friendOn(store({ 'cloud-fake': '1', 'cloud-fake-nofriend': '1' }), '1')).toBe(false);
});
