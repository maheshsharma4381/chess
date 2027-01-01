import { useEffect, useRef, useState } from 'react';
import { loadTheme, BASE_THEMES } from '../content/puzzles.ts';
import type { Puzzle } from '../play/session.ts';
import { useApp } from './ctx.tsx';

/** Load every puzzle theme and start a Puzzle Rush with what arrived. Themes that cannot load are left out. */
export function useOpenRush() {
  const { start } = useApp();
  const [busy, setBusy] = useState(false);
  const [missing, setMissing] = useState(false);
  const shown = useRef(true);
  useEffect(() => { shown.current = true; return () => { shown.current = false; }; }, []);
  const open = async () => {
    setBusy(true); setMissing(false);
    const got = await Promise.allSettled(BASE_THEMES.map(th => loadTheme(th)));
    const pool = got.flatMap(g => (g.status === 'fulfilled' ? g.value : [] as Puzzle[]));
    setBusy(false);
    // The files can arrive after the child has left this screen: then the board must not open.
    if (!shown.current) return;
    if (pool.length) start({ mode: 'rush', pool }); else setMissing(true);
  };
  return { open, busy, missing };
}
