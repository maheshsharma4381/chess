// White's winning chance after each position, drawn for this app. A tap jumps there; the keyboard uses the move list.
import type { MouseEvent } from 'react';
import { useApp } from '../ctx.tsx';

const WIDTH = 300, HEIGHT = 100, EDGE = 6;

/** `wins[i]` is White's chance 0..100 in position i; undefined until it is analysed. */
export function EvalGraph({ wins, at, onPick }: { wins: (number | undefined)[]; at: number; onPick(at: number): void }) {
  const { tr } = useApp();
  const last = Math.max(1, wins.length - 1);
  const x = (i: number) => EDGE + (WIDTH - 2 * EDGE) * i / last;
  const y = (w: number) => HEIGHT - EDGE - (HEIGHT - 2 * EDGE) * w / 100;
  const points = wins.flatMap((w, i) => (w === undefined ? [] : [`${x(i).toFixed(1)},${y(w).toFixed(1)}`])).join(' ');
  const pick = (e: MouseEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - box.left) / box.width * WIDTH - EDGE) / (WIDTH - 2 * EDGE) * last);
    onPick(Math.max(0, Math.min(wins.length - 1, i)));
  };
  const here = wins[at];
  return (
    <div className="evalgraph">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={tr('review.graph')} onClick={pick}>
        <line className="mid" x1={EDGE} x2={WIDTH - EDGE} y1={y(50)} y2={y(50)} />
        <line className="here" x1={x(at)} x2={x(at)} y1={0} y2={HEIGHT} />
        <polyline points={points} />
        {here !== undefined && <circle cx={x(at)} cy={y(here)} r={4} />}
      </svg>
      <p>{tr('review.graphN')}</p>
    </div>
  );
}
