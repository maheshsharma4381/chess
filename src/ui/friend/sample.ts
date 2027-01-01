// PROTOTYPE only: the computer standing in for the friend, and the stage a sample page opens on.
import { Chess, type Move } from 'chess.js';
export type Stage = 'setup' | 'invite' | 'came' | 'game' | 'over';
let next: Stage = 'setup';
export const friendStart = { set(x: Stage) { next = x; }, take(): Stage { const x = next; return x; } };
const V: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
/** A quick move that does not simply lose a piece. */
export function sampleMove(g: Chess): Move | undefined {
  const score = (m: Move) => {
    const c = new Chess(m.after);
    if (c.isCheckmate()) return 99;
    const back = c.moves({ verbose: true }).map(r => r.san.endsWith('#') ? 50 : (r.captured ? V[r.captured]! : 0) - (c.isAttacked(r.to, c.turn() === 'w' ? 'b' : 'w') ? V[r.piece]! * .9 : 0));
    return (m.captured ? V[m.captured]! : 0) + (m.promotion ? 8 : 0) + Math.random() * .6 + ('de'.includes(m.to[0]!) ? .4 : 0) + (/[kq]/.test(m.flags) ? 1 : 0) - (m.piece === 'k' ? .6 : 0) - Math.max(0, ...back);
  };
  return g.moves({ verbose: true }).map(m => [score(m), m] as const).sort((a, b) => b[0] - a[0])[0]?.[1];
}
