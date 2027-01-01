import type { ReactNode } from 'react';
import { useApp, type Route } from './ctx.tsx';
import { TABS, tabOf, type Tab } from './nav.ts';
import type { Avatar as Look, AvatarColour } from '../data/store.ts';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';
export const START_FEN = START;

export type Arrow = [from: string, to: string, colour: string];

/** A small board, only for looking at (home, results, openings). */
export function MiniBoard({ fen = START, side = 'w', arrows = [], label, lit = [], badge }: {
  fen?: string; side?: 'w' | 'b'; arrows?: Arrow[]; label?: string;
  /** Squares to light up, and a mark to pin on the corner of one. */
  lit?: string[]; badge?: { sq: string; mark: string; text: string };
}) {
  const cells = [...(fen.split(' ')[0] ?? '').replace(/\//g, '').replace(/\d/g, d => ' '.repeat(Number(d)))];
  if (side === 'b') cells.reverse();
  const at = (s: string): [number, number] => {
    const x = s.charCodeAt(0) - 97, y = 8 - Number(s[1]);
    return side === 'w' ? [x + 0.5, y + 0.5] : [7.5 - x, 7.5 - y];
  };
  const on = new Set(lit.map(s => { const [x, y] = at(s); return Math.floor(y) * 8 + Math.floor(x); }));
  const pin = badge && at(badge.sq);
  return (
    <div className="mini" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {cells.map((p, i) => (
        <b key={i} className={((i + (i >> 3)) % 2 ? 'd' : '') + (on.has(i) ? ' lit' : '')}>{p !== ' ' && <i className={(p < 'a' ? 'w' : 'b') + p.toLowerCase()} />}</b>
      ))}
      <svg viewBox="0 0 8 8">{arrows.map(([f, t, c], k) => <ArrowShape key={k} from={at(f)} to={at(t)} colour={c} />)}</svg>
      {badge && pin && <span className="pin" data-mark={badge.mark} style={{ left: `min(calc(${(pin[0] + 0.5) * 12.5}% - 17px), calc(100% - 27px))`, top: `max(1px, calc(${(pin[1] - 0.5) * 12.5}% - 9px))` }}><span className="mark">{badge.text}</span></span>}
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

const PIECES: Look['piece'][] = ['k', 'q', 'r', 'b', 'n', 'p'];
const COLOURS: AvatarColour[] = ['gold', 'red', 'green', 'blue', 'purple', 'pink'];

/** A child's picture: a piece on a coloured circle. */
export function Avatar({ a, size = 48 }: { a: Look; size?: number }) {
  return <span className="av" data-c={a.colour} style={{ width: size, height: size }} aria-hidden="true"><i className={'w' + a.piece} /></span>;
}

export function AvatarPicker({ value, onPick }: { value: Look; onPick(a: Look): void }) {
  const { tr } = useApp();
  return (
    <div className="avpick">
      <div role="group" aria-label={tr('ui.avPiece')}>
        {PIECES.map(p => (
          <button type="button" key={p} aria-label={tr('ui.pieces.' + p)} aria-pressed={value.piece === p} onClick={() => onPick({ ...value, piece: p })}>
            <Avatar a={{ ...value, piece: p }} size={40} />
          </button>
        ))}
      </div>
      <div role="group" aria-label={tr('ui.avColour')}>
        {COLOURS.map(c => (
          <button type="button" key={c} aria-label={tr('ui.colours.' + c)} aria-pressed={value.colour === c} onClick={() => onPick({ ...value, colour: c })}>
            <span className="av" data-c={c} aria-hidden="true" />
          </button>
        ))}
      </div>
    </div>
  );
}

const BADGE_PIECE: Record<string, string> = {
  firstLesson: 'wp', basics: 'wn', opening: 'wb', middlegame: 'wr', endgame: 'wk', firstWin: 'wq', beatMedium: 'bn',
  beatHard: 'br', beatFull: 'bk', puzzles10: 'bb', puzzles100: 'bq', streak7: 'bp', fixed10: 'wn', rush10: 'wb', rush20: 'bn',
  boss_basics: 'wq', boss_opening: 'wn', boss_middlegame: 'wr', boss_endgame: 'wk'
};

/** A medal drawn for this app, with a piece on it; dimmed until it is earned. */
export function BadgeIcon({ id, earned }: { id: string; earned: boolean }) {
  return (
    <span className={'medal' + (earned ? '' : ' off')} aria-hidden="true">
      <svg viewBox="0 0 48 56">
        <path d="M10 0h12l8 22H18z" fill="#c23428" /><path d="M38 0H26l-8 22h12z" fill="#8f2119" />
        <circle cx="24" cy="36" r="19" fill="#f2b41a" /><circle cx="24" cy="36" r="15" fill="#e2c08f" stroke="#8d5a3a" strokeWidth="1.5" />
      </svg>
      <i className={BADGE_PIECE[id] ?? 'wp'} />
    </span>
  );
}

/** Tab icons, drawn for this app: stroke only, 24×24. */
const ICONS: Record<Tab, string> = {
  home: 'M3 11l9-7 9 7M5.5 9.5V20h13V9.5M10 20v-5h4v5',
  learn: 'M12 6.5C10 5 7 4.5 3 5v13c4-.5 7 0 9 1.5 2-1.5 5-2 9-1.5V5c-4-.5-7 0-9 1.5zM12 6.5v13',
  play: 'M12 3a3 3 0 100 6 3 3 0 000-6zM9 11h6M10 11c0 3-1 5-3 7h10c-2-2-3-4-3-7M6 21h12',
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
  const { tr, back, s } = useApp();
  const tab = tabOf(here);
  return (
    <>
      {tab !== here && <button className="backb" onClick={onBack ?? back}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>{tr('ui.back')}
      </button>}
      <main id="main" className="page">{children}</main>
      {/* Before the profile is set up (a login or an invite from the Welcome), the tabs would lead nowhere. */}
      {s.ready && <Tabs here={tab} />}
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
