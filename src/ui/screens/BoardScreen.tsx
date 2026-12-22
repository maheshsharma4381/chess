// The board screen (PRD 6.3): only the board. Tools show only while listening or typing.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { pick } from '../../content/i18n/index.ts';
import { useApp } from '../ctx.tsx';
import { ArrowShape } from '../bits.tsx';

const FILES = 'abcdefgh';
const squares = (side: 'w' | 'b') => {
  const o: string[] = [];
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) o.push(side === 'w' ? FILES[f]! + (8 - r) : FILES[7 - f]! + (r + 1));
  return o;
};

export function BoardScreen() {
  const { session, s, lang, tr, go, listener, micOk, voiceOk, tick } = useApp();
  const [sel, setSel] = useState<string | null>(null);
  const [focus, setFocus] = useState('e2');
  const [listening, setListening] = useState(false);
  const [typing, setTyping] = useState(false);
  const boardRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLInputElement>(null);
  const drag = useRef<{ s: string; was: boolean; x: number; y: number; el: HTMLElement | null; go?: boolean } | null>(null);
  const dragged = useRef(false);
  const all = squares(session.side);
  const targets = sel ? session.legalTargets(sel) : [];
  const mine = (sq: string) => session.pieceAt(sq)?.color === session.side;

  // A new position clears a selection that is no longer legal.
  useEffect(() => { if (sel && !mine(sel)) setSel(null); }, [tick]); // eslint-disable-line react-hooks/exhaustive-deps

  const play = useCallback((from: string, to: string, byDrag = false) => {
    dragged.current = byDrag; setSel(null); void session.play(from, to);
  }, [session]);

  const choose = (sq: string) => {
    if (session.busy) return;
    if (sel && sel !== sq && targets.some(t => t.to === sq)) return play(sel, sq);
    setSel(mine(sq) && sel !== sq ? sq : null);
  };

  // Slide the piece that just moved (not after a drag).
  const lastKey = session.last.join('');
  useLayoutEffect(() => {
    const [from, to] = session.last;
    if (!from || !to || dragged.current) { dragged.current = false; return; }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const a = all.indexOf(from), b = all.indexOf(to);
    const el = boardRef.current?.querySelector<HTMLElement>(`[data-s="${to}"] i`);
    if (!el || a < 0 || b < 0) return;
    const dx = (a % 8) - (b % 8), dy = Math.floor(a / 8) - Math.floor(b / 8);
    el.parentElement!.style.zIndex = '3';
    el.animate([{ transform: `translate(${dx * 100}%,${dy * 100}%)` }, { transform: 'none' }], { duration: 230, easing: 'ease-out' })
      .finished.then(() => { el.parentElement && (el.parentElement.style.zIndex = ''); }, () => {});
  }, [lastKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- listening and typing ----
  const closeBox = () => setTyping(false);
  const openMic = useCallback(() => {
    session.hush();
    if (!micOk) { setTyping(true); setTimeout(() => textRef.current?.focus(), 0); return; }
    setListening(true);
    void listener.listen({ lang }).then(text => {
      setListening(false);
      if (text.trim()) void session.hear(text.trim());
      else void session.say(pick(lang, 'coach.unheard'));
    }, () => { setListening(false); setTyping(true); });
  }, [session, micOk, listener, lang]);
  const endMic = useCallback(() => listener.stop(), [listener]);
  const stopTools = () => { if (listening) { listener.stop(); setListening(false); } closeBox(); };
  const leave = useCallback(() => { listener.stop(); session.stop(); go('home'); }, [listener, session, go]);

  useEffect(() => () => listener.stop(), [listener]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.target === textRef.current) { if (e.key === 'Escape') closeBox(); return; }
      if (e.key === 'Escape') { e.preventDefault(); return leave(); }
      if ((e.target as HTMLElement)?.closest?.('#tools')) return;
      if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) { if (listening) endMic(); else openMic(); } return; }
      const step = ({ ArrowUp: -8, ArrowDown: 8, ArrowLeft: -1, ArrowRight: 1 } as Record<string, number>)[e.key];
      if (step) {
        e.preventDefault();
        const cur = all.indexOf((document.activeElement as HTMLElement)?.dataset?.s ?? '');
        const i = cur < 0 ? all.indexOf(focus) : cur, j = i + step;
        if (j < 0 || j > 63 || (Math.abs(step) === 1 && Math.floor(j / 8) !== Math.floor(i / 8))) return;
        setFocus(all[j]!);
        boardRef.current?.querySelector<HTMLElement>(`[data-s="${all[j]}"]`)?.focus();
      }
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [all, focus, listening, openMic, endMic, leave]);

  // ---- drag ----
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = drag.current; if (!d || !d.el) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (Math.hypot(dx, dy) > 6) d.go = true;
      if (d.go) { d.el.parentElement!.style.zIndex = '4'; d.el.style.transform = `translate(${dx}px,${dy}px)`; }
    };
    const up = (e: PointerEvent) => {
      const d = drag.current; if (!d) return; drag.current = null;
      if (d.el) { d.el.style.transform = ''; d.el.parentElement!.style.zIndex = ''; }
      if (!d.go) { if (d.was) setSel(null); return; }
      const r = boardRef.current!.getBoundingClientRect();
      const x = Math.floor((e.clientX - r.left) / r.width * 8), y = Math.floor((e.clientY - r.top) / r.height * 8);
      const to = x >= 0 && x < 8 && y >= 0 && y < 8 ? all[y * 8 + x]! : d.s;
      if (to !== d.s && session.legalTargets(d.s).some(t => t.to === to)) play(d.s, to, true);
    };
    const cancel = () => { const d = drag.current; drag.current = null; if (d?.el) { d.el.style.transform = ''; d.el.parentElement!.style.zIndex = ''; } };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', cancel);
    return () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', cancel); };
  }, [all, session, play]);

  const down = (e: React.PointerEvent, sq: string) => {
    if (e.button !== 0 || session.busy) return;
    if (mine(sq)) {
      const was = sel === sq; setSel(sq); setFocus(sq);
      drag.current = { s: sq, was, x: e.clientX, y: e.clientY, el: (e.currentTarget as HTMLElement).querySelector('i') };
    } else choose(sq);
  };

  const xy = (sq: string): [number, number] => { const i = all.indexOf(sq); return [(i % 8) + 0.5, Math.floor(i / 8) + 0.5]; };
  const label = (sq: string) => {
    const p = session.pieceAt(sq);
    return sq + (p ? ', ' + tr('ui.' + (p.color === 'w' ? 'white' : 'black')) + ' ' + tr('ui.pieces.' + p.type) : '');
  };
  const state = listening ? 'hear' : session.mood === 'idle' ? '' : session.mood;
  const showCap = s.captions || !voiceOk;
  const tools = listening || typing;

  return (
    <div id="game" data-s={state} onClick={e => {
      const t = e.target as HTMLElement;
      if (t.closest('#stage') || t.closest('#tools') || t.closest('#ask')) return;
      if (listening) endMic(); else openMic();
    }}>
      <h1 className="sr">{tr('ui.boardLabel')}</h1>
      <div id="tools" hidden={!tools}>
        <button onClick={() => { stopTools(); leave(); }}>{tr('ui.home')}</button>
        <button onClick={() => { stopTools(); void session.hint(); }}>{tr('ui.hint')}</button>
        <button onClick={() => { stopTools(); session.takeBack(); }}>{tr('ui.undo')}</button>
      </div>
      <div id="stage">
        <div id="board" ref={boardRef} role="grid" aria-label={tr('ui.boardLabel')}>
          {all.map((sq, i) => {
            const p = session.pieceAt(sq), t = targets.find(x => x.to === sq);
            const cls = 'q' + ((FILES.indexOf(sq[0]!) + Number(sq[1])) % 2 ? ' d' : '') + (session.last.includes(sq) ? ' last' : '') +
              (sel === sq ? ' sel' : '') + (session.bad.includes(sq) ? ' bad' : '') + (t ? ' to' + (t.capture ? ' cap' : '') : '');
            return (
              <button key={sq} data-s={sq} className={cls} aria-label={label(sq)} aria-pressed={sel === sq} tabIndex={sq === focus ? 0 : -1}
                onPointerDown={e => down(e, sq)} onFocus={() => setFocus(sq)}
                onClick={e => { if (e.detail === 0) choose(sq); }}>
                {p && <i className={p.color + p.type} />}
                {i > 55 && <span className="f" aria-hidden="true">{sq[0]}</span>}
                {i % 8 === 0 && <span className="r" aria-hidden="true">{sq[1]}</span>}
              </button>
            );
          })}
        </div>
        <svg id="arrow" viewBox="0 0 8 8" aria-hidden="true">
          {session.arrow && <ArrowShape from={xy(session.arrow[0])} to={xy(session.arrow[1])} colour="#2f9e6e" width={0.17} head={0.24} />}
        </svg>
        <div id="ring" />
        <p id="cap" className={showCap ? '' : 'quiet'} aria-live="polite" hidden={typing}>{session.caption}</p>
        <form id="ask" hidden={!typing} onSubmit={e => {
          e.preventDefault();
          const v = textRef.current!.value.trim(); textRef.current!.value = ''; closeBox();
          if (v) void session.hear(v);
        }}>
          <label className="sr" htmlFor="txt">{tr('ui.askLabel')}</label>
          <input id="txt" ref={textRef} type="text" autoComplete="off" enterKeyHint="send" placeholder={tr('ui.ask')} />
        </form>
      </div>
    </div>
  );
}
