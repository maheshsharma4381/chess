// What the coach says and shows in a review. Pure: no React and no voice.
import type { Mark, Review } from '../../core/review.ts';
import { tell } from '../../core/why.ts';
import type { Color, GameRecord, Lang, Line } from '../../core/types.ts';

type Tr = (path: string, v?: Record<string, string | number | undefined>) => string;

/** The position on the review screen: after `at` half-moves; `attempt` shows the taken-back first try instead. */
export interface View { at: number; attempt: boolean }
export interface Step { view: View; lines: string[] }

/** One step back or forward. Next from a first try shows the move actually played, on the same half-move. */
export const stepFrom = ({ at, attempt }: View, d: number, last: number): View =>
  ({ at: Math.max(0, Math.min(last, at + (attempt && d > 0 ? 0 : d))), attempt: false });

const PRAISED: Mark[] = ['great', 'best', 'good', 'ok'];

/** The move as it counts for the player: the first try where the coach took one back. */
export const counted = (review: Review, ply: number) => review.moves[ply]!.attempt ?? review.moves[ply]!;

/** The key moments to play, each a lead-in and the reason: the child's only, or White's and then Black's. */
export function momentsOf(record: GameRecord, review: Review, lang: Lang, tr: Tr): Step[] {
  return (['w', 'b'] as Color[]).flatMap(color => {
    const plies = review.players[color]?.moments ?? [];
    const worst = plies.filter(p => !PRAISED.includes(counted(review, p).mark!))
      .sort((a, b) => counted(review, b).loss! - counted(review, a).loss!)[0];
    return plies.map((ply): Step => {
      const attempt = !!review.moves[ply]!.attempt;
      // A moment that lost something and is not the worst move is where the game turned.
      const kind = PRAISED.includes(counted(review, ply).mark!) ? 'good' : ply === worst ? 'worst' : 'turn';
      const lead = record.side ? tr('review.moment.' + kind) : tr(`review.moment.${kind}Side`, { side: tr('review.of.' + color) });
      // Together: the fault and the better move are heard as one.
      const why = tell(record, review, ply, lang, attempt).lines.join(' ');
      // With nothing to praise the reason only says "good" again.
      return { view: { at: ply + 1, attempt }, lines: why === tr('review.goodMove') ? [lead] : [lead, why] };
    });
  });
}

/** An engine line's verdict on `fen`: pawns from White's side ("+1.3"), or who mates and in how many moves. */
export function evalText(line: Line, fen: string, tr: Tr): string {
  // The engine counts from the side to move.
  const turn = fen.split(' ')[1] === 'w' ? 1 : -1;
  if (line.mate != null) return tr('review.mateIn', { side: tr(turn * line.mate > 0 ? 'review.white' : 'review.black'), n: Math.abs(line.mate) });
  const pawns = (turn * (line.cp ?? 0) / 100).toFixed(1);
  return Number(pawns) === 0 ? '0.0' : Number(pawns) > 0 ? '+' + pawns : pawns;
}
