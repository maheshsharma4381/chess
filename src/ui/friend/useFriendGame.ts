// Keeps one live game with a friend in step with the server: asks when the live line says so, every 10 seconds as a sign of
// life, and every 3 seconds while the line is down. A move not yet taken by the server is kept and sent again.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Cloud } from '../../cloud/Cloud.ts';
import type { Act, FriendView } from '../../core/friendGame.ts';

type Pending = Extract<Act, { do: 'move' }>;
export interface FriendLink { view: FriendView | null; got: number; moves: string[]; sending: boolean; net: boolean; gone: boolean; send(a: Act): Promise<boolean>; ask(): void }

export function useFriendGame(cloud: Cloud, id: string, key: string): FriendLink {
  const [view, setView] = useState<FriendView | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [net, setNet] = useState(true), [gone, setGone] = useState(false);
  const last = useRef<FriendView | null>(null), got = useRef(0), wait = useRef<Pending | null>(null), line = useRef(false);
  const open = useRef(true);

  const send = useCallback(async (a: Act): Promise<boolean> => {
    if (a.do === 'move') { wait.current = a; setPending(a); }
    try {
      const v = await cloud.friendAct(id, key, a);
      if (!open.current) return true;
      setNet(true);
      if (last.current && v.at < last.current.at) return true; // a slow answer, older than the one shown
      last.current = v; got.current = performance.now();
      const p = wait.current;
      if (p && (v.state !== 'playing' || v.round !== p.round || v.moves.length > p.n)) { wait.current = null; setPending(null); }
      setView(v);
      return true;
    } catch (e) {
      if (!open.current) return false;
      const why = (e as Error).message;
      if (why === 'gone') setGone(true);
      else if (why === 'denied') { wait.current = null; setPending(null); }
      else setNet(false);
      return false;
    }
  }, [cloud, id, key]);

  const ask = useRef<() => void>(() => {});
  useEffect(() => {
    open.current = true;
    let timer: ReturnType<typeof setTimeout> | undefined, busy = false, again = false;
    const beat = async () => {
      clearTimeout(timer);
      if (document.visibilityState !== 'visible') return; // another app in front: the friend sees that this player is away
      if (busy) { again = true; return; }
      busy = true;
      const ok = await send(wait.current ?? { do: 'here' });
      busy = false;
      if (!open.current) return;
      if (again) { again = false; void beat(); return; }
      if (last.current?.state === 'closed') return;
      timer = setTimeout(() => void beat(), ok && line.current && !wait.current ? 10_000 : 3000);
    };
    ask.current = () => void beat();
    const seen = () => { if (document.visibilityState === 'visible') void beat(); };
    const off = cloud.friendWatch(id, () => void beat(), x => { line.current = x; });
    document.addEventListener('visibilitychange', seen); addEventListener('online', seen);
    void beat();
    return () => { open.current = false; clearTimeout(timer); off(); document.removeEventListener('visibilitychange', seen); removeEventListener('online', seen); };
  }, [cloud, id, send]);

  const shown = view && pending && view.state === 'playing' && view.round === pending.round && view.moves.length === pending.n ? [...view.moves, pending.uci] : view?.moves ?? [];
  return { view, got: got.current, moves: shown, sending: !!pending, net, gone, send, ask: useCallback(() => ask.current(), []) };
}
