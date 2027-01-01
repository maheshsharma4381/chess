import { Chess } from 'chess.js';
import { famousPuzzle } from '../../core/gift.ts';
import { words } from '../../core/explain.ts';
import { uciMove } from '../../core/judge.ts';
import { LESSONS } from '../../core/lessons.ts';
import { due } from '../../core/srs.ts';
import { CHECK_N, checking } from '../../core/check.ts';
import { EXAM_PASS, toRepeat } from '../../core/exam.ts';
import { LEVELS } from '../../core/levels.ts';
import { picks } from '../../core/picks.ts';
import { useApp } from '../ctx.tsx';
import { useOpenPuzzle } from '../useOpenPuzzle.ts';
import { useOpenRush } from '../useOpenRush.ts';
import { useClass } from '../useClass.ts';
import { BadgeIcon, MiniBoard, Stars, Tabs } from '../bits.tsx';
import { useExam } from '../useExam.ts';
import { useOpenFun } from '../useOpenFun.ts';
import { cardText } from '../cardText.ts';
import { giftText } from '../Envelope.tsx';
import { LadderFace } from '../LadderFace.tsx';
import { Dots, useCoachNames, WorstMove } from './Ladder.tsx';
import { NEED, OPEN, winsIn } from '../../core/ladder.ts';
import { starOpen } from '../../core/fun/progress.ts';

/** Pieces of the new-record confetti, scattered by a fixed pattern: where each starts, when, how long and how far it falls. */
const CONFETTI = Array.from({ length: 16 }, (_, i) => ({ x: (i * 37) % 96, d: (i * 53) % 420, t: 1500 + ((i * 71) % 700), y: 200 + ((i * 89) % 160) }));

export function ResultScreen() {
  const { s, lang, tr, result: r, start, go, openReview, openCoach } = useApp();
  const names = useCoachNames();
  const { open, busy, missing } = useOpenPuzzle();
  const rush = useOpenRush();
  const cls = useClass();
  const exam = useExam();
  const fun = useOpenFun();
  if (!r) return null;
  const confetti = <div className="confetti" aria-hidden="true">{CONFETTI.map((c, i) => <i key={i} style={{ '--i': i, left: c.x + '%', '--d': c.d + 'ms', '--t': c.t + 'ms', '--y': c.y + 'px' } as React.CSSProperties} />)}</div>;
  // A card earned just now (spec 2026-12-27 fun games, section 9).
  const newCard = (id?: string) => {
    if (!id) return null;
    const c = cardText(id, tr, lang);
    return <div className="newcard"><i className={c.piece} aria-hidden="true" /><span><span className="tag">{tr('ui.fun.newCard')}</span><strong>{c.title}</strong>{c.line}</span></div>;
  };
  const home = <button onClick={() => go('home')}>{tr('ui.home')}</button>;
  const title = (id: string) => LESSONS[id]?.text[lang].title ?? id;
  // A finished game that was kept can be reviewed; then that is the main thing to do next.
  const gameId = r.kind === 'game' || r.kind === 'friend' ? r.gameId : undefined;
  const review = gameId && <button className="main" onClick={() => openReview(gameId, 'result')}>{tr('ui.review')}</button>;
  const main = review ? undefined : 'main';
  // The row of buttons comes after any new badges, so a child sees the badge before tapping on.
  let body, row, board = <MiniBoard />;

  if (r.kind === 'lesson') {
    const L = LESSONS[r.id]!, n = picks(s).find(p => p.id !== r.id)?.id, rec = !!L.line && !r.recall;
    body = <>
      <Stars n={r.stars} label={tr('ui.starsLabel', { n: r.stars })} />
      <h1>{tr('ui.learned', { title: title(r.id) })}</h1>
      <p className="tag">{tr('ui.slips', { n: r.slips })}</p>
      <p>{r.text}</p>
      {newCard(r.newCard)}
    </>;
    row = <div className="row">
        {rec ? <button className="main" onClick={() => start({ mode: 'learn', id: r.id, recall: true })}>{tr('ui.recall')}</button>
          : n ? <button className="main" onClick={() => start({ mode: 'learn', id: n })}>{tr('ui.nextL', { title: title(n) })}</button>
            : <button className="main" onClick={() => start({ mode: 'free' })}>{tr('ui.free')}</button>}
        {L.line ? <button onClick={() => start({ mode: 'free', fen: L.fen ?? r.fen, side: r.side })}>{tr('ui.on')}</button>
          : <button onClick={() => start({ mode: 'learn', id: r.id })}>{tr('ui.again')}</button>}
        {home}
      </div>;
    board = <MiniBoard fen={r.fen} side={r.side} />;
  } else if (r.kind === 'fix') {
    body = <>
      <h1>{tr('ui.fixed', { n: r.fixed })}</h1><p>{tr('ui.fixedN')}</p>
    </>;
    row = <div className="row"><button className="main" onClick={() => start({ mode: 'free' })}>{tr('ui.free')}</button>{home}</div>;
  } else if (r.kind === 'puzzle') {
    body = <>
      <h1>{tr(r.solved ? 'ui.pzDone' : 'ui.pzFail')}</h1>
      <p className="tag">{tr('ui.pzRating', { n: r.rating })}</p>
      {missing && <p role="alert">{tr('ui.pzOffline')}</p>}
    </>;
    row = <div className="row"><button className="main" onClick={() => void open(r.theme)} aria-busy={!!busy} disabled={!!busy}>{tr('ui.pzNext')}</button><button onClick={() => go('puzzles')}>{tr('ui.pz')}</button>{home}</div>;
    board = <MiniBoard fen={r.fen} side={r.side} />;
  } else if (r.kind === 'rush') {
    body = <>
      {r.newBest && confetti}
      <h1>{tr(r.newBest ? 'ui.rush.newBest' : r.why === 'lives' ? 'ui.rush.endLives' : 'ui.rush.endTime')}</h1>
      <p className="rush-score"><strong>{r.score}</strong><span>{tr('ui.rush.solved')}</span></p>
      <p className="tag">{r.newBest ? tr('ui.rush.prev', { n: r.prev }) : tr('ui.rush.best', { n: r.best })}</p>
      {rush.missing && <p role="alert">{tr('ui.rush.offline')}</p>}
    </>;
    board = <div className="rush-medal" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M13 2L4 14h7l-1 8 9-12h-7z" /></svg></div>;
    row = <div className="row"><button className="main" onClick={() => void rush.open()} aria-busy={rush.busy} disabled={rush.busy}>{tr('ui.rush.again')}</button><button onClick={() => go('puzzles')}>{tr('ui.pz')}</button>{home}</div>;
  } else if (r.kind === 'friend') {
    body = <>
      <h1>{r.winner ? tr('ui.friendWin', { side: tr('coach.' + (r.winner === 'w' ? 'white' : 'black')) }) : tr('ui.draw')}</h1>
    </>;
    row = <div className="row">{review}<button className={main} onClick={() => start({ mode: 'friend', flip: r.flip })}>{tr('ui.playAgain')}</button>{home}</div>;
    board = <MiniBoard fen={r.fen} />;
  } else if (r.kind === 'test' && r.exam) {
    // A stage's test: passed, or the lessons to go over before another try.
    const { n, lessons } = r.exam, right = r.right.filter(Boolean).length, total = r.right.length, ok = right >= EXAM_PASS;
    const again = toRepeat(r.right, lessons);
    body = ok ? <>{confetti}<h1>{tr('ui.exam.passed', { n })}</h1><p>{tr(n < LEVELS.length ? 'ui.exam.passedLine' : 'ui.exam.last', { right, total })}</p></>
      : <><h1>{tr('ui.exam.failed')}</h1><p>{tr('ui.exam.failedLine', { right, total, need: EXAM_PASS })}</p></>;
    row = <div className="row">
      {ok ? <button className="main" onClick={() => go('home')}>{tr('ui.home')}</button> : <>
        {again.map((id, i) => <button key={id} className={i ? undefined : 'main'} onClick={() => start({ mode: 'learn', id })}>{title(id)}</button>)}
        <button onClick={() => void exam.open(n)} aria-busy={exam.busy} disabled={exam.busy}>{tr('ui.exam.retry')}</button>
        {home}
      </>}
      {exam.missing && <p role="alert">{tr('ui.exam.offline')}</p>}
    </div>;
  } else if (r.kind === 'set' || r.kind === 'test') {
    // A class set: how many were right on the first try. The test never comes here: the welcome flow takes its result.
    body = r.kind === 'set' ? <><h1>{tr('ui.cls.setDone')}</h1><p className="tag">{tr('ui.cls.setScore', { n: r.right, total: r.total })}</p></> : null;
    row = <div className="row">{home}</div>;
  } else if (r.kind === 'mini') {
    // A game from खेल का मैदान: its stars, a line, the XP, a new card; then the next level or again, and back to the Games page.
    const title = r.game === 'stars' ? tr('ui.fun.res.starsTitle', { n: r.level }) : r.game === 'pawns' ? tr(r.won ? 'ui.fun.res.pawnWin' : 'ui.fun.res.pawnLose')
      : r.game === 'capture' ? tr('ui.fun.res.captureTitle') : r.game === 'king' ? tr('ui.fun.res.kingDone') : tr(r.won ? 'ui.fun.res.bossWin' : 'ui.fun.res.bossLose');
    const line = r.game === 'stars' ? tr('ui.fun.res.starsLine', { moves: r.moves, par: r.par }) : r.game === 'capture' ? tr('ui.fun.res.caught', { n: r.score, best: r.best })
      : r.game === 'pawns' ? tr('ui.fun.res.pawnsLine', { n: r.stars }) : r.game === 'boss' && !r.won ? tr('coach.fun.bossLose.' + r.why) : '';
    const next = r.game === 'stars' && r.piece && r.level! < 10 && starOpen(s, r.piece, r.level! + 1) ? () => fun.stars(r.piece!, r.level! + 1)
      : r.game === 'pawns' && r.won && r.level! < 3 ? () => fun.pawns((r.level! + 1) as 2 | 3) : null;
    const again = () => r.game === 'stars' ? fun.stars(r.piece!, r.level!) : r.game === 'pawns' ? fun.pawns(r.level as 1 | 2 | 3)
      : r.game === 'capture' ? void fun.capture() : r.game === 'king' ? fun.king() : void fun.boss(r.stage!);
    body = <>
      {r.party && confetti}
      {(r.game !== 'boss' || r.won) && <Stars n={r.stars} label={tr('ui.starsLabel', { n: r.stars })} />}
      <h1>{title}</h1>
      {line && <p className="tag">{line}</p>}
      {r.xp > 0 && <p className="xp">{tr('ui.fun.res.xp', { n: r.xp })}</p>}
      {fun.missing && <p role="alert">{tr('ui.fun.offline')}</p>}
      {newCard(r.newCard)}
    </>;
    row = <div className="row">
      {next ? <button className="main" onClick={next}>{tr('ui.fun.res.next')}</button>
        : <button className="main" onClick={again} disabled={!!fun.busy} aria-busy={!!fun.busy}>{tr('ui.fun.res.again')}</button>}
      <button onClick={() => go('games')}>{tr('ui.fun.title')}</button>
    </div>;
    board = <div className="rush-medal fun-medal" aria-hidden="true">{r.game === 'boss' ? '👑' : <svg viewBox="0 0 24 24"><path d="M12 2l3 6.6 7 .8-5.2 4.8 1.4 7L12 17.7 5.8 21.2l1.4-7L2 9.4l7-.8z" /></svg>}</div>;
  } else if (r.kind === 'safety') {
    body = <><h1>{tr('ui.name')}</h1><p>{r.text}</p></>;
    row = <div className="row">{home}</div>;
  } else if (r.ladder) {
    // A game of the ladder: how far along it is; a loss shows its costly move and the lesson for it.
    const x = r.ladder, name = names[x.n]!, next = x.n + 1, lost = r.won === false && x.worst;
    body = <>
      {x.passed && confetti}
      <h1>{x.passed ? tr('ui.ladder.passed', { name }) : r.won == null ? tr('ui.draw') : r.won ? tr('ui.won') : tr('ui.ladder.lost', { name })}</h1>
      {x.counted && <Dots last={x.last} />}
      {x.passed ? <p>{next < OPEN ? tr('ui.ladder.next', { name: names[next] }) : tr('ui.ladder.allDone')}</p>
        : x.counted && <p>{tr('ui.ladder.more', { name, n: NEED - winsIn(x.last) })}</p>}
      {lost && <WorstMove x={lost} />}
    </>;
    row = <div className="row">
      {x.passed ? <button className="main" onClick={() => next < OPEN ? openCoach(next) : go('ladder')}>{next < OPEN ? tr('ui.ladder.nextB', { name: names[next] }) : tr('ui.ladder.all')}</button>
        : <button className={lost ? undefined : 'main'} onClick={() => start({ mode: 'free', ladder: x.n, from: 'ladder-coach' })}>{tr('ui.ladder.again')}</button>}
      {gameId && <button onClick={() => openReview(gameId, 'result')}>{tr('ui.review')}</button>}
      {!x.passed && <button onClick={() => openCoach(x.n)}>{tr('ui.ladder.backTo', { name })}</button>}
    </div>;
    board = x.passed ? <div className="lwin"><LadderFace n={x.n} /></div>
      : lost ? <MiniBoard fen={lost.fen} side={r.side} arrows={[[...lost.played, 'var(--coral)'], [...lost.best, 'var(--teal)']]} />
      : <MiniBoard fen={r.fen} side={r.side} />;
  } else {
    const d = due(s).length, rt = r.rating;
    body = <>
      <h1>{r.won == null ? tr('ui.draw') : r.won ? tr('ui.won') : tr('ui.lost')}</h1>
      {rt && <p className="tag">
        {rt.delta > 0 ? tr('ui.rateUp', { n: rt.delta }) : rt.delta < 0 ? tr('ui.rateDown', { n: -rt.delta }) : tr('ui.rateSame')}
        {/* Rounding can leave a helped gain at 0: "a little less" would confuse then. */}
        {rt.helped && rt.delta > 0 && ' ' + tr('ui.rateHelped')}
      </p>}
      {/* A lesson that ended the game keeps neither the moves nor a review, so there is nothing to point to. */}
      {gameId && <p>{tr('ui.gameN', { n: r.slips.length })}</p>}
    </>;
    row = <div className="row">
        {review}
        {r.id ? <button className={main} onClick={() => start({ mode: 'learn', id: r.id! })}>{tr('ui.again')}</button>
          : d ? <button className={main} onClick={() => start({ mode: 'fix', fen: due(s)[0]!.fen })}>{tr('ui.fixNow')}</button>
            : <button className={main} onClick={() => start({ mode: 'free' })}>{tr('ui.newGame')}</button>}
        {home}
      </div>;
    board = <MiniBoard fen={r.fen} side={r.side} />;
  }
  // One of the first games: on to the next, or to the plan. The review can wait.
  if (r.kind === 'game' && !r.id && !r.ladder && checking(s)) {
    // The coach was silent in the game, so it says one useful thing now.
    const w = r.worst, move = (sq: [string, string]) => { try { return new Chess(w!.fen).move({ from: sq[0], to: sq[1], promotion: 'q' }).san; } catch { return sq.join('-'); } };
    body = <>{body}<section className="lbox first-tip" data-tip>
      <h2>{tr('ui.check.tip')}</h2>
      {w ? <><p>{tr('ui.check.tipMove', { n: w.move, san: move(w.played) })} {w.fact && tr('review.side.' + w.fact.id, words(w.fact.vars, lang))}</p>
        <p>{tr('ui.check.tipBest', { san: move(w.best) })}</p></> : <p>{tr('ui.check.tipNone')}</p>}
    </section></>;
    if (w) board = <MiniBoard fen={w.fen} side={r.side} arrows={[[...w.played, 'var(--coral)'], [...w.best, 'var(--teal)']]} />;
    const n = s.check!.games.length;
    row = <div className="row">
      {n < CHECK_N ? <button className="main" onClick={() => start({ mode: 'free' })}>{tr('ui.check.play', { n: n + 1 })}</button>
        : <button className="main" onClick={() => go('home')}>{tr('ui.check.see')}</button>}
      {gameId && <button onClick={() => openReview(gameId, 'result')}>{tr('ui.review')}</button>}
      {n < CHECK_N && home}
    </div>;
  }
  // After a step of today's class: on to the next step, or back to the class. A kept game's review stays first.
  if (r.cls) {
    const next = cls.view.now;
    const label = next === 'game' && cls.view.resume ? tr('ui.cls.resume') : next && tr('ui.cls.next', { step: cls.stepName(next) });
    row = <div className="row">
      {review}
      {next && <button className={main} onClick={() => void cls.run(next)} aria-busy={cls.busy === next} disabled={!!cls.busy}>{label}</button>}
      <button onClick={() => go('home')}>{tr('ui.cls.back')}</button>
      {cls.note && <p className="note" role="status">{cls.note}</p>}
    </div>;
  }
  // From the class's envelope: a famous game tells how it really ended; then back to today.
  if (r.gift) {
    const [kind, id] = r.gift.split(':');
    if (kind === 'famous') {
      body = <>{r.kind === 'set' && r.right > 0 && confetti}<p className="tag">{tr('ui.gift.title')}</p><h1>{giftText(r.gift, tr).title}</h1><p>{tr(`famous.${id}.after`)}</p></>;
      const p = famousPuzzle(id!), g = new Chess(p.fen);
      for (const m of p.moves) g.move(uciMove(m));
      board = <MiniBoard fen={g.fen()} side={new Chess(p.fen).turn() === 'w' ? 'b' : 'w'} />;
    }
    row = <div className="row"><button className="main" onClick={() => go('home')}>{tr('ui.gift.back')}</button></div>;
  }
  const badges = 'badges' in r && r.badges && (
    <>
      <h2>{tr('ui.newBadge')}</h2>
      <ul className="newb">{r.badges.map(id => <li key={id}><BadgeIcon id={id} earned />{tr(`badges.${id}.name`)}</li>)}</ul>
    </>
  );
  return <><main id="main" className="tabbed"><section className="hero"><div>{body}{badges}{row}</div>{board}</section></main><Tabs here={null} /></>;
}
