// This phone's place in a live game with a friend: kept on this phone only, one for each profile, never saved online.
import { isKey } from '../../core/friendGame.ts';

/** `id` is empty until the server has answered: the same keys are then sent again, so a lost answer makes no second game. */
export interface SeatKey { id: string; key: string; invite: string; mute?: boolean }
const name = (profile: string) => 'friend-seat:' + profile;
/** sessionStorage: the key from an opened link (#play=…), until it is used. */
export const PLAY = 'play-key';

export function readSeat(profile: string): SeatKey | null {
  try { const x = JSON.parse(localStorage.getItem(name(profile)) ?? 'null') as SeatKey | null; return x && isKey(x.key) ? x : null; } catch { return null; }
}
export function keepSeat(profile: string, x: SeatKey | null): void {
  try { if (x) localStorage.setItem(name(profile), JSON.stringify(x)); else localStorage.removeItem(name(profile)); } catch { /* storage is blocked: the game lasts as long as the page */ }
}
