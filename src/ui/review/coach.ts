// What the coach says and shows in a review. Pure: no React and no voice.
import { whyText, type Mark, type Review } from '../../core/review.ts';
import type { Color, GameRecord, Lang, Line } from '../../core/types.ts';

type Tr = (path: string, v?: Record<string, string | number | undefined>) => string;

/** The position on the review screen: after `at` half-moves; `attempt` shows the taken-back first try instead. */
export interface View { at: number; attempt: boolean }
export interface Step { view: View; lines: string[] }

const PRAISED: Mark[] = ['great', 'good', 'ok'];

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
      return { view: { at: ply + 1, attempt }, lines: [lead, whyText(record, review, ply, lang, attempt)] };
    });
  });
}

/** An engine line's verdict on `fen` from White's side: pawns ("+1.3"), or the moves to mate. */
export function evalText(line: Line, fen: string, tr: Tr): string {
  if (line.mate != null) return tr('review.mateIn', { n: Math.abs(line.mate) });
  const pawns = ((fen.split(' ')[1] === 'w' ? 1 : -1) * (line.cp ?? 0) / 100).toFixed(1);
  return Number(pawns) === 0 ? '0.0' : Number(pawns) > 0 ? '+' + pawns : pawns;
}
