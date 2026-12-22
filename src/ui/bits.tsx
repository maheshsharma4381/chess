import type { ReactNode } from 'react';
import { useApp, type Route } from './ctx.tsx';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';
export const START_FEN = START;

export type Arrow = [from: string, to: string, colour: string];

/** A small board, only for looking at (home, results). */
export function MiniBoard({ fen = START, side = 'w', arrows = [], label }: { fen?: string; side?: 'w' | 'b'; arrows?: Arrow[]; label?: string }) {
  const cells = [...(fen.split(' ')[0] ?? '').replace(/\//g, '').replace(/\d/g, d => ' '.repeat(Number(d)))];
  if (side === 'b') cells.reverse();
  const at = (s: string): [number, number] => {
    const x = s.charCodeAt(0) - 97, y = 8 - Number(s[1]);
    return side === 'w' ? [x + 0.5, y + 0.5] : [7.5 - x, 7.5 - y];
  };
  return (
    <div className="mini" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {cells.map((p, i) => (
        <b key={i} className={(i + (i >> 3)) % 2 ? 'd' : ''}>{p !== ' ' && <i className={(p < 'a' ? 'w' : 'b') + p.toLowerCase()} />}</b>
      ))}
      <svg viewBox="0 0 8 8">{arrows.map(([f, t, c], k) => <ArrowShape key={k} from={at(f)} to={at(t)} colour={c} />)}</svg>
    </div>
  );
}

export function ArrowShape({ from: [x, y], to: [X, Y], colour, width = 0.2, head = 0.27 }: { from: [number, number]; to: [number, number]; colour: string; width?: number; head?: number }) {
  const l = Math.hypot(X - x, Y - y) || 1, u = (X - x) / l, v = (Y - y) / l, p = X - u * 0.4, q = Y - v * 0.4;
  return (
    <g fill={colour} stroke={colour} opacity={0.9}>
      <line x1={x} y1={y} x2={p} y2={q} strokeWidth={width} />
      <path stroke="none" d={`M${X} ${Y}L${p - v * head} ${q + u * head}L${p + v * head} ${q - u * head}z`} />
    </g>
  );
}

export function Stars({ n, label }: { n: number; label: string }) {
  return (
    <span className="stars" role="img" aria-label={label}>
      {[1, 2, 3].map(i => (
        <svg key={i} viewBox="0 0 24 24" className={i <= n ? 'on' : ''} aria-hidden="true"><path d="M12 2l3 6.6 7 .8-5.2 4.8 1.4 7L12 17.7 5.8 21.2l1.4-7L2 9.4l7-.8z" /></svg>
      ))}
    </span>
  );
}

export function Top({ here }: { here?: Route }) {
  const { tr, go } = useApp();
  return (
    <header className="top">
      <button className="brand" onClick={() => go('home')}><i className="wn" aria-hidden="true" />{tr('ui.name')}</button>
      <nav>
        {(['progress', 'prefs'] as const).map(v => (
          <button key={v} onClick={() => go(v)} aria-current={here === v ? 'page' : undefined}>{tr('ui.' + v)}</button>
        ))}
      </nav>
    </header>
  );
}

export function Page({ here, children }: { here?: Route; children: ReactNode }) {
  return <><Top here={here} /><main id="main" className="page">{children}</main></>;
}

import { Chess } from 'chess.js';
import { LESSONS } from '../core/lessons.ts';
/** The position a lesson card shows: its start position, or the opening line played up to previewPly. */
export function lessonFen(id: string): string {
  const l = LESSONS[id];
  if (!l) return START;
  if (l.fen) return l.fen;
  const g = new Chess();
  for (const m of (l.line ?? []).slice(0, l.previewPly ?? 0)) g.move(m);
  return g.fen();
}
