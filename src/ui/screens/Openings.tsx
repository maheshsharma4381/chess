import { useEffect, useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import { searchOpenings, type Opening } from '../../content/openings.ts';
import { useApp } from '../ctx.tsx';
import { MiniBoard, Page } from '../bits.tsx';

/** Openings that have a written lesson (PRD 6.7): the lesson whose line starts with the opening's moves. */
import { LESSONS } from '../../core/lessons.ts';
export function lessonFor(moves: string[]): string | null {
  let best: string | null = null, len = 0;
  for (const l of Object.values(LESSONS)) {
    if (!l.line || l.stage !== 'opening') continue;
    const n = Math.min(l.line.length, moves.length);
    if (n >= 3 && l.line.slice(0, n).every((m, i) => m === moves[i]!.replace(/[+#]/g, '')) && n > len) { best = l.id; len = n; }
  }
  return best;
}

export function Openings() {
  const { tr, start } = useApp();
  const [q, setQ] = useState('');
  const [res, setRes] = useState<{ results: Opening[]; total: number }>({ results: [], total: 0 });
  const [pick, setPick] = useState<Opening | null>(null);
  const [ply, setPly] = useState(0);

  useEffect(() => {
    let live = true;
    const h = setTimeout(() => { void searchOpenings(q).then(r => live && setRes(r)); }, 150);
    return () => { live = false; clearTimeout(h); };
  }, [q]);

  const fen = useMemo(() => {
    const g = new Chess();
    for (const m of pick?.moves.slice(0, ply) ?? []) g.move(m);
    return g.fen();
  }, [pick, ply]);

  if (pick) {
    const n = pick.moves.length, lesson = lessonFor(pick.moves);
    const side = new Chess(fen).turn();
    return (
      <Page>
        <h1>{pick.name}</h1>
        <p className="tag">{pick.eco} · {pick.moves.map((m, i) => (i % 2 ? '' : `${i / 2 + 1}. `) + m).join(' ')}</p>
        <MiniBoard fen={fen} label={pick.moves.slice(0, ply).join(' ') || tr('ui.opStart')} />
        <div className="seg" role="group" aria-label={pick.name}>
          <button onClick={() => setPly(0)} disabled={!ply}>{tr('ui.opStart')}</button>
          <button onClick={() => setPly(p => p - 1)} disabled={!ply}>{tr('ui.opPrev')}</button>
          <button onClick={() => setPly(p => p + 1)} disabled={ply >= n}>{tr('ui.opNextMove')}</button>
          <button onClick={() => setPly(n)} disabled={ply >= n}>{tr('ui.opEnd')}</button>
        </div>
        <div className="row">
          {lesson && <button className="main" onClick={() => start({ mode: 'learn', id: lesson })}>{tr('ui.opLearn')}</button>}
          <button className={lesson ? '' : 'main'} onClick={() => start({ mode: 'free', fen, side })}>{tr('ui.opPlay')}</button>
          <button onClick={() => setPick(null)}>{tr('ui.back')}</button>
        </div>
      </Page>
    );
  }
  return (
    <Page>
      <h1>{tr('ui.op')}</h1>
      <p>{tr('ui.opN')}</p>
      <label htmlFor="opq">{tr('ui.opSearch')}</label>
      <input id="opq" type="search" value={q} placeholder={tr('ui.opPlaceholder')} autoComplete="off" lang="en" onChange={e => setQ(e.target.value)} />
      <div aria-live="polite">
        {q.trim() && !res.total && <p>{tr('ui.opNone')}</p>}
        {res.total > res.results.length && <p className="note">{tr('ui.opMore', { n: res.results.length })}</p>}
      </div>
      <ul className="list">
        {res.results.map(o => (
          <li key={o.eco + o.name + o.moves.length}>
            <button lang="en" onClick={() => { setPick(o); setPly(o.moves.length); }}>{o.name}<small>{o.eco} · {o.moves.length}</small></button>
          </li>
        ))}
      </ul>
    </Page>
  );
}
