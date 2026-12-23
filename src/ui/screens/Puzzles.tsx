import { useState } from 'react';
import { THEMES, loadTheme, choosePuzzle } from '../../content/puzzles.ts';
import { useApp } from '../ctx.tsx';
import { Page } from '../bits.tsx';

export function Puzzles() {
  const { s, tr, start } = useApp();
  const [busy, setBusy] = useState<string | null>(null);
  const [missing, setMissing] = useState<string | null>(null);
  const open = async (theme: string) => {
    setBusy(theme); setMissing(null);
    try {
      const p = choosePuzzle(await loadTheme(theme), s.puzzles);
      if (p) return start({ mode: 'puzzle', puzzle: p });
      setMissing(theme);
    } catch { setMissing(theme); } finally { setBusy(null); }
  };
  return (
    <Page here="puzzles">
      <h1>{tr('ui.pz')}</h1>
      <p>{tr('ui.pzN')}</p>
      <p className="tag">{tr('ui.pzRating', { n: s.puzzles.rating })} · {tr('ui.pzSolved', { n: s.puzzles.solved })}</p>
      {missing && <p role="alert">{tr('ui.pzOffline')}</p>}
      <ul className="list">
        {THEMES.map(th => (
          <li key={th}><button onClick={() => void open(th)} aria-busy={busy === th} disabled={!!busy}>{tr('ui.pzThemes.' + th)}</button></li>
        ))}
      </ul>
    </Page>
  );
}
