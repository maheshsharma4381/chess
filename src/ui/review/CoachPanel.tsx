// The coach on the review screen: the key moments, "why?" for the move shown, "try it yourself", and for a player who
// knows the game the engine's line and number.
import { useEffect } from 'react';
import { SLIP_LOSS, toSan } from '../../core/judge.ts';
import { whyText, type Review } from '../../core/review.ts';
import { spokenMove } from '../../core/explain.ts';
import type { GameRecord } from '../../core/types.ts';
import { useApp } from '../ctx.tsx';
import { counted, evalText, momentsOf, type View } from './coach.ts';
import type { Coach } from './useCoach.ts';

/** The Welcome answers "I play often" and "I play well". */
const KNOWS_THE_GAME = 2;

interface Props {
  record: GameRecord; review: Review; view: View; coach: Coach;
  /** The position on the board, as an index into the review's positions. */
  index: number;
  /** Play the moments as soon as the analysis is complete. */
  autoplay: boolean;
  onShow(view: View): void;
  onTry(fen: string): void;
  /** The coach was skipped. */
  onSkip(): void;
}

export function CoachPanel({ record, review, view, coach, index, autoplay, onShow, onTry, onSkip }: Props) {
  const { s, lang, tr } = useApp();
  const complete = review.done === review.total;
  const moments = complete ? momentsOf(record, review, lang, tr) : [];
  const listen = () => void coach.say(moments.map(m => ({ lines: m.lines, show: () => onShow(m.view) })), true);
  useEffect(() => { if (autoplay && moments.length) listen(); return coach.stop; }, [complete]); // eslint-disable-line react-hooks/exhaustive-deps

  const move = review.moves[view.at - 1];
  const why = move ? whyText(record, review, move.ply, lang, view.attempt) : '';
  // Only a mistake or a blunder, by a player under review.
  const canTry = complete && !!move && !!review.players[move.color] && (counted(review, move.ply).loss ?? 0) >= SLIP_LOSS;

  const fen = review.fens[index]!, top = s.start >= KNOWS_THE_GAME ? record.evals?.[index]?.[0] : undefined;
  const best = top ? toSan(fen, top.pv).map(san => spokenMove(san, lang)) : [];

  return (
    <section className="coach" aria-label={tr('review.coach')}>
      <div className="row">
        {coach.touring ? <button onClick={() => { coach.stop(); onSkip(); }}>{tr('review.skip')}</button>
          : !!moments.length && <button className="main" onClick={listen}>{tr('review.listen')}</button>}
        {why && <button onClick={() => void coach.say([{ lines: [why] }])}>{tr('review.why')}</button>}
        {canTry && <button onClick={() => onTry(review.fens[move.ply]!)}>{tr('review.try')}</button>}
      </div>
      <p className="caption" aria-live="polite">{coach.caption}</p>
      {top && <div className="expert">
        <p>{tr('review.eval', { v: evalText(top, fen, tr) })}</p>
        {!!best.length && <p>{tr('review.line', { moves: best.join(', ') })}</p>}
      </div>}
    </section>
  );
}
