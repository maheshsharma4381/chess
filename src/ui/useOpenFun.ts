// Starts the games of खेल का मैदान (spec 2026-12-27 fun games). Free capture and the middlegame boss load puzzle files first.
import { useEffect, useRef, useState } from 'react';
import { loadTheme } from '../content/puzzles.ts';
import type { Puzzle } from '../play/session.ts';
import type { Stage } from '../core/types.ts';
import type { Hero } from '../core/fun/stars.ts';
import { capturePool } from '../core/fun/capture.ts';
import { useApp } from './ctx.tsx';

const BOSS_THEMES = ['fork', 'pin', 'discoveredAttack'];

export function useOpenFun() {
  const { start } = useApp();
  const [busy, setBusy] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  const shown = useRef(true);
  useEffect(() => { shown.current = true; return () => { shown.current = false; }; }, []);

  /** Load the files, then start, unless the learner has left this screen meanwhile. */
  const loading = async (key: string, load: () => Promise<Puzzle[] | null>, go: (pool: Puzzle[]) => void) => {
    setBusy(key); setMissing(false);
    let pool: Puzzle[] | null = null;
    try { pool = await load(); } catch { pool = null; }
    if (!shown.current) return;
    setBusy(null);
    if (pool && pool.length) go(pool); else setMissing(true);
  };

  return {
    busy, missing,
    stars: (piece: Hero, n: number) => start({ mode: 'mini', mini: { game: 'stars', piece, n }, from: 'games' }),
    pawns: (level: 1 | 2 | 3) => start({ mode: 'mini', mini: { game: 'pawns', level }, from: 'games' }),
    king: () => start({ mode: 'mini', mini: { game: 'king', seed: Math.floor(Math.random() * 1e9) }, from: 'games' }),
    capture: () => loading('capture', async () => capturePool(await loadTheme('hangingPiece')),
      pool => start({ mode: 'mini', mini: { game: 'capture' }, pool, from: 'games' })),
    boss: (stage: Stage) => {
      if (stage !== 'middlegame') return start({ mode: 'mini', mini: { game: 'boss', stage }, from: 'games' });
      // One puzzle from each theme, rated 1000 to 1300; a theme that will not load means no boss today.
      return loading('boss', async () => {
        const sets = await Promise.all(BOSS_THEMES.map(th => loadTheme(th)));
        const pick = sets.map(list => {
          const ok = list.filter(p => p.rating >= 1000 && p.rating <= 1300);
          return ok[Math.floor(Math.random() * ok.length)];
        });
        return pick.every(Boolean) ? pick as Puzzle[] : null;
      }, pool => start({ mode: 'mini', mini: { game: 'boss', stage }, pool, from: 'games' }));
    }
  };
}
