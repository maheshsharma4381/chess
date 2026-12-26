// Galti ki copy (spec 2026-12-27, section 8): every saved mistake, when the coach asks it again, and practice for today's.
import { useState } from 'react';
import type { GamePhase } from '../../core/types.ts';
import { notebookRows } from '../../core/notebook.ts';
import { due, today } from '../../core/srs.ts';
import { useApp } from '../ctx.tsx';
import { MiniBoard, Page } from '../bits.tsx';

const PARTS: GamePhase[] = ['opening', 'middlegame', 'endgame'];

export function Notebook() {
  const { s, tr, start } = useApp();
  const [part, setPart] = useState<GamePhase | null>(null);
  const d = today(), rows = notebookRows(s, d), shown = part ? rows.filter(r => r.part === part) : rows;
  const now = due(s, d);
  return (
    <Page here="notebook">
      <h1>{tr('ui.nb.title')}</h1>
      <p className="lead">{tr('ui.nb.lead')}</p>
      <div className="chips" role="group" aria-label={tr('ui.nb.parts')}>
        {[null, ...PARTS].map(p => (
          <button key={p ?? 'all'} aria-pressed={part === p} onClick={() => setPart(p)}>{tr('ui.nb.' + (p ?? 'all'))}</button>
        ))}
      </div>
      <button className="main wide" disabled={!now.length} onClick={() => start({ mode: 'fix', fen: now[0]!.fen })}>
        {now.length ? tr('ui.nb.go', { n: now.length }) : tr('ui.nb.none')}
      </button>
      {!rows.length ? <p>{tr('ui.nb.empty')}</p> : !shown.length ? <p>{tr('ui.nb.partEmpty')}</p> :
        <ul className="nb-list">
          {shown.map((r, i) => {
            const text = tr('ui.cls.you', { played: r.played, best: r.best });
            return (
              <li key={i} className="card">
                <MiniBoard fen={r.fen} side={r.fen.split(' ')[1] === 'b' ? 'b' : 'w'} label={text}
                  arrows={[[r.playedSq[0], r.playedSq[1], 'var(--coral)'], [r.bestSq[0], r.bestSq[1], 'var(--teal)']]} />
                <div>
                  <p>{text}</p>
                  {r.due ? <span className="tag now">{tr('ui.nb.today')}</span>
                    : <><span className="tag later">{tr('ui.nb.inDays', { n: r.inDays })}</span> <small>{tr('ui.nb.box', { n: r.box })}</small></>}
                </div>
              </li>
            );
          })}
        </ul>}
      {!!s.kept && <p className="kept">{tr('ui.nb.kept', { n: s.kept })}</p>}
    </Page>
  );
}
