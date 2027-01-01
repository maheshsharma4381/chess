// The game review (spec 2027-01-01): a report of the game first, then a walk through its moves with the coach.
// Opening it runs the analysis, which goes on from where an earlier visit stopped.
import { Chess } from 'chess.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { gameById } from '../../core/games.ts';
import { buildReview, winFor } from '../../core/review.ts';
import { SLIP_LOSS, toSan, uciMove } from '../../core/judge.ts';
import { tell } from '../../core/why.ts';
import { asksAt, replyTo } from '../../core/think.ts';
import { hearThought, type About } from '../../core/own-words.ts';
import type { Thought } from '../../core/types.ts';
import { analyseGame, inTurn, rebuildAt } from '../../play/analysis.ts';
import { spokenMove, words } from '../../core/explain.ts';
import { useApp } from '../ctx.tsx';
import { MiniBoard, Page, type Arrow } from '../bits.tsx';
import { MoveList } from '../review/MoveList.tsx';
import { EvalGraph } from '../review/EvalGraph.tsx';
import { CoachPanel } from '../review/CoachPanel.tsx';
import { Summary } from '../review/Summary.tsx';
import { useCoach } from '../review/useCoach.ts';
import { Think } from '../review/Think.tsx';
import { Report } from '../review/Report.tsx';
import { counted, evalText, momentsOf, stepFrom, type View } from '../review/coach.ts';
import { useAhead } from '../review/useAhead.ts';
import { SYMBOLS } from '../review/marks.ts';

const squares = (uci: string): [string, string] => [uci.slice(0, 2), uci.slice(2, 4)];
/** The Welcome answers "I play often" and "I play well". */
const KNOWS_THE_GAME = 2;

const after = (fen: string, uci: string) => new Chess(fen).move(uciMove(uci)).after;
const STEPS = { start: 'M18 6l-6 6 6 6M7 6v12', prev: 'M15 6l-6 6 6 6', next: 'M9 6l6 6-6 6', end: 'M6 6l6 6-6 6M17 6v12' };

export function Review() {
  const { s, update, lang, tr, reviewId, engine, pin, reviewView, start } = useApp();
  const record = reviewId ? gameById(s, reviewId) : undefined;
  // Set on the way back from "try it yourself": the same position again, without the moments starting over.
  const [back] = useState(() => reviewView.current);
  // Read once: a later visit to this page starts afresh.
  useEffect(() => { reviewView.current = null; }, [reviewView]);
  const [view, setView] = useState<View>(back ?? { at: 0, attempt: false });
  // Back from "try it yourself" to the move it came from; otherwise the report comes first.
  const [walking, setWalking] = useState(!!back);
  const [sound, setSound] = useState(true);
  // The better move in place of the one played, for the move shown.
  const [better, setBetter] = useState(false);
  // Mistakes whose question "what were you thinking?" was put off, by half-move. Back from "try it yourself" it is not asked again.
  const [later, setLater] = useState<number[]>(back ? [back.at - 1] : []);
  // The learner's own words, by half-move: kept on this screen only, never saved. `note`: what the coach says when they did not help.
  const [own, setOwn] = useState<Record<number, { text: string; about: About }>>({});
  const [note, setNote] = useState<{ ply: number; text: string } | null>(null);
  const coach = useCoach();
  // A line played on the board: any step to a move ends it.
  const ahead = useAhead(view);
  const [progress, setProgress] = useState(0);
  const [built, setBuilt] = useState(0);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  const boardRef = useRef<HTMLDivElement>(null);
  // The engine fills the record in place, so `built` is what says it changed: every few positions, see rebuildAt.
  // A failure also rebuilds, to show everything that was finished.
  const review = useMemo(() => record && buildReview(record), [record, built, failed]);
  const last = review?.moves.length ?? 0;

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
      setBetter(false); setWalking(true);
      setView(v => stepFrom(v, d, last));
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [last]);

  const complete = !!review && review.done === review.total;
  const moments = useMemo(() => complete ? momentsOf(record!, review, lang, tr) : [], [record, review, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const told = useMemo(() => record && review ? tell(record, review, view.at - 1, lang, view.attempt) : { lines: [], ahead: null }, [record, review, view, lang]);
  const asks = useMemo(() => record && review ? asksAt(record, review) : [], [record, review]);

  if (!record || !review) return null;

  const move = review.moves[view.at - 1];
  const tried = view.attempt ? move?.attempt : undefined;
  const shown = tried ?? move;
  // The mistake itself: where the coach took a move back, that first try.
  const asked = !!move && asks.includes(move.ply) && !!move.attempt === view.attempt;
  const thought = asked ? record.thoughts?.[move.ply] : undefined;
  const asking = asked && !thought && !later.includes(move.ply) && !coach.touring;
  const reply = thought && replyTo(review.fens[move!.ply]!, shown!.uci, thought, own[move!.ply]?.about);
  // With an answer: what it was worth and the reason; the better move comes with its button. Never more than two sentences.
  const why = asking ? (note?.ply === move!.ply ? note.text : tr('ui.think.q')) : !reply ? told.lines.join(' ')
    : better && told.lines[1] ? told.lines[1] : [tr('ui.think.re.' + reply.id, words(reply.vars, lang)), told.lines[0]].join(' ');
  const number = move && `${review.fens[move.ply]!.split(' ')[5]}${move.color === 'w' ? '.' : '…'}`;
  const slip = !!shown?.mark && ['inaccuracy', 'mistake', 'blunder'].includes(shown.mark);
  const best = slip && move!.best && move!.best.uci !== shown!.uci ? move!.best : null;
  const line = ahead.now, hide = asking && !line, showBest = better && !line ? best : null;
  // The board after the move shown; for the better move, the position where it could still be played.
  const index = tried || showBest ? move!.ply : view.at;
  const fen = line?.fen ?? (tried && !showBest ? after(review.fens[move!.ply]!, tried.uci) : review.fens[index]!);
  const arrows: Arrow[] = line ? [[...squares(line.uci), line.bad ? 'var(--arrow-bad)' : 'var(--arrow-better)']]
    : showBest ? [[...squares(showBest.uci), 'var(--arrow-better)']] : [];
  const mark = shown?.mark, name = mark && tr('review.marks.' + mark);
  const aheadTitle = line && tr(line.bad ? 'review.aheadBad' : 'review.aheadBetter');
  const aheadText = line && tr('review.aheadStep', { side: tr(line.color === 'w' ? 'review.white' : 'review.black'), move: spokenMove(line.san, lang) });
  const label = line ? `${aheadTitle}, ${aheadText}` : !move ? tr('review.startPos')
    : showBest ? tr('review.better', { san: showBest.san }) : [`${number} ${shown!.san}`, name].filter(Boolean).join(', ');
  // Only a mistake or a blunder, by a player under review.
  const canTry = complete && !!move && !!review.players[move.color] && (counted(review, move.ply).loss ?? 0) >= SLIP_LOSS;
  const white = winFor('w', review.fens[index]!, record.evals?.[index]), top = s.start >= KNOWS_THE_GAME ? record.evals?.[index]?.[0] : undefined;
  const bestLine = top ? toSan(review.fens[index]!, top.pv).map(san => spokenMove(san, lang)) : [];

  // On a phone the strip and graph are below the board: bring the coach and the board back into view.
  const show = (v: View) => { setBetter(false); setWalking(true); setView(v); boardRef.current?.scrollIntoView({ block: 'nearest' }); };
  const jump = (at: number, attempt = false) => { coach.stop(); show({ at: Math.max(0, Math.min(last, at)), attempt }); };
  const report = () => { coach.stop(); ahead.stop(); setWalking(false); scrollTo(0, 0); };
  const listen = () => void coach.say(moments.map(m => ({ lines: m.lines, show: () => show(m.view) })), true);
  const tryIt = () => {
    // Stopped before the board starts, so that its words are not cut off as this screen goes.
    coach.stop();
    reviewView.current = view;
    start({ mode: 'fix', fen: review.fens[move!.ply]!, reviewId: record.id });
  };
  const next = stepFrom(view, 1, last).at;
  // A key mistake the coach took back is part of the walk: the first try, then the move played.
  const nextTry = !view.attempt && next > view.at && asks.includes(next - 1) && !!review.moves[next - 1]!.attempt;
  const answer = (x: Thought) => { coach.stop(); setNote(null); update(() => { (record.thoughts ??= {})[move!.ply] = x; }); };
  const inWords = (text: string) => {
    const ply = move!.ply, h = hearThought(text);
    coach.stop();
    if (h?.kind !== 'thought') return setNote({ ply, text: tr(h ? 'answers.distress' : 'ui.think.unheard') });
    setOwn({ ...own, [ply]: { text, about: h.about } });
    answer(h.thought);
  };
  /** The coach took the words the wrong way: the question stands again. */
  const unsay = () => { const ply = move!.ply; coach.stop(); setOwn(Object.fromEntries(Object.entries(own).filter(([k]) => Number(k) !== ply))); update(() => { delete record.thoughts![ply]; }); };
  const end = view.at === last && !view.attempt;
  const step = (id: keyof typeof STEPS, to: number, off: boolean) => (
    // aria-disabled, not disabled: the button keeps keyboard focus at either end.
    <button aria-label={tr('review.' + id)} aria-disabled={off} onClick={() => jump(to)}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={STEPS[id]} /></svg>
    </button>
  );
  const graph = <EvalGraph wins={review.fens.map((f, i) => winFor('w', f, record.evals?.[i]))} at={view.at} onPick={at => jump(at)} />;
  const status = failed ? <><p role="alert">{tr('review.failed')}</p><div className="row"><button className="main" onClick={() => setTries(tries + 1)}>{tr('review.retry')}</button></div></>
    : !complete && <p className="analysing" role="status">{tr('review.analysing', { done: Math.max(progress, review.done), total: review.total })}</p>;

  if (!walking) return (
    <Page here="review">
      <h1>{tr('ui.review')}</h1>
      {status}
      <Report record={record} review={review} graph={graph} onBegin={() => { scrollTo(0, 0); jump(1); }} onMoments={moments.length ? listen : undefined}>
        {complete && <Summary record={record} review={review} onLeave={coach.stop} />}
      </Report>
    </Page>
  );
  return (
    <Page here="review">
      <h1 className="sr">{tr('ui.review')}</h1>
      {status}
      <div className={hide ? 'review asking' : 'review'}>
        <CoachPanel coach={coach} why={line ? aheadText! : why} view={view} sound={sound} onSound={setSound}>
          {line ? <strong>{aheadTitle}</strong> : !move ? <p>{tr('review.startPos')}</p> : <>
            {tried && <p>{tr('review.stopped')}</p>}
            <strong data-mark={mark ?? undefined}>
              {mark && <span className="mark" aria-hidden="true">{SYMBOLS[mark]}</span>}
              <span>{number} {tried ? tr('review.first', { san: tried.san }) : move.san}</span>
              {name && <span className="mk-name">{name}</span>}
            </strong>
            {thought && <p>{tr('ui.think.you', { a: own[move.ply]?.text ?? tr('ui.think.opts.' + thought) })}</p>}
            {thought && own[move.ply] && !showBest && <p>{tr('ui.think.meant', { a: tr('ui.think.opts.' + thought) })} <button className="link" onClick={unsay}>{tr('ui.think.wrong')}</button></p>}
            {showBest && <p>{tr('review.better', { san: showBest.san })}</p>}
          </>}
        </CoachPanel>
        <div className="rv-board" ref={boardRef}>
          <div className="evalbar" data-side={record.side ?? 'w'} aria-hidden="true"><b style={{ height: `${white ?? 50}%` }} /></div>
          <MiniBoard fen={fen} side={record.side ?? 'w'} arrows={arrows} label={label} lit={line || showBest || !shown ? [] : squares(shown.uci)}
            badge={!line && !showBest && shown && mark ? { sq: shown.uci.slice(2, 4), mark, text: SYMBOLS[mark] } : undefined} />
        </div>
        {/* Right below the board, so that every answer is on a phone's screen with it. */}
        {hide && <Think key={move!.ply} onPick={answer} onWords={inWords} onListen={coach.stop} onSkip={() => { coach.stop(); setLater([...later, move!.ply]); }} />}
        <div className="steps" role="group" aria-label={tr('review.controls')}>
          {step('start', 0, view.at === 0)}
          {step('prev', stepFrom(view, -1, last).at, view.at === 0)}
          <button className="main" onClick={() => (end ? report() : jump(next, nextTry))}>{tr(end ? 'review.toReport' : 'review.next')}</button>
          {step('end', last, end)}
        </div>
        <div className="row rv-do">
          {best && !line && !hide && <button aria-pressed={better} onClick={() => setBetter(!better)}>{tr(better ? 'review.hideBetter' : 'review.showBetter')}</button>}
          {line ? <button onClick={ahead.stop}>{tr('review.aheadBack')}</button>
            : told.ahead && !hide && <button onClick={() => { coach.stop(); setBetter(false); ahead.play(told.ahead!); }}>{tr('review.ahead')}</button>}
          {canTry && !line && !hide && <button onClick={tryIt}>{tr('review.try')}</button>}
        </div>
        <div className="rv-more">
          <MoveList review={review} at={view.at} onMove={ply => jump(ply + 1)} onAttempt={ply => jump(ply + 1, true)} />
          {graph}
          {top && !hide && <div className="expert">
            <p>{tr('review.eval', { v: evalText(top, review.fens[index]!, tr) })}</p>
            {!!bestLine.length && <p>{tr('review.line', { moves: bestLine.join(', ') })}</p>}
          </div>}
          {!end && <button className="link" onClick={report}>{tr('review.toReport')}</button>}
        </div>
      </div>
    </Page>
  );
}
