import type { ReactNode } from 'react';
import { useApp, type Route } from './ctx.tsx';
import { TABS, tabOf, type Tab } from './nav.ts';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';
export const START_FEN = START;

export type Arrow = [from: string, to: string, colour: string];

/** A small board, only for looking at (home, results, openings). */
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

/** Tab icons, drawn for this app: stroke only, 24×24. */
const ICONS: Record<Tab, string> = {
  home: 'M3 11l9-7 9 7M5.5 9.5V20h13V9.5M10 20v-5h4v5',
  learn: 'M12 6.5C10 5 7 4.5 3 5v13c4-.5 7 0 9 1.5 2-1.5 5-2 9-1.5V5c-4-.5-7 0-9 1.5zM12 6.5v13',
  play: 'M12 3a3 3 0 100 6 3 3 0 000-6zM9 11h6M10 11c0 3-1 5-3 7h10c-2-2-3-4-3-7M6 21h12',
  puzzles: 'M4 8h4a2.5 2.5 0 115 0h4v4a2.5 2.5 0 110 5v3H4v-4a2.5 2.5 0 100-5z',
  profile: 'M12 4a4 4 0 100 8 4 4 0 000-8zM4.5 20c1-4 4-5.5 7.5-5.5s6.5 1.5 7.5 5.5'
};

/** The bottom tab bar, on every screen but the board. */
export function Tabs({ here }: { here: Tab | null }) {
  const { tr, go } = useApp();
  return (
    <nav className="tabs" aria-label={tr('ui.nav')}>
      {TABS.map(v => (
        <button key={v} onClick={() => go(v)} aria-current={here === v ? 'page' : undefined}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[v]} /></svg>
          {tr('ui.tabs.' + v)}
        </button>
      ))}
    </nav>
  );
}

/** A page with a back button (when it is not a tab itself) and the tab bar. */
export function Page({ here, onBack, children }: { here: Route; onBack?: () => void; children: ReactNode }) {
  const { tr, back } = useApp();
  const tab = tabOf(here);
  return (
    <>
      {tab !== here && <button className="backb" onClick={onBack ?? back}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>{tr('ui.back')}
      </button>}
      <main id="main" className="page">{children}</main>
      <Tabs here={tab} />
    </>
  );
}

/** A row of choices, one of them pressed. */
export function Seg<T>({ value, values, labels, label, onPick }: { value: T; values: T[]; labels: string[]; label: string; onPick(v: T): void }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {values.map((v, i) => <button key={String(v)} aria-pressed={value === v} onClick={() => onPick(v)}>{labels[i]}</button>)}
    </div>
  );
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
