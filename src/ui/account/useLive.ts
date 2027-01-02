// The student's side of live (spec 2026-12-27 login and coach, section 6): while the profile is in a class and the app
// is in front, it is present on the profile's own channel. On the board each change is sent; off the board only "in the
// app" (OFF_BOARD), never a board. Hidden (another app in front, the phone locked, Android's pause): nothing.
import { useEffect } from 'react';
import { useApp } from '../ctx.tsx';
import { useCloud } from './useCloud.ts';
import { OFF_BOARD } from '../../core/live.ts';
import { readSeat } from '../friend/seat.ts';

export function useLive() {
  const { session, tick, me, route } = useApp();
  const { cloud, account, klass } = useCloud();
  const on = !!cloud && !!account && me.owner === account.id && !!klass;
  const id = me.id;
  // A live game with a friend: only that it is one. The friend did not agree to be watched.
  const now = () => session.liveState() ?? (route === 'friend' && readSeat(id)?.id ? { ...OFF_BOARD, activity: 'friend', friend: true } : OFF_BOARD);
  useEffect(() => {
    if (!on) return;
    // Hidden covers Android's pause too: the app's web view is hidden when it goes to the background.
    const send = () => {
      const l = document.visibilityState === 'visible' ? now() : null;
      cloud.publishLive(l && { profileId: id, ...l });
    };
    document.addEventListener('visibilitychange', send);
    return () => { document.removeEventListener('visibilitychange', send); cloud.publishLive(null); };
  }, [on, cloud, session, id, route]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!on || document.visibilityState !== 'visible') return;
    cloud.publishLive({ profileId: id, ...now() });
  }, [on, cloud, session, id, tick, route]);
}

/** Mounted once inside the app's providers, so live follows the learner across every screen. */
export function Live() { useLive(); return null; }
