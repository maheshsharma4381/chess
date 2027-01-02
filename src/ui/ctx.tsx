import { createContext, useContext, type MutableRefObject } from 'react';
import type { AppState, Lang } from '../core/types.ts';
import type { Listener, Voice } from '../voice/voice.ts';
import type { Engine } from '../engine/engine.ts';
import type { Options, Result, Session } from '../play/session.ts';
import type { Tab } from './nav.ts';
import type { View } from './review/coach.ts';
import type { Avatar, Profile, ProfileList } from '../data/store.ts';

export type Route = 'welcome' | 'home' | 'learn' | 'play' | 'puzzles' | 'profile' | 'board' | 'result' | 'prefs' | 'licences' | 'privacy' | 'openings' | 'review' | 'notebook' | 'wrap' | 'games' | 'cards' | 'login' | 'account' | 'class-menu' | 'join' | 'class-new' | 'coach-class' | 'coach-student' | 'live' | 'ladder' | 'ladder-coach' | 'trial' | 'friend';

export interface Ctx {
  s: AppState;
  /** Change state (optional), save it and re-render. `quiet` is for housekeeping the user did not do (the day's
   * class roll, homework baselines): it is saved but does not count as a change, so an old copy never looks new. */
  update(f?: (s: AppState) => void, quiet?: boolean): void;
  lang: Lang;
  tr(path: string, v?: Record<string, string | number | undefined>): string;
  voice: Voice;
  listener: Listener;
  /** The same engine the Session uses. */
  engine: Engine;
  voiceOk: boolean;
  micOk: boolean;
  route: Route;
  go(r: Route): void;
  /** Does what Android back does. */
  back(): void;
  /** The tab the board was opened from. */
  origin: Tab;
  profiles: ProfileList;
  /** The current profile. */
  me: Profile;
  /** Make a profile and switch to it; its welcome flow follows. Nothing happens at MAX_PROFILES. */
  addProfile(): Promise<void>;
  /** Set only on the welcome flow of a profile added while others exist: delete it and go back to the previous one. */
  cancelAdd: (() => Promise<void>) | null;
  switchProfile(id: string): Promise<void>;
  editProfile(id: string, name: string, avatar: Avatar): void;
  deleteProfile(id: string): Promise<void>;
  session: Session;
  start(o: Options): void;
  result: Result | null;
  /** Bumped on every session change, so the board re-renders. */
  tick: number;
  /** The coach of the ladder on the 'ladder-coach' screen, and opening one. */
  coachN: number;
  openCoach(n: number): void;
  erase(): Promise<void>;
  /** The game on the review screen. */
  reviewId: string | null;
  openReview(id: string, from: 'result' | 'profile' | 'friend'): void;
  /** Where the review was when "try it yourself" left it; cleared when a review is opened afresh. */
  reviewView: MutableRefObject<View | null>;
  /** The current profile, held for work that outlasts a screen: `save` does nothing once another profile is open. */
  pin(): { same(): boolean; save(): void };
}

export const AppCtx = createContext<Ctx | null>(null);
export function useApp(): Ctx {
  const c = useContext(AppCtx);
  if (!c) throw new Error('useApp outside AppCtx');
  return c;
}
