// मेरे पत्ते (spec 2026-12-27 fun games, section 9): one card per lesson, game and boss; a locked card says how to earn it.
import { useEffect, useRef, useState } from 'react';
import { LESSONS } from '../../core/lessons.ts';
import { CARD_IDS, cardsOf } from '../../core/fun/progress.ts';
import { useApp } from '../ctx.tsx';
import { cardText, type CardText } from '../cardText.ts';
import { Page } from '../bits.tsx';

export function Cards() {
  const { s, tr, lang } = useApp();
  const got = new Set(cardsOf(s));
  const [big, setBig] = useState<CardText | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null), close = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (big) close.current?.focus(); }, [big]);
  const shut = () => { setBig(null); opener.current?.focus(); };
  const how = (c: CardText) => c.kind === 'lesson' ? tr('ui.fun.cards.lockLesson', { title: LESSONS[c.id]!.text[lang].title })
    : c.kind === 'game' ? tr('ui.fun.cards.lockGame', { game: tr(`ui.fun.games.${c.id}.name`) })
    : tr('ui.fun.cards.lockBoss', { stage: tr('ui.stages.' + c.id) });
  return (
    <Page here="cards">
      <h1 className="cards-h">{tr('ui.fun.cards.title')} <span>{tr('ui.fun.cards.count', { n: got.size, total: CARD_IDS.length })}</span></h1>
      <ul className="cards">
        {CARD_IDS.map(id => {
          const c = cardText(id, tr, lang);
          if (!got.has(id)) {
            const h = how(c);
            return <li key={id}><div className="pcard locked" role="img" aria-label={tr('ui.fun.cards.locked', { how: h })}><span aria-hidden="true">{h}</span></div></li>;
          }
          return <li key={id}>
            <button className={'pcard ' + c.kind} onClick={e => { opener.current = e.currentTarget; setBig(c); }}>
              <i className={c.piece} aria-hidden="true" /><b>{c.title}</b><span>{c.line}</span>
            </button>
          </li>;
        })}
      </ul>
      {big && <div className="pcard-veil" onClick={shut}>
        <div className={'pcard big ' + big.kind} role="dialog" aria-modal="true" aria-labelledby="card-big-h" onClick={e => e.stopPropagation()}
          onKeyDown={e => {
            // Escape closes only this view: preventDefault keeps the app's own Escape (go back) away. Tab stays on the one button.
            if (e.key === 'Escape' || e.key === 'Tab') e.preventDefault();
            if (e.key === 'Escape') shut();
          }}>
          <i className={big.piece} aria-hidden="true" />
          <h2 id="card-big-h">{big.title}</h2>
          <p>{big.line}</p>
          <button ref={close} className="main" onClick={shut}>{tr('ui.fun.cards.close')}</button>
        </div>
      </div>}
    </Page>
  );
}
