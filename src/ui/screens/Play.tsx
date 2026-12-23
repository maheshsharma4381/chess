import { useState } from 'react';
import { due } from '../../core/srs.ts';
import { raw } from '../../content/i18n/index.ts';
import { useApp } from '../ctx.tsx';
import { Page, Seg } from '../bits.tsx';

export function Play() {
  const { s, lang, tr, update, start } = useApp();
  const [flip, setFlip] = useState(false);
  const d = due(s);
  return (
    <Page here="play">
      <h1>{tr('ui.tabs.play')}</h1>
      <section className="card" aria-labelledby="coach-h">
        <h2 id="coach-h">{tr('ui.free')}</h2>
        <p>{tr(s.game ? 'ui.contN' : 'ui.freeN')}</p>
        <div className="row">
          {s.game && <button className="main" onClick={() => start({ mode: 'free', resume: s.game! })}>{tr('ui.cont')}</button>}
          <button className={s.game ? '' : 'main'} onClick={() => start({ mode: 'free' })}>{tr('ui.newGame')}</button>
        </div>
        <h3>{tr('ui.str')}</h3>
        <Seg value={s.level} values={[0, 1, 2, 3]} labels={raw(lang, 'ui.strs')} label={tr('ui.str')} onPick={v => update(x => { x.level = v; })} />
        <button className="switch" role="switch" aria-checked={s.noHelp} onClick={() => update(x => { x.noHelp = !x.noHelp; })}>
          <span><strong>{tr('ui.noHelp')}</strong><small>{tr('ui.noHelpN')}</small></span><b aria-hidden="true" />
        </button>
      </section>
      <section className="card" aria-labelledby="friend-h">
        <h2 id="friend-h">{tr('ui.friend')}</h2>
        <p>{tr('ui.flipQ')}</p>
        <Seg value={flip} values={[false, true]} labels={raw(lang, 'ui.yes')} label={tr('ui.flipQ')} onPick={setFlip} />
        <button className="main" onClick={() => start({ mode: 'friend', flip })}>{tr('ui.begin')}</button>
      </section>
      {d.length
        ? <button className="tile" onClick={() => start({ mode: 'fix', fen: d[0]!.fen })}><i className="bn" aria-hidden="true" /><span><strong>{tr('ui.fix')}</strong>{tr('ui.fixN', { n: d.length })}</span></button>
        : <div className="tile"><i className="bn" aria-hidden="true" /><span><strong>{tr('ui.fix')}</strong>{tr('ui.fix0')}</span></div>}
    </Page>
  );
}
