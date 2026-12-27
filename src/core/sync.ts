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

/**
 * What to do when this device meets the online copy. `synced` is the online time this device last saw, so a newer
 * online time means another device wrote since. Only when both changed does the newer change win.
 */
export function decide(localUpdated: number | undefined, synced: number | undefined, onlineAt: number | null): 'push' | 'pull' | 'none' {
  if (onlineAt === null) return 'push';
  const local = localUpdated ?? 0;
  if (synced !== undefined && onlineAt === synced) return local > synced ? 'push' : 'none';
  const changedHere = synced === undefined ? local > 0 : local > synced;
  return changedHere && local > onlineAt ? 'push' : 'pull';
}

/** After `account` is deleted: its profiles stay on the phone as plain local ones; other accounts' marks stay. */
export function forget(list: Profile[], account: string): Profile[] {
  return list.map(p => { if (p.owner !== account) return p; const { owner: _, ...x } = p; return x; });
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
