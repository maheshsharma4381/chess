// The four tabs, and where "back" goes from each screen (Android back, Escape and the back buttons).
import type { Route } from './ctx.tsx';
import type { Profile } from '../data/store.ts';

export type Tab = 'home' | 'learn' | 'play' | 'profile';
export const TABS: Tab[] = ['home', 'learn', 'play', 'profile'];

const PARENT: Partial<Record<Route, Tab>> = { openings: 'learn', games: 'learn', cards: 'learn', puzzles: 'play', ladder: 'play', 'ladder-coach': 'play', trial: 'play', friend: 'play', notebook: 'profile', wrap: 'home', prefs: 'profile', licences: 'profile', privacy: 'profile', login: 'profile', account: 'profile', 'class-menu': 'profile', join: 'profile', 'class-new': 'profile', 'coach-class': 'profile', 'coach-student': 'profile', live: 'profile' };
/** The tab to light up; null on the board, the result, the game review and the welcome flow. */
export const tabOf = (r: Route): Tab | null => (TABS as Route[]).includes(r) ? r as Tab : PARENT[r] ?? null;

const UP: Partial<Record<Route, Route>> = { openings: 'learn', games: 'learn', cards: 'games', puzzles: 'play', ladder: 'play', 'ladder-coach': 'ladder', trial: 'play', friend: 'play', notebook: 'profile', prefs: 'profile', licences: 'prefs', privacy: 'prefs', login: 'profile', account: 'profile', 'class-menu': 'profile', join: 'profile', 'class-new': 'class-menu', 'coach-class': 'profile', 'coach-student': 'coach-class', live: 'coach-class' };
/**
 * null means there is nowhere to go back to: leave the app. `origin` is the tab the board was opened from,
 * `from` the screen the game review was opened from.
 */
export function backFrom(r: Route, origin: Tab, from: Route = 'home'): Route | null {
  if (r === 'home' || r === 'welcome') return null;
  if (r === 'review') return from;
  return r === 'board' ? origin : UP[r] ?? 'home';
}

/** Which profile to be on after `deleted` goes; null when none is left, so a new one must go through the welcome flow. */
export const afterDelete = (list: Profile[], deleted: string, current: string): string | null =>
  deleted !== current ? current : list.find(p => p.id !== deleted)?.id ?? null;
