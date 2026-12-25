// The finished games kept on the device for review: newest first, at most MAX_GAMES per profile.
import type { AppState, GameRecord } from './types.ts';

export const MAX_GAMES = 20;

export function addGame(s: AppState, r: GameRecord): void { s.games = [r, ...s.games].slice(0, MAX_GAMES); }

export const gameById = (s: AppState, id: string): GameRecord | undefined => s.games.find(g => g.id === id);

// The same fallback as data/store.ts: randomUUID is missing on plain http pages, such as the app opened on a phone over the LAN.
export const newGameId = (): string => typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);
