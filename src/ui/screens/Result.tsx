import { LESSONS } from '../../core/lessons.ts';
import { due, nextLesson } from '../../core/srs.ts';
import { useApp } from '../ctx.tsx';
import { useOpenPuzzle } from '../useOpenPuzzle.ts';
import { BadgeIcon, MiniBoard, Stars, Tabs } from '../bits.tsx';

export function ResultScreen() {
  const { s, lang, tr, result: r, start, go, session } = useApp();
  const { open, busy, missing } = useOpenPuzzle();
  if (!r) return null;
  const home = <button onClick={() => go('home')}>{tr('ui.home')}</button>;
  const title = (id: string) => LESSONS[id]?.text[lang].title ?? id;
  // The row of buttons comes after any new badges, so a child sees the badge before tapping on.
  let body, row, board = <MiniBoard />, extra = null;

  if (r.kind === 'lesson') {
    const L = LESSONS[r.id]!, n = nextLesson(s), rec = !!L.line && !r.recall;
    body = <>
      <Stars n={r.stars} label={tr('ui.starsLabel', { n: r.stars })} />
      <h1>{tr('ui.learned', { title: title(r.id) })}</h1>
      <p className="tag">{tr('ui.slips', { n: r.slips })}</p>
      <p>{r.text}</p>
    </>;
    row = <div className="row">
        {rec ? <button className="main" onClick={() => start({ mode: 'learn', id: r.id, recall: true })}>{tr('ui.recall')}</button>
          : n ? <button className="main" onClick={() => start({ mode: 'learn', id: n })}>{tr('ui.nextL', { title: title(n) })}</button>
            : <button className="main" onClick={() => start({ mode: 'free' })}>{tr('ui.free')}</button>}
        {L.line ? <button onClick={() => start({ mode: 'free', fen: r.fen, side: r.side })}>{tr('ui.on')}</button>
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
  } else if (r.kind === 'friend') {
    body = <>
      <h1>{r.winner ? tr('ui.friendWin', { side: tr('coach.' + (r.winner === 'w' ? 'white' : 'black')) }) : tr('ui.draw')}</h1>
    </>;
    row = <div className="row"><button className="main" onClick={() => start({ mode: 'friend', flip: session.opts.flip })}>{tr('ui.playAgain')}</button>{home}</div>;
    board = <MiniBoard fen={r.fen} />;
  } else if (r.kind === 'safety') {
    body = <><h1>{tr('ui.name')}</h1><p>{r.text}</p></>;
    row = <div className="row">{home}</div>;
  } else {
    const d = due(s).length, rt = r.rating;
    body = <>
      <h1>{r.won == null ? tr('ui.draw') : r.won ? tr('ui.won') : tr('ui.lost')}</h1>
      {rt && <p className="tag">
        {rt.delta > 0 ? tr('ui.rateUp', { n: rt.delta }) : rt.delta < 0 ? tr('ui.rateDown', { n: -rt.delta }) : tr('ui.rateSame')}
        {/* Rounding can leave a helped gain at 0: "a little less" would confuse then. */}
        {rt.helped && rt.delta > 0 && ' ' + tr('ui.rateHelped')}
      </p>}
      <p>{tr('ui.gameN', { n: r.slips.length })}</p>
    </>;
    row = <div className="row">
        {r.id ? <button className="main" onClick={() => start({ mode: 'learn', id: r.id! })}>{tr('ui.again')}</button>
          : d ? <button className="main" onClick={() => start({ mode: 'fix', fen: due(s)[0]!.fen })}>{tr('ui.fixNow')}</button>
            : <button className="main" onClick={() => start({ mode: 'free' })}>{tr('ui.newGame')}</button>}
        {home}
      </div>;
    board = <MiniBoard fen={r.fen} side={r.side} />;
    if (r.slips.length) extra = (
      <section className="moments">
        {r.slips.slice(0, 6).map((m, i) => {
          const text = tr('ui.momentLabel', { played: m.playedSan, best: m.bestSan });
          return (
            <figure key={i}>
              <MiniBoard fen={m.fen} side={r.side} arrows={[[...m.played, '#d63a2e'], [...m.best, '#2f9e6e']]} label={text} />
              <figcaption>{text}</figcaption>
            </figure>
          );
        })}
      </section>
    );
  }
  const badges = 'badges' in r && r.badges && (
    <>
      <h2>{tr('ui.newBadge')}</h2>
      <ul className="newb">{r.badges.map(id => <li key={id}><BadgeIcon id={id} earned />{tr(`badges.${id}.name`)}</li>)}</ul>
    </>
  );
  return <><main id="main" className="tabbed"><section className="hero"><div>{body}{badges}{row}</div>{board}</section>{extra}</main><Tabs here={null} /></>;
}
