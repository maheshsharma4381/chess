import { expect, test, vi } from 'vitest';
import { makeLoader } from './load.ts';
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
