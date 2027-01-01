// The moves of a game and the two players beside the board: one list, a strip on a phone and a table on a computer (look.css).
import { useEffect, useRef, type ReactNode } from 'react';
import type { Move } from 'chess.js';
import type { Color } from '../../core/types.ts';
import { useApp } from '../ctx.tsx';

const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const other = (c: Color): Color => c === 'w' ? 'b' : 'w';

/** `at` is how many half-moves are on the board; picking a move shows the board after it. */
export function MoveStrip({ moves, at, onPick }: { moves: Move[]; at: number; onPick(ply: number): void }) {
  const { tr } = useApp();
  const ref = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const l = ref.current, n = l?.querySelector<HTMLElement>('.now');
    if (!l) return;
    if (!n) { l.scrollLeft = 0; l.scrollTop = 0; return; }
    l.scrollLeft = n.offsetLeft - l.clientWidth / 2; l.scrollTop = n.offsetTop - l.clientHeight / 2;
  }, [at, moves.length]);
  // A game that starts with Black to move leaves White's place empty.
  const first = moves[0]?.color === 'b' ? 1 : 0, n0 = Number(moves[0]?.before.split(' ')[5] ?? 1);
  const cell = (i: number) => moves[i] ? <button type="button" className={i + 1 === at ? 'now' : undefined} aria-current={i + 1 === at ? 'true' : undefined} onClick={() => onPick(i + 1)}>{moves[i].san}</button> : <b />;
  const rows = Array.from({ length: Math.ceil((moves.length + first) / 2) }, (_, r) => r);
  return (
    <ol className="strip" ref={ref} aria-label={tr('ui.game.moves')}>
      {!moves.length && <li className="none">{tr('ui.game.none')}</li>}
      {rows.map(r => <li key={r}><span>{n0 + r}.</span>{cell(r * 2 - first)}{cell(r * 2 + 1 - first)}</li>)}
    </ol>
  );
}

/** One player's row: picture, name, what they have captured, by how much they are ahead, and the clock. */
export function PlayerRow({ name, picture, colour, moves, sub, clock, low, turn, say, pos }: {
  name: string; picture: ReactNode; colour: Color; moves: Move[]; sub?: string; clock?: string; low?: boolean; turn?: boolean; say?: string; pos: 'foe' | 'own';
}) {
  const { tr } = useApp();
  const got = moves.filter(m => m.color === colour && m.captured).map(m => m.captured!).sort((a, b) => VALUE[a]! - VALUE[b]!);
  const sum = (c: Color) => moves.filter(m => m.color === c).reduce((a, m) => a + (m.captured ? VALUE[m.captured]! : 0) + (m.promotion ? VALUE[m.promotion]! - 1 : 0), 0);
  const up = sum(colour) - sum(other(colour));
  return (
    <div className={'pl ' + pos + (turn ? ' turn' : '')}>
      {picture}
      <span className="nm"><b>{name}</b>
        {got.length || up > 0 ? <small role="img" aria-label={tr('ui.game.took', { list: got.map(p => tr('ui.pieces.' + p)).join(', ') })}>
          {got.map((p, i) => <i key={i} className={other(colour) + p + (i && got[i - 1] !== p ? ' gap' : '')} />)}{up > 0 && <q>+{up}</q>}
        </small> : sub && <small>{sub}</small>}
      </span>
      {say && <em className="say-pop" role="status">{say}</em>}
      {clock && <time className={'clock' + (low ? ' low' : '')}>{clock}</time>}
    </div>
  );
}

const PATHS = {
  exit: 'M15 5l-7 7 7 7', hint: 'M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9c.6.5.9 1.2.9 2.1h5.2c0-.9.3-1.6.9-2.1A6 6 0 0012 3z', undo: 'M8 5L4 9l4 4M4 9h10a6 6 0 010 12h-3',
  mic: 'M12 3a3 3 0 00-3 3v5a3 3 0 006 0V6a3 3 0 00-3-3zM5.5 11a6.5 6.5 0 0013 0M12 17.5V21', type: 'M4 20h4L19 9l-4-4L4 16z', prev: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7',
  opt: 'M4 6h16M4 12h16M4 18h16', msg: 'M4 5h16v11H10l-5 4v-4H4z', skip: 'M5 5l8 7-8 7zM17 5v14', flag: 'M6 21V4h12l-3 4 3 4H6', draw: 'M5 9h14M5 15h14'
};
export const Ico = ({ n }: { n: keyof typeof PATHS }) => <svg className="ico" viewBox="0 0 24 24" aria-hidden="true"><path d={PATHS[n]} /></svg>;
