// "Send to your coach" on Profile (spec: coach card). The whole card is shown before it is sent; it holds no name.
import { useEffect, useState } from 'react';
import { buildCard, cardMessage, doneSet, newCardId, weakestPart } from '../../core/card.ts';
import { today } from '../../core/srs.ts';
import { LESSON_IDS } from '../../core/lessons.ts';
import { useApp } from '../ctx.tsx';
import { Avatar } from '../bits.tsx';

const dayDate = (d: number) => new Date(d * 864e5);

export function CoachCard() {
  const { s, lang, tr, me, update } = useApp();
  const [copied, setCopied] = useState(false);
  useEffect(() => { if (!s.cardId) update(x => { x.cardId ??= newCardId(); }); }, [s.cardId, update]);
  const d = today();
  // State is changed in place, so the card is built on every render; Profile renders rarely.
  const card = s.cardId ? buildCard(s, s.cardId, d) : null;
  if (!card) return null;
  const msg = cardMessage(card, lang);
  const fmt = new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const part = weakestPart(card.parts);
  const copy = async () => {
    try { await navigator.clipboard.writeText(msg); setCopied(true); }
    catch { const el = document.getElementById('card-msg'); if (el) getSelection()?.selectAllChildren(el); }
  };
  return (
    <>
      <div className="ccard">
        <div className="ccard-who">
          <Avatar a={me.avatar} size={44} />
          <div><strong>{tr('ui.card.head')}</strong><small>{fmt.format(dayDate(d - 6))} – {fmt.format(dayDate(d))}</small></div>
        </div>
        <dl className="week3 four">
          {([['act', card.act], ['les', card.les], ['gam', card.gam], ['fx', card.fix]] as const).map(([k, n]) => (
            <div key={k}><dt>{tr('ui.' + k)}</dt><dd>{n}</dd></div>
          ))}
        </dl>
        <dl className="ccard-rows">
          <div><dt>{tr('ui.puzzleRating')}</dt><dd>{card.pz}</dd></div>
          {card.gr !== undefined && <div><dt>{tr('ui.gameRating')}</dt><dd>{card.gr}</dd></div>}
          {part && <div><dt>{tr('ui.card.weakPart')}</dt><dd>{tr('ui.stages.' + part)}</dd></div>}
          <div><dt>{tr('ui.card.lessons')}</dt><dd>{doneSet(card).size} / {LESSON_IDS.length}</dd></div>
        </dl>
        {card.weak && <p className="ccard-weak"><b>{tr('ui.card.weakRow', { n: card.weakN })}</b> {tr('review.weak.' + card.weak)}</p>}
      </div>
      <p>{tr('ui.card.private')}</p>
      <p id="card-msg" className="rep">{msg}</p>
      <div className="row">
        <button onClick={() => void copy()} aria-live="polite">{copied ? tr('ui.copied') : tr('ui.copy')}</button>
        <a className="btn" href={'https://wa.me/?text=' + encodeURIComponent(msg)} target="_blank" rel="noopener noreferrer">{tr('ui.wa')}</a>
      </div>
    </>
  );
}
