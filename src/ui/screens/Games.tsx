// खेल का मैदान (spec 2026-12-27 fun games, section 1): four short games, a boss per stage, and the cards.
import { STAGES } from '../../core/lessons.ts';
import { HEROES, STAR_LEVELS, type Hero } from '../../core/fun/stars.ts';
import { bossOpen, CARD_IDS, cardsOf, gameOpen, starKey, starOpen, starTotal } from '../../core/fun/progress.ts';
import { captureStars } from '../../core/fun/capture.ts';
import type { AppState } from '../../core/types.ts';
import { useApp } from '../ctx.tsx';
import { useOpenFun } from '../useOpenFun.ts';
import { Page, Stars } from '../bits.tsx';

/** The level a piece button opens: the first open level still short of three stars, else the last open one. */
function nextStar(s: AppState, p: Hero): number {
  let last = 1;
  for (let n = 1; n <= STAR_LEVELS; n++) {
    if (!starOpen(s, p, n)) break;
    last = n;
    if ((s.fun?.stars[starKey(p, n)] ?? 0) < 3) return n;
  }
  return last;
}

export function Games() {
  const { s, tr, go } = useApp();
  const open = useOpenFun();
  const f = s.fun, total = starTotal(s), pawnNext = Math.min(3, (f?.pawns ?? 0) + 1) as 1 | 2 | 3;
  const head = (id: string, icon: string) => <>
    <span className="g-ico" aria-hidden="true"><i className={icon} /></span>
    <div className="g-txt"><h2>{tr(`ui.fun.games.${id}.name`)}</h2><span>{tr(`ui.fun.games.${id}.rule`)}</span></div>
  </>;
  const stars = (n: number) => <Stars n={n} label={tr('ui.starsLabel', { n })} />;
  return (
    <Page here="games">
      <h1>{tr('ui.fun.title')}</h1>
      <p className="sub">{tr('ui.fun.sub')}</p>
      <button className="g-cards" onClick={() => go('cards')}>{tr('ui.fun.cardsB', { n: cardsOf(s).length, total: CARD_IDS.length })}</button>
      <section className="games" aria-label={tr('ui.fun.title')}>
        <div className="game" data-game="stars">
          <div className="g-row">{head('stars', 'wn')}<span className="g-score">{tr('ui.fun.starTotal', total)}</span></div>
          <div className="g-pick">
            {HEROES.map(p => {
              const n = nextStar(s, p);
              return <button key={p} aria-label={tr('ui.fun.pick', { piece: tr('ui.pieces.' + p), n })} onClick={() => open.stars(p, n)}>
                <i className={'w' + p} aria-hidden="true" /><span>{tr('ui.fun.level', { n })}</span>
              </button>;
            })}
          </div>
        </div>
        <div className="game" data-game="pawns">
          <div className="g-row">{head('pawns', 'wp')}{stars(f?.pawns ?? 0)}</div>
          <button className="g-go" aria-label={`${tr('ui.fun.games.pawns.name')}, ${tr('ui.fun.level', { n: pawnNext })}`} onClick={() => open.pawns(pawnNext)} />
        </div>
        <div className="game" data-game="capture">
          <div className="g-row">{head('capture', 'bn')}{stars(captureStars(f?.capture ?? 0))}</div>
          <button className="g-go" aria-label={tr('ui.fun.games.capture.name')} onClick={() => void open.capture()} aria-busy={open.busy === 'capture'} disabled={!!open.busy} />
        </div>
        <div className={'game' + (gameOpen(s, 'king') ? '' : ' locked')} data-game="king">
          <div className="g-row">{head('king', 'wk')}{gameOpen(s, 'king') ? stars(f?.king ?? 0) : <span className="g-lock">{tr('ui.fun.games.king.locked')}</span>}</div>
          <button className="g-go" aria-label={tr('ui.fun.games.king.name')} onClick={open.king} disabled={!gameOpen(s, 'king')} />
        </div>
        {open.missing && <p role="alert">{tr('ui.fun.offline')}</p>}
        <h2 className="g-h">{tr('ui.fun.bossH')}</h2>
        {STAGES.map(st => {
          const b = bossOpen(s, st), won = !!f?.boss[st];
          return <div key={st} className={'game boss' + (won ? ' won' : '') + (b.open ? '' : ' locked')} data-boss={st}>
            <div className="g-row">
              <span className="g-ico" aria-hidden="true">👑</span>
              <div className="g-txt"><h3>{tr('ui.fun.boss.' + st)}</h3>
                <span>{won ? tr('ui.fun.bossWon') : b.open ? tr('ui.fun.bossReady') : tr('ui.fun.bossLocked', { stage: tr('ui.stages.' + st), done: b.done, total: b.total })}</span>
              </div>
            </div>
            <button className="g-go" aria-label={tr('ui.fun.bossLabel', { name: tr('ui.fun.boss.' + st) })} disabled={!b.open || !!open.busy} onClick={() => void open.boss(st)} />
          </div>;
        })}
      </section>
    </Page>
  );
}
