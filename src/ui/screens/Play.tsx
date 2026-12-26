// Play (PRD 6.2): one main button for a game with the coach; the strength in a chip, everything else folded away.
import { useState } from 'react';
import { due } from '../../core/srs.ts';
import { raw } from '../../content/i18n/index.ts';
import { useApp } from '../ctx.tsx';
import { MiniBoard, Page, Seg } from '../bits.tsx';

export function Play() {
  const { s, lang, tr, update, start, go } = useApp();
  const [flip, setFlip] = useState(false);
  const [strOpen, setStrOpen] = useState(false);
  const [friend, setFriend] = useState(false);
  const d = due(s), strs = raw<string[]>(lang, 'ui.strs');
  return (
    <Page here="play">
      <h1>{tr('ui.tabs.play')}</h1>
      <section className="card play-card" aria-labelledby="coach-h">
        <MiniBoard />
        <div className="play-txt">
          <h2 id="coach-h">{tr('ui.play.title')}</h2>
          {/* Without help the coach does not stop on a mistake, so the card must not promise it. */}
          <p>{tr(s.noHelp ? 'ui.noHelpN' : 'ui.play.sub')}</p>
          <button className="chip" aria-expanded={strOpen} aria-controls="str-pick" onClick={() => setStrOpen(o => !o)}>
            {tr('ui.play.chip', { level: strs[s.level] ?? '' })}
          </button>
        </div>
        {strOpen && <div id="str-pick" className="play-wide">
          <Seg value={s.level} values={[0, 1, 2, 3]} labels={strs} label={tr('ui.str')} onPick={v => { update(x => { x.level = v; }); setStrOpen(false); }} />
        </div>}
        <div className="row play-wide">
          {s.game ? <>
            <button className="main" onClick={() => start({ mode: 'free', resume: s.game! })}>{tr('ui.play.cont')}</button>
            <button onClick={() => start({ mode: 'free' })}>{tr('ui.newGame')}</button>
          </> : <button className="main" onClick={() => start({ mode: 'free' })}>{tr('ui.play.start')}</button>}
        </div>
        <details className="play-wide">
          <summary>{tr('ui.play.more')}</summary>
          <button className="switch" role="switch" aria-checked={s.noHelp} onClick={() => update(x => { x.noHelp = !x.noHelp; })}>
            <span><strong>{tr('ui.noHelp')}</strong><small>{tr('ui.noHelpN')}</small></span><b aria-hidden="true" />
          </button>
        </details>
      </section>
      <div className="duo">
        <button className="tile" aria-expanded={friend} aria-controls="friend-panel" onClick={() => setFriend(o => !o)}>
          <i className="wn" aria-hidden="true" /><span><strong>{tr('ui.play.friend')}</strong>{tr('ui.play.friendN')}</span>
        </button>
        {d.length
          ? <button className="tile" onClick={() => start({ mode: 'fix', fen: d[0]!.fen })}><i className="bn" aria-hidden="true" /><span><strong>{tr('ui.fix')}</strong>{tr('ui.fixN', { n: d.length })}</span></button>
          : <div className="tile"><i className="bn" aria-hidden="true" /><span><strong>{tr('ui.fix')}</strong>{tr('ui.fix0')}</span></div>}
      </div>
      <button className="tile" onClick={() => go('puzzles')}>
        <i className="bq" aria-hidden="true" /><span><strong>{tr('ui.pz')}</strong>{tr('ui.pzRating', { n: s.puzzles.rating })} · {tr('ui.pzSolved', { n: s.puzzles.solved })}</span>
      </button>
      {friend && <section id="friend-panel" className="card" aria-label={tr('ui.friend')}>
        <p>{tr('ui.flipQ')}</p>
        <Seg value={flip} values={[false, true]} labels={raw(lang, 'ui.yes')} label={tr('ui.flipQ')} onPick={setFlip} />
        <button onClick={() => start({ mode: 'friend', flip })}>{tr('ui.begin')}</button>
      </section>}
    </Page>
  );
}
