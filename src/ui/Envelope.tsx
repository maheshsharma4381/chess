// The envelope at the end of today's class (spec 2026-12-30 daily journey): sealed until the class is done, then opened with a tap.
import { useEffect, useRef, useState } from 'react';
import { challengePuzzle, famousPuzzle, giftShown, openGift, starTarget } from '../core/gift.ts';
import { capturePool } from '../core/fun/capture.ts';
import type { Hero } from '../core/fun/stars.ts';
import { today } from '../core/srs.ts';
import { loadTheme } from '../content/puzzles.ts';
import type { Options } from '../play/session.ts';
import { useApp, type Ctx } from './ctx.tsx';

/** The picture: a flap and a wax seal with a rook on it. */
function Picture() {
  return <>
    <svg className="flap" viewBox="0 0 320 96" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0h320L160 60z" /><path className="fold-line" d="M0 0l160 60L320 0" /></svg>
    <svg className="seal" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="21" /><path d="M13 33h18l-3-5v-8l4-6h-4v3h-3v-3h-6v3h-3v-3h-4l4 6v8z" /></svg>
  </>;
}

/** Sealed, on today's class card: how many steps are left. */
export function Sealed({ left }: { left: number }) {
  const { tr } = useApp();
  return <div className="env"><Picture /><span>{tr('ui.gift.left', { n: left })}</span></div>;
}

/** The words for what is inside. */
export function giftText(id: string, tr: Ctx['tr']): { title: string; line: string } {
  const [kind, x = ''] = id.split(':') as [string, string?];
  if (kind === 'famous') return { title: tr(`famous.${x}.title`), line: tr(`famous.${x}.line`) };
  return { title: tr(`ui.gift.${kind}.title`), line: tr(`ui.gift.${kind}.line`, { theme: x && kind === 'challenge' ? tr('ui.pzThemes.' + x) : '', piece: kind === 'stars' ? tr('ui.pieces.' + x) : '' }) };
}

/** The envelope the learner has: to open, to play, or played today. Nothing when there is none. */
export function Envelope() {
  const { s, tr, update, start } = useApp();
  const [busy, setBusy] = useState(false), [failed, setFailed] = useState(false);
  const shown = useRef(true), head = useRef<HTMLHeadingElement>(null);
  useEffect(() => { shown.current = true; return () => { shown.current = false; }; }, []);
  const g = s.gift, d = today();
  if (!g || !giftShown(s, d)) return null;

  if (!g.open) return (
    <section className="gift">
      {g.d < d && <h2>{tr('ui.gift.old')}</h2>}
      <button className="env ready" onClick={() => { update(x => openGift(x, d)); requestAnimationFrame(() => head.current?.focus()); }}><Picture /><span>{tr('ui.gift.open')}</span></button>
    </section>
  );

  const play = async () => {
    const [kind, x = ''] = g.id.split(':') as [string, string?];
    const go = (o: Options) => start({ ...o, gift: g.id });
    if (kind === 'famous') return go({ mode: 'set', set: { step: 'ask', list: [famousPuzzle(x)] } });
    if (kind === 'stars') return go({ mode: 'mini', mini: { game: 'stars', piece: x as Hero, n: starTarget(s, x as Hero) } });
    if (kind === 'pawns') return go({ mode: 'mini', mini: { game: 'pawns', level: Math.min(3, (s.fun?.pawns ?? 0) + 1) as 1 | 2 | 3 } });
    if (kind === 'king') return go({ mode: 'mini', mini: { game: 'king', seed: Math.floor(Math.random() * 1e9) } });
    setBusy(true); setFailed(false);
    try {
      const list = await loadTheme(kind === 'capture' ? 'hangingPiece' : x);
      if (!shown.current) return;
      if (kind === 'capture') return go({ mode: 'mini', mini: { game: 'capture' }, pool: capturePool(list) });
      const puzzle = challengePuzzle(list, s.puzzles);
      if (puzzle) go({ mode: 'puzzle', puzzle }); else setFailed(true);
    } catch { if (shown.current) setFailed(true); } finally { if (shown.current) setBusy(false); }
  };
  const t = giftText(g.id, tr);
  return (
    <section className="gift opened" aria-labelledby="gift-h">
      <p className="kicker">{tr('ui.gift.title')}{g.done && ' · ✓ ' + tr('ui.gift.done')}</p>
      <h2 id="gift-h" ref={head} tabIndex={-1}>{t.title}</h2>
      <p>{t.line}</p>
      {failed && <p className="err" role="alert">{tr('ui.gift.offline')}</p>}
      <button className={g.done ? undefined : 'main'} onClick={() => void play()} aria-busy={busy} disabled={busy}>{tr(g.done ? 'ui.gift.again' : 'ui.gift.play')}</button>
    </section>
  );
}
