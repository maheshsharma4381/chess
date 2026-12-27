// The student's side of live (spec 2026-12-27 login and coach, section 6): while the profile is in a class and the
// board is on screen and visible, each change is sent to the profile's own channel. Off the board, or hidden: nothing.
import { useEffect } from 'react';
import { useApp } from '../ctx.tsx';
import { useCloud } from './useCloud.ts';

export function useLive() {
  const { session, tick, me } = useApp();
  const { cloud, account, klass } = useCloud();
  const on = !!cloud && !!account && me.owner === account.id && !!klass;
  const id = me.id;
  useEffect(() => {
    if (!on) return;
    // Hidden covers Android's pause too: the app's web view is hidden when it goes to the background.
    const send = () => {
      const l = document.visibilityState === 'visible' ? session.liveState() : null;
      cloud.publishLive(l && { profileId: id, ...l });
    };
    document.addEventListener('visibilitychange', send);
    return () => { document.removeEventListener('visibilitychange', send); cloud.publishLive(null); };
  }, [on, cloud, session, id]);
  useEffect(() => {
    if (!on || document.visibilityState !== 'visible') return;
    const l = session.liveState();
    cloud.publishLive(l && { profileId: id, ...l });
  }, [on, cloud, session, id, tick]);
}
