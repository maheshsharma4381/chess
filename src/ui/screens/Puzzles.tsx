import { BASE_THEMES, DEEP_THEMES, type Theme } from '../../content/puzzles.ts';
import { useApp } from '../ctx.tsx';
import { useOpenPuzzle } from '../useOpenPuzzle.ts';
import { useOpenRush } from '../useOpenRush.ts';
import { Page } from '../bits.tsx';

export function Puzzles() {
  const { s, tr } = useApp();
  const { open, busy, missing } = useOpenPuzzle();
  const rush = useOpenRush();
  const list = (themes: readonly Theme[]) => (
    <ul className="list">
      {themes.map(th => <li key={th}><button onClick={() => void open(th)} aria-busy={busy === th} disabled={!!busy}>{tr('ui.pzThemes.' + th)}</button></li>)}
    </ul>
  );
  return (
    <Page here="puzzles">
      <h1>{tr('ui.pz')}</h1>
      {/* Puzzle Rush is the one main thing here: a race against the clock, then the themes to practise one by one. */}
      <section className="card rush-card" aria-labelledby="rush-h">
        <h2 id="rush-h"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2L4 14h7l-1 8 9-12h-7z" /></svg>{tr('ui.rush.title')}</h2>
        <p>{tr('ui.rush.lead')}</p>
        {s.rush.runs > 0 && <p className="tag">{tr('ui.rush.best', { n: s.rush.best })}</p>}
        {rush.missing && <p role="alert">{tr('ui.rush.offline')}</p>}
        <button className="main wide" onClick={() => void rush.open()} aria-busy={rush.busy} disabled={rush.busy}>{tr('ui.rush.go')}</button>
      </section>
      <p>{tr('ui.pzN')}</p>
      <p className="tag">{tr('ui.pzRating', { n: s.puzzles.rating })} · {tr('ui.pzSolved', { n: s.puzzles.solved })}</p>
      {missing && <p role="alert">{tr('ui.pzOffline')}</p>}
      {list(BASE_THEMES)}
      <h2>{tr('ui.pzDeep')}</h2>
      <p>{tr('ui.pzDeepN')}</p>
      {list(DEEP_THEMES)}
    </Page>
  );
}
