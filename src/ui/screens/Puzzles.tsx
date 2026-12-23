import { THEMES } from '../../content/puzzles.ts';
import { useApp } from '../ctx.tsx';
import { useOpenPuzzle } from '../useOpenPuzzle.ts';
import { Page } from '../bits.tsx';

export function Puzzles() {
  const { s, tr } = useApp();
  const { open, busy, missing } = useOpenPuzzle();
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
