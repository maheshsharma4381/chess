import { useEffect, useRef, useState } from 'react';
import { loadTheme, choosePuzzle } from '../content/puzzles.ts';
import { useApp } from './ctx.tsx';

/** Load a theme and open one of its puzzles. `busy` and `missing` name the theme being loaded, or that could not be. */
export function useOpenPuzzle() {
  const { s, start } = useApp();
  const [busy, setBusy] = useState<string | null>(null);
  const [missing, setMissing] = useState<string | null>(null);
  const shown = useRef(true);
  useEffect(() => { shown.current = true; return () => { shown.current = false; }; }, []);
  const open = async (theme: string) => {
    setBusy(theme); setMissing(null);
    try {
      const p = choosePuzzle(await loadTheme(theme), s.puzzles);
      // The file can arrive after the child has left this screen: then the board must not open.
      if (!shown.current) return;
      if (p) start({ mode: 'puzzle', puzzle: p }); else setMissing(theme);
    } catch { setMissing(theme); } finally { setBusy(null); }
  };
  return { open, busy, missing };
}
