// The student's side of live (spec 2026-12-27 login and coach, section 6): while the profile is in a class and the app
// is in front, it is present on the profile's own channel. On the board each change is sent; off the board only "in the
// app" (OFF_BOARD), never a board. Hidden (another app in front, the phone locked, Android's pause): nothing.
import { useEffect } from 'react';
import { useApp } from '../ctx.tsx';
import { useCloud } from './useCloud.ts';
import { OFF_BOARD } from '../../core/live.ts';

export function useLive() {
  const { session, tick, me, route } = useApp();
  const { cloud, account, klass } = useCloud();
  const on = !!cloud && !!account && me.owner === account.id && !!klass;
  const id = me.id;
  useEffect(() => {
    if (!on) return;
    // Hidden covers Android's pause too: the app's web view is hidden when it goes to the background.
    const send = () => {
      const l = document.visibilityState === 'visible' ? session.liveState() ?? OFF_BOARD : null;
      cloud.publishLive(l && { profileId: id, ...l });
    };
    document.addEventListener('visibilitychange', send);
    return () => { document.removeEventListener('visibilitychange', send); cloud.publishLive(null); };
  }, [on, cloud, session, id]);
  useEffect(() => {
    if (!on || document.visibilityState !== 'visible') return;
    cloud.publishLive({ profileId: id, ...(session.liveState() ?? OFF_BOARD) });
  }, [on, cloud, session, id, tick, route]);
}

/** Mounted once inside the app's providers, so live follows the learner across every screen. */
export function Live() { useLive(); return null; }
