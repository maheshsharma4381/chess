// The game review: step through a finished game, with the engine's marks, the move list and the graph.
// Opening it runs the analysis, which goes on from where an earlier visit stopped; then the coach goes through the
// key moments, and the summary follows.
import { useEffect, useMemo, useRef, useState } from 'react';
import { gameById } from '../../core/games.ts';
import { buildReview, winFor, type Mark, type ReviewMove } from '../../core/review.ts';
import { analyseGame, inTurn, rebuildAt } from '../../play/analysis.ts';
import { spokenMove } from '../../core/explain.ts';
import { useApp } from '../ctx.tsx';
import { MiniBoard, Page, type Arrow } from '../bits.tsx';
import { MoveList } from '../review/MoveList.tsx';
import { EvalGraph } from '../review/EvalGraph.tsx';
import { CoachPanel } from '../review/CoachPanel.tsx';
import { Summary } from '../review/Summary.tsx';
import { useCoach } from '../review/useCoach.ts';
import { stepFrom, type View } from '../review/coach.ts';
import { useAhead } from '../review/useAhead.ts';
import { SYMBOLS } from '../review/marks.ts';

const BAD: Mark[] = ['inaccuracy', 'mistake', 'blunder'];
const squares = (uci: string): [string, string] => [uci.slice(0, 2), uci.slice(2, 4)];
/**
 * The arrows for the move shown. `before` means the board is as it was before the move: the move played is red and
 * the better one, when it is another move, green. Otherwise the board is after the move.
 */
function arrowsFor(m: { uci: string; mark: Mark | null }, better: ReviewMove['best'], before: boolean): Arrow[] {
  if (!before) return m.mark === 'great' || m.mark === 'good' ? [[...squares(m.uci), 'var(--mark-great)']] : [];
  return [[...squares(m.uci), 'var(--arrow-bad)'], ...(better ? [[...squares(better.uci), 'var(--arrow-better)'] satisfies Arrow] : [])];
}

const STEPS = { start: 'M18 6l-6 6 6 6M7 6v12', prev: 'M15 6l-6 6 6 6', next: 'M9 6l6 6-6 6', end: 'M6 6l6 6-6 6M17 6v12' };

export function Review() {
  const { s, lang, tr, reviewId, engine, pin, reviewView, start } = useApp();
  const record = reviewId ? gameById(s, reviewId) : undefined;
  // Set on the way back from "try it yourself": the same position again, without the moments starting over.
  const [back] = useState(() => reviewView.current);
  // Read once: a later visit to this page starts afresh.
  useEffect(() => { reviewView.current = null; }, [reviewView]);
  const [view, setView] = useState<View>(back ?? { at: 0, attempt: false });
  const coach = useCoach();
  // A line played on the board: any step to a move ends it.
  const ahead = useAhead(view);
  const [progress, setProgress] = useState(0);
  const [built, setBuilt] = useState(0);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  const boardRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  // The engine fills the record in place, so `built` is what says it changed: every few positions, see rebuildAt.
  // A failure also rebuilds, to show everything that was finished.
  const review = useMemo(() => record && buildReview(record), [record, built, failed]);
  const last = review?.moves.length ?? 0;
  // Moving by hand takes the board back from the coach.
  const go = (at: number) => { coach.stop(); setView({ at: Math.max(0, Math.min(last, at)), attempt: false }); };

  // The screen is loaded late, after App has looked for the heading to focus.
  useEffect(() => { const h = document.querySelector<HTMLElement>('#main h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }, []);

  useEffect(() => {
    if (!record) return;
    let gone = false;
    const profile = pin();
    const cancelled = () => gone || !profile.same();
    let running = true;
    setFailed(false);
    inTurn(record, () => cancelled() ? Promise.resolve()
      : analyseGame(engine, record, {
        state: s, save: profile.save, cancelled,
        onProgress: (done, total) => { if (gone) return; setProgress(done); if (rebuildAt(done, total)) setBuilt(done); }
      })
    ).catch(() => { if (!cancelled()) { setFailed(true); } }).finally(() => { running = false; });
    // `gone` first: a search cut short by stop() must not be kept as a finished one. A run that is over leaves the
    // engine alone: the board that "try it yourself" opens may already be searching.
    return () => { gone = true; if (running) engine.stop(); };
  }, [record, tries]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
      if (!d || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || (e.target as HTMLElement).closest?.('input, select, textarea')) return;
      e.preventDefault();
      coach.stop();
      setView(v => stepFrom(v, d, last));
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [last]);

  if (!record || !review) return null;

  const move = review.moves[view.at - 1];
  const tried = view.attempt ? move?.attempt : undefined;
  const shown = tried ?? move;
  // A move that lost something, and a first try, are shown where the better move could still be played.
  const before = !!tried || !!shown?.mark && BAD.includes(shown.mark);
  const line = ahead.now;
  const fen = line?.fen ?? review.fens[before ? move!.ply : view.at]!;
  const number = move && `${review.fens[move.ply]!.split(' ')[5]}${move.color === 'w' ? '.' : '…'}`;
  const best = before && move!.best && move!.best.uci !== shown!.uci ? move!.best : null;
  const aheadTitle = line && tr(line.bad ? 'review.aheadBad' : 'review.aheadBetter');
  const aheadText = line && tr('review.aheadStep', { side: tr(line.color === 'w' ? 'review.white' : 'review.black'), move: spokenMove(line.san, lang) });
  const label = line ? `${aheadTitle}, ${aheadText}` : !move ? tr('review.startPos')
    : [`${number} ${shown!.san}`, shown!.mark && tr('review.marks.' + shown!.mark), best && tr('review.better', { san: best.san }), before && tr('review.before')].filter(Boolean).join(', ');

  // On a phone the list and graph are below the board: bring it back into view.
  const show = (v: View) => { setView(v); boardRef.current?.scrollIntoView({ block: 'nearest' }); };
  const jump = (at: number, attempt = false) => { coach.stop(); show({ at, attempt }); };
  const tryIt = (fen: string) => {
    // Stopped before the board starts, so that its words are not cut off as this screen goes.
    coach.stop();
    reviewView.current = view;
    start({ mode: 'fix', fen, reviewId: record.id });
  };
  const step = (name: keyof typeof STEPS, to: number, off: boolean) => (
    // aria-disabled, not disabled: the button keeps keyboard focus at either end.
    <button aria-label={tr('review.' + name)} aria-disabled={off} onClick={() => go(to)}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={STEPS[name]} /></svg>
    </button>
  );

  return (
    <Page here="review">
      <h1>{tr('ui.review')}</h1>
      {failed ? <><p role="alert">{tr('review.failed')}</p><div className="row"><button className="main" onClick={() => setTries(tries + 1)}>{tr('review.retry')}</button></div></>
        : review.done < review.total && <p className="analysing" role="status">{tr('review.analysing', { done: Math.max(progress, review.done), total: review.total })}</p>}
      <div className="review">
        <div>
          <div ref={boardRef}><MiniBoard fen={fen} side={record.side ?? 'w'} arrows={line ? [[...squares(line.uci), line.bad ? 'var(--arrow-bad)' : 'var(--arrow-better)']] : shown ? arrowsFor(shown, best, before) : []} label={label} /></div>
          <div className="steps" role="group" aria-label={tr('review.controls')}>
            {step('start', 0, view.at === 0)}
            {step('prev', stepFrom(view, -1, last).at, view.at === 0)}
            {step('next', stepFrom(view, 1, last).at, view.at === last && !view.attempt)}
            {step('end', last, view.at === last)}
          </div>
          <div className="now" aria-live="polite">
            {line ? <><strong>{aheadTitle}</strong><p>{aheadText}</p></> : !move ? <p>{tr('review.startPos')}</p> : <>
              {tried && <p>{tr('review.stopped')}</p>}
              <strong data-mark={shown!.mark ?? undefined}>
                <span>{number} {tried ? tr('review.first', { san: tried.san }) : move.san}</span>
                {shown!.mark && <><span className="mark" aria-hidden="true">{SYMBOLS[shown!.mark]}</span><span>{tr('review.marks.' + shown!.mark)}</span></>}
              </strong>
              {best && <p>{tr('review.better', { san: best.san })}</p>}
              {before && <p>{tr('review.before')}</p>}
            </>}
          </div>
          <CoachPanel record={record} review={review} view={view} coach={coach} index={before ? move!.ply : view.at} autoplay={!back}
            onShow={show} onTry={tryIt} playing={!!line}
            onAhead={next => { if (next) { ahead.play(next); boardRef.current?.scrollIntoView({ block: 'nearest' }); } else ahead.stop(); }} onSkip={() => listRef.current?.scrollIntoView({ block: 'nearest' })} />
        </div>
        <div ref={listRef}>
          <EvalGraph wins={review.fens.map((f, i) => winFor('w', f, record.evals?.[i]))} at={view.at} onPick={at => jump(at)} />
          <MoveList review={review} at={view.at} onMove={ply => jump(ply + 1)} onAttempt={ply => jump(ply + 1, true)} />
        </div>
      </div>
      {review.done === review.total && <Summary record={record} review={review} onLeave={coach.stop} />}
    </Page>
  );
}
