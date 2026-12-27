// Which profiles go online and which come down (spec 2026-12-27 login and coach, section 4).
// A profile leaves the phone only when its owner is the logged-in account: never merged, never guessed.
import type { AppState } from './types.ts';
import type { Avatar, Profile } from '../data/store.ts';
import { MAX_PROFILES } from '../data/store.ts';

export interface OnlineProfile { id: string; owner: string; nickname: string; avatar: Avatar; state: AppState; updatedAt: number }

/** Anything worth keeping: a star, a finished game, or any xp. */
export function hasProgress(s: AppState): boolean {
  return s.xp > 0 || s.games.length > 0 || Object.values(s.done).some(n => n > 0);
}

export function mayUpload(p: Profile, account: string): boolean {
  return !!p.owner && p.owner === account;
}

export function newer(localAt: number, onlineAt: number): 'local' | 'online' | 'same' {
  return localAt > onlineAt ? 'local' : onlineAt > localAt ? 'online' : 'same';
}

export interface LoginPlan { link: string | null; remove: string[]; download: string[]; mustPick: boolean }

/** What happens to the phone's profiles when an adult logs in. */
export function planLogin(local: { p: Profile; s: AppState }[], current: string, online: OnlineProfile[], account: string, max = MAX_PROFILES): LoginPlan {
  const cur = local.find(x => x.p.id === current);
  let link: string | null = null;
  const remove: string[] = [];
  if (cur && !cur.p.owner) {
    if (hasProgress(cur.s) || !online.length) link = cur.p.id;
    else remove.push(cur.p.id);
  }
  const here = new Set(local.map(x => x.p.id));
  const download = online.filter(o => o.owner === account && !here.has(o.id)).map(o => o.id);
  return { link, remove, download, mustPick: local.length - remove.length + download.length > max };
}
