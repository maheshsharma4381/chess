// Saves the current profile online a few seconds after each local save (spec 2026-12-27 login and coach, section 4).
// Only a profile linked to the logged-in account goes; offline it waits for the next save or the next open.
import type { Cloud } from './Cloud.ts';
import type { AppState } from '../core/types.ts';
import type { Profile } from '../data/store.ts';
import { mayUpload } from '../core/sync.ts';
import { buildSummary } from '../core/summary.ts';

export interface Syncer { touch(): void; now(): Promise<void>; stop(): void }

export function makeSyncer(cloud: Cloud, get: () => { profile: Profile; state: AppState }, delay = 3000, report?: (ok: boolean) => void): Syncer {
  let timer: ReturnType<typeof setTimeout> | null = null;
  // Bumped by stop: a push that was already on its way reports nothing afterwards.
  let gen = 0;
  const clear = () => { if (timer) clearTimeout(timer); timer = null; };
  async function now() {
    clear();
    const a = cloud.account(), { profile, state } = get(), g = gen;
    if (!a || !mayUpload(profile, a.id)) return;
    try {
      await cloud.pushProfile({ id: profile.id, owner: a.id, nickname: profile.name, avatar: profile.avatar, state, updatedAt: state.updated ?? Date.now() });
      await cloud.pushSummary(profile.id, buildSummary(state));
      if (g === gen) report?.(true);
    } catch {
      if (g === gen) report?.(false);
    }
  }
  return {
    touch() { clear(); timer = setTimeout(() => { void now(); }, delay); },
    now,
    stop() { clear(); gen++; },
  };
}
