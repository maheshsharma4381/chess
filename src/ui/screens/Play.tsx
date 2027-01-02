// Play (PRD 6.2): one main button for a game with the coach; the strength in a chip, everything else folded away.
import { useState } from 'react';
import { raw } from '../../content/i18n/index.ts';
import { useApp } from '../ctx.tsx';
import { MiniBoard, Page, Seg } from '../bits.tsx';
import { LadderFace } from '../LadderFace.tsx';
import { Dots, useCoachNames } from './Ladder.tsx';
import { friendGame } from '../../cloud/load.ts';
import { readSeat } from '../friend/seat.ts';
import { ladderOf, OPEN } from '../../core/ladder.ts';

export function Play() {
  const { s, lang, tr, me, update, start, go } = useApp();
  const [strOpen, setStrOpen] = useState(false);
  const [flip, setFlip] = useState(false), [friend, setFriend] = useState(false);
  const strs = raw<string[]>(lang, 'ui.strs');
  const L = ladderOf(s), up = L.won.length, names = useCoachNames(), at = L.game?.ladder ?? Math.min(up, OPEN - 1);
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
      <button className="tile ltile" onClick={() => go('ladder')}>
        <LadderFace n={at} />
        <span><strong>{tr('ui.ladder.title')}</strong>{L.game ? tr('ui.ladder.tileOpen', { name: names[at] }) : up >= OPEN ? tr('ui.ladder.tileDone') : tr('ui.ladder.tile', { name: names[at] })}
          {!L.game && up < OPEN && <Dots last={L.last} />}</span>
      </button>
      <div className="duo">
        {/* A friend on another phone needs the server; without it, two players on one phone. */}
        {friendGame() ? <button className="tile" onClick={() => go('friend')}>
          <i className="wn" aria-hidden="true" /><span><strong>{tr('ui.play.friend')}</strong>{tr(readSeat(me.id)?.id ? 'ui.friendLive.cont' : 'ui.friendLive.tile')}</span>
        </button> : <button className="tile" aria-expanded={friend} aria-controls="friend-panel" onClick={() => setFriend(o => !o)}>
          <i className="wn" aria-hidden="true" /><span><strong>{tr('ui.play.friend')}</strong>{tr('ui.play.friendN')}</span>
        </button>}
        <button className="tile" onClick={() => go('puzzles')}>
          <i className="bq" aria-hidden="true" /><span><strong>{tr('ui.pz')}</strong>{tr('ui.ratingN', { n: s.puzzles.rating })}</span>
        </button>
      </div>
      {friend && <section id="friend-panel" className="card" aria-label={tr('ui.friend')}>
        <p>{tr('ui.flipQ')}</p>
        <Seg value={flip} values={[false, true]} labels={raw(lang, 'ui.yes')} label={tr('ui.flipQ')} onPick={setFlip} />
        <button onClick={() => start({ mode: 'friend', flip })}>{tr('ui.begin')}</button>
      </section>}
    </Page>
  );
}
