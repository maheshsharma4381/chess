// The board screen (PRD 6.3): the board, and under it the coach (face and last words) and four buttons.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { pick, raw } from '../../content/i18n/index.ts';
import { giftText } from '../Envelope.tsx';
import { useApp } from '../ctx.tsx';
import { ArrowShape, Avatar, Tabs } from '../bits.tsx';
import { Ico, MoveStrip, PlayerRow } from '../game/Moves.tsx';
import { CoachFace } from '../CoachFace.tsx';
import { LadderFace } from '../LadderFace.tsx';
import { coachState, ladderOf, winsIn } from '../../core/ladder.ts';
import { useCoachNames } from './Ladder.tsx';
import { coachLine } from '../coachLine.ts';
import { makeSounds } from '../sound.ts';
import { LESSONS } from '../../core/lessons.ts';

const FILES = 'abcdefgh';
const sounds = makeSounds(); // one audio context for every visit to the board

export type Drag = { id: number; s: string; was: boolean; x: number; y: number; el: HTMLElement | null; go?: boolean; ghost?: HTMLElement; size?: number };

/** The dragged piece is drawn flat, outside the tilted board, so that it stays under the finger. */
export function lift(d: Drag) {
  const g = d.ghost = document.createElement('i');
  d.size = d.el!.parentElement!.getBoundingClientRect().width;
  g.id = 'ghost'; g.className = d.el!.className;
  g.style.width = g.style.height = `${d.size}px`;
  document.body.append(g);
  d.el!.style.visibility = 'hidden';
}
/** Puts the piece back, however the drag ended. */
export function land(d: Drag | null) {
  d?.ghost?.remove();
  if (d?.el) d.el.style.visibility = '';
}
export const squares = (side: 'w' | 'b') => {
  const o: string[] = [];
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) o.push(side === 'w' ? FILES[f]! + (8 - r) : FILES[7 - f]! + (r + 1));
  return o;
};

export function BoardScreen() {
  const { session, s, lang, tr, back, origin, listener, micOk, tick, update, me } = useApp();
  const [sel, setSel] = useState<string | null>(null);
  const [focus, setFocus] = useState('e2');
  const [listening, setListening] = useState(false);
  const [typing, setTyping] = useState(false);
  const [refused, setRefused] = useState(false); // the microphone was refused on this visit: Speak becomes Type
  const [now, setNow] = useState(() => Date.now());
  const boardRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLInputElement>(null);
  const drag = useRef<Drag | null>(null);
  const dragged = useRef(false);
  const heard = useRef(session.sound.n);
  const all = squares(session.view);
  const targets = sel ? session.legalTargets(sel) : [];
  // Looking back through the game: null is the game itself; the board of an earlier move cannot be played on.
  const [ply, setPly] = useState<number | null>(null);
  const moves = session.moves, lists = session.listsMoves;
  useEffect(() => { setPly(null); }, [moves.length]);
  const old = useMemo(() => ply === null || !moves.length ? null : new Chess(ply ? moves[ply - 1]!.after : moves[0]!.before, { skipValidation: true }), [ply, moves.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const at = ply ?? moves.length, seen = old ? moves.slice(0, at) : moves;
  const look = (n: number) => { setSel(null); setPly(n >= moves.length ? null : Math.max(0, n)); };
  const pieceOn = (sq: string) => old ? old.get(sq as never) ?? null : session.pieceAt(sq);
  const last: string[] = old ? (at ? [moves[at - 1]!.from, moves[at - 1]!.to] : []) : session.last;
  const mine = (sq: string) => !old && session.pieceAt(sq)?.color === session.side;

  // The rush clock redraws a few times a second while a run is on.
  const running = !!session.rushInfo || session.gameBar?.game === 'capture';
  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const h = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(h);
  }, [running]);

  // A new position clears a selection that is no longer legal.
  useEffect(() => { if (sel && !mine(sel)) setSel(null); }, [tick]); // eslint-disable-line react-hooks/exhaustive-deps

  // The one-time Speak tip: tapping it, tapping Speak or the learner's first move puts it away for good.
  // The placement test teaches nothing: no Speak, so no questions to the coach, and no tip for it.
  const testing = session.opts.mode === 'test';
  // The coach test too: a spoken command would start something else.
  const mute = testing || session.trial;
  const tip = !mute && !s.tips.includes('speak');
  const tipSeen = useCallback(() => { if (!s.tips.includes('speak')) update(x => { x.tips = [...x.tips, 'speak']; }); }, [s, update]);

  const play = useCallback((from: string, to: string, byDrag = false) => {
    dragged.current = byDrag; setSel(null); tipSeen(); void session.play(from, to);
  }, [session, tipSeen]);

  const choose = (sq: string) => {
    if (old) return look(moves.length);
    if (session.busy) return;
    if (sel && sel !== sq && targets.some(t => t.to === sq)) return play(sel, sq);
    setSel(mine(sq) && sel !== sq ? sq : null);
  };

  useEffect(() => {
    if (heard.current === session.sound.n) return;
    heard.current = session.sound.n;
    if (s.sounds) sounds.play(session.sound.kind);
  }, [session.sound.n]); // eslint-disable-line react-hooks/exhaustive-deps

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
    el.animate([{ translate: `${dx * 100}% ${dy * 100}%` }, { translate: '0% 0%' }], { duration: 230, easing: 'ease-out' })
      .finished.then(() => { el.parentElement && (el.parentElement.style.zIndex = ''); }, () => {});
  }, [lastKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- listening and typing ----
  // Blur too: a hidden box that keeps focus would swallow the next Escape, so it would not leave the board.
  const closeBox = () => { textRef.current?.blur(); setTyping(false); };
  const canMic = micOk && !refused;
  const openBox = useCallback(() => setTyping(true), []);
  // Focus once the box is shown: after a refused microphone the box opens outside a click, so React draws it later.
  useEffect(() => { if (typing) textRef.current?.focus(); }, [typing]);
  const openMic = useCallback(() => {
    session.hush();
    if (!canMic) return openBox();
    setListening(true);
    void listener.listen({ lang }).then(text => {
      setListening(false);
      if (text.trim()) void session.hear(text.trim());
      else void session.say(pick(lang, 'coach.unheard'));
    }, () => { setListening(false); setRefused(true); openBox(); });
  }, [session, canMic, listener, lang, openBox]);
  const endMic = useCallback(() => listener.stop(), [listener]);
  const stopTools = () => { if (listening) { listener.stop(); setListening(false); } closeBox(); };
  const leave = useCallback(() => { listener.stop(); back(); }, [listener, back]);

  useEffect(() => () => listener.stop(), [listener]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.target === textRef.current) { if (e.key === 'Escape') closeBox(); return; }
      if (e.key === 'Escape') { e.preventDefault(); return leave(); }
      if ((e.target as HTMLElement)?.closest?.('#tools')) return;
      if (e.code === 'Space' && !mute) { e.preventDefault(); if (!e.repeat) { if (listening) endMic(); else openMic(); } return; }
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
  }, [all, focus, listening, openMic, endMic, leave, mute]);

  // ---- drag ----
  useEffect(() => {
    // Only the pointer that started the drag moves it: a second finger or a resting palm is ignored.
    const move = (e: PointerEvent) => {
      const d = drag.current; if (!d || !d.el || e.pointerId !== d.id) return;
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) d.go = true;
      if (!d.go) return;
      if (!d.ghost) lift(d);
      // Centred on the pointer, raised a little so it reads as picked up.
      d.ghost!.style.translate = `${e.clientX - d.size! / 2}px ${e.clientY - d.size! * 0.65}px`;
    };
    const up = (e: PointerEvent) => {
      const d = drag.current; if (!d || e.pointerId !== d.id) return; drag.current = null;
      land(d);
      if (!d.go) { if (d.was) setSel(null); return; }
      // The browser's own hit test follows the tilt. Pieces take no pointer events, so this finds the square.
      const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('.q[data-s]');
      const to = hit?.dataset.s ?? d.s;
      if (to !== d.s && session.legalTargets(d.s).some(t => t.to === to)) play(d.s, to, true);
    };
    const cancel = (e: PointerEvent) => { if (drag.current?.id !== e.pointerId) return; land(drag.current); drag.current = null; };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', cancel);
    return () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', cancel); };
  }, [all, session, play]);
  // Leaving the board in the middle of a drag takes the ghost with it.
  useEffect(() => () => land(drag.current), []);

  const down = (e: React.PointerEvent, sq: string) => {
    if (e.button !== 0) return;
    // A tap on the board of an earlier move goes back to the game.
    if (old) return look(moves.length);
    if (session.busy) return;
    // A second finger while a drag is on is ignored. A primary pointer means no other is down, so a drag left over
    // from a lost pointerup cannot block the board.
    if (drag.current && drag.current.id !== e.pointerId && !e.isPrimary) return;
    land(drag.current);
    if (mine(sq)) {
      const was = sel === sq; setSel(sq); setFocus(sq);
      drag.current = { id: e.pointerId, s: sq, was, x: e.clientX, y: e.clientY, el: (e.currentTarget as HTMLElement).querySelector('i') };
    } else choose(sq);
  };

  const xy = (sq: string): [number, number] => { const i = all.indexOf(sq); return [(i % 8) + 0.5, Math.floor(i / 8) + 0.5]; };
  const label = (sq: string) => {
    const p = pieceOn(sq);
    const mk = session.mark(sq);
    return sq + (p ? ', ' + tr('ui.' + (p.color === 'w' ? 'white' : 'black')) + ' ' + tr('ui.pieces.' + p.type) : '') + (mk ? ', ' + tr('ui.fun.mark.' + mk) : '');
  };
  const state = listening ? 'hear' : session.mood === 'idle' ? '' : session.mood;
  const line = coachLine({ caption: session.caption, mood: session.mood, busy: session.busy, over: session.over, friend: session.isFriend, turn: session.turn });
  // In a lesson: its title, the goal and how far along it is (PRD 6.3).
  const goal = session.goalProgress;
  // A step of today's class reads "{idea} · {step}" (spec 2026-12-27); a lesson its title.
  const clsId = session.opts.cls && s.cls?.id;
  const title = !goal ? '' : clsId ? `${LESSONS[clsId]?.text[lang].title ?? ''} · ${tr('ui.cls.step.' + session.opts.cls)}`
    : session.opts.gift ? giftText(session.opts.gift, tr).title : session.opts.exam ? tr('ui.exam.title', { n: session.opts.exam.n }) : testing ? tr('ui.wlc.testTitle') : session.opts.id ? LESSONS[session.opts.id]?.text[lang].title ?? '' : '';
  const counted = goal && (goal.kind === 'collect' || goal.kind === 'line' || goal.kind === 'recall');
  // In a Puzzle Rush: the clock, the score and the lives left (PRD 6.3).
  const rush = session.rushInfo;
  const secs = (ends: number) => Math.max(0, Math.ceil((ends - now) / 1000));
  const fmt = (n: number) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
  const left = rush ? secs(rush.ends) : 0;
  const clock = fmt(left);
  // A game from खेल का मैदान: its bar in the lesson bar's place (PRD 6.3).
  const bar = session.gameBar;
  // A game of the ladder: who it is against, and how many wins so far (spec 2026-12-30 coach ladder).
  const foe = session.ladder, names = useCoachNames();
  // Where the exit button goes: the tab, or the game review that "try it yourself" came from.
  const place = session.opts.reviewId ? tr('ui.review') : testing && !session.opts.exam ? tr('ui.wlc.back') : session.opts.from === 'games' ? tr('ui.fun.title') : session.trial ? tr('ui.trial.title') : session.opts.from ? tr('ui.ladder.all') : tr('ui.tabs.' + origin);

  // The two players: the coach (or the other colour of a one-phone game) above, the learner below.
  const view = session.view, foeC = view === 'w' ? 'b' : 'w', colourName = (c: 'w' | 'b') => tr(c === 'w' ? 'review.white' : 'review.black');
  const coachName = foe !== null ? names[foe]! : tr('ui.coach.face');
  const coachPic = foe === null ? <CoachFace state={state} label={tr('ui.coach.face')} /> : <span className="face" data-s={state}><LadderFace n={foe} label={names[foe]} /></span>;
  const kingPic = (c: 'w' | 'b') => <span className={'av k ' + c} aria-hidden="true"><i className={c + 'k'} /></span>;
  const friendly = session.isFriend, turnOf = (c: 'w' | 'b') => !session.over && session.turn === c;

  // Questions to tap, for a learner who does not know what to ask; never in a game without help.
  const asks = !mute && !typing && session.canHint && ['free', 'learn', 'fix'].includes(session.opts.mode);
  const lastM = moves.at(-1), idle = lists && !old && !session.caption && session.mood === 'idle' && lastM;
  return (
    <><div id="game" data-s={state} className={[goal || rush || bar || foe !== null ? 'lesson' : '', rush ? 'rush' : '', tip ? 'tipping' : '', lists ? 'vs' : ''].join(' ').trim() || undefined}>
      <h1 className="sr">{tr('ui.boardLabel')}</h1>
      {lists && <PlayerRow pos="foe" name={friendly ? colourName(foeC) : coachName} picture={friendly ? kingPic(foeC) : coachPic} colour={foeC} moves={seen}
        turn={turnOf(foeC)} sub={friendly ? '' : foe === null ? raw<string[]>(lang, 'ui.strs')[s.level] : tr('ui.ladder.bar')} />}
      {lists && <PlayerRow pos="own" name={friendly ? colourName(view) : me.name} picture={friendly ? kingPic(view) : <Avatar a={me.avatar} size={36} />} colour={view} moves={seen} turn={turnOf(view)} sub={friendly ? '' : colourName(view)} />}
      <div id="stage">
        <div id="plane">
          <div id="board" ref={boardRef} role="grid" aria-label={tr('ui.boardLabel')}>
            {all.map((sq, i) => {
              const p = pieceOn(sq), t = targets.find(x => x.to === sq);
              const cls = 'q' + ((FILES.indexOf(sq[0]!) + Number(sq[1])) % 2 ? ' d' : '') + (last.includes(sq) ? ' last' : '') +
                (sel === sq ? ' sel' : '') + (!old && session.bad.includes(sq) ? ' bad' : '') + (t ? ' to' + (t.capture ? ' cap' : '') : '');
              return (
                <button key={sq} data-s={sq} className={cls} aria-label={label(sq)} aria-pressed={sel === sq} tabIndex={sq === focus ? 0 : -1}
                  onPointerDown={e => down(e, sq)} onFocus={() => setFocus(sq)}
                  onClick={e => { if (e.detail === 0) choose(sq); }}>
                  {p && <i className={p.color + p.type} />}
                  {session.mark(sq) && <span className={'mk ' + session.mark(sq)} aria-hidden="true">{session.mark(sq) === 'star' ? '★' : ''}</span>}
                  {i > 55 && <span className="f" aria-hidden="true">{sq[0]}</span>}
                  {i % 8 === 0 && <span className="r" aria-hidden="true">{sq[1]}</span>}
                </button>
              );
            })}
          </div>
          <svg id="arrow" viewBox="0 0 8 8" aria-hidden="true">
            {session.arrow && !old && <ArrowShape from={xy(session.arrow[0])} to={xy(session.arrow[1])} colour="#2f9e6e" width={0.17} head={0.24} />}
          </svg>
          <div id="ring" />
        </div>
      </div>
      <div id="side">
      {lists && <MoveStrip moves={moves} at={at} onPick={look} />}
      {goal && <div id="lessonbar">
        <div className="lb-top"><h2>{title}</h2>{goal.total > 1 && <span aria-hidden="true">{goal.done}/{goal.total}</span>}</div>
        <div className="lb-bar" role="progressbar" aria-label={title} aria-valuemin={0} aria-valuenow={goal.done} aria-valuemax={goal.total}>
          <i style={{ width: `${(100 * goal.done) / goal.total}%` }} />
        </div>
        <p id="goal">{tr('ui.goal.' + goal.kind)}{counted ? ` ${goal.done}/${goal.total}` : ''}</p>
      </div>}
      {rush && <div id="lessonbar" className="rushbar">
        <h2 className="sr">{tr('ui.rush.title')}</h2>
        <span className={'rb-time' + (left <= 30 ? ' low' : '')} role="timer" aria-label={tr('ui.rush.time')}>{clock}</span>
        <span className="rb-score">{tr('ui.rush.score', { n: rush.score })}</span>
        <span className="rb-lives" role="img" aria-label={tr('ui.rush.lives', { n: rush.lives })}>
          {[0, 1, 2].map(i => <svg key={i} viewBox="0 0 24 24" className={i < rush.lives ? 'on' : 'off'}><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.2 0 3.9 1.2 5.3 3 1.4-1.8 3.1-3 5.3-3 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z" /></svg>)}
        </span>
      </div>}
      {bar && <div id="lessonbar" className={'gamebar' + (bar.game === 'boss' ? ' boss' : '')}>
        {bar.game === 'stars' && <><h2>{tr('ui.fun.bar.stars', { piece: tr('ui.pieces.' + bar.piece), n: bar.n })}</h2>
          <span className="gb-n">{tr('ui.fun.bar.moves', { moves: bar.moves, par: bar.par })}</span><span className="gb-star">★ {bar.got}/{bar.total}</span></>}
        {bar.game === 'pawns' && <><h2>{tr('ui.fun.bar.pawns', { n: bar.level })}</h2><span className="gb-n">{tr('ui.fun.bar.count', { mine: bar.mine, theirs: bar.theirs })}</span></>}
        {bar.game === 'capture' && <><h2 className="sr">{tr('ui.fun.games.capture.name')}</h2>
          <span className={'rb-time' + (secs(bar.ends) <= 10 ? ' low' : '')} role="timer" aria-label={tr('ui.rush.time')}>{fmt(secs(bar.ends))}</span>
          <span className="gb-n">{tr('ui.fun.bar.caught', { n: bar.score })}</span></>}
        {bar.game === 'king' && <><h2>{tr('ui.fun.games.king.name')}</h2><span className="gb-n">{bar.i} / {bar.total}</span><span className="gb-chip">{tr('ui.fun.way.' + bar.way)}</span></>}
        {bar.game === 'boss' && <><h2>{tr('ui.fun.bar.boss')}</h2><span className="gb-goal">{tr('ui.fun.boss.' + bar.stage)}</span>
          <span className="gb-n">{bar.left == null ? `${bar.i} / ${bar.total}` : tr('ui.fun.bar.left', { n: bar.left })}</span></>}
      </div>}
      {foe !== null && <div id="lessonbar" className="gamebar">
        <h2>{names[foe]}</h2><span className="gb-chip">{tr('ui.ladder.bar')}</span>
        {!session.trial && coachState(s, foe) === 'now' && <span className="gb-n">{tr('ui.ladder.wins', { n: winsIn(ladderOf(s).last) })}</span>}
      </div>}
      <div id="coach">
        {coachPic}
        <div className="bubble">
          <p id="cap" aria-live="polite" hidden={typing}>{old ? tr('ui.game.old') : 'key' in line ? foe !== null && line.key === 'ui.coach.thinking' ? tr('ui.ladder.thinking', { name: names[foe] }) : tr(line.key) : line.text}{idle && <small>{tr('ui.game.lastMove', { who: lastM.color === view ? (friendly ? colourName(view) : me.name) : friendly ? colourName(foeC) : coachName, piece: tr('ui.pieces.' + lastM.piece), from: lastM.from, to: lastM.to })}</small>}</p>
          <form id="ask" hidden={!typing} onSubmit={e => {
            e.preventDefault();
            const v = textRef.current!.value.trim(); textRef.current!.value = ''; closeBox();
            if (v) void session.hear(v);
          }}>
            <label className="sr" htmlFor="txt">{tr('ui.askLabel')}</label>
            <input id="txt" ref={textRef} type="text" autoComplete="off" enterKeyHint="send" placeholder={tr('ui.ask')} />
          </form>
        </div>
        {asks && <div id="asks">{raw<string[]>(lang, 'ui.game.asks').map(q => <button key={q} disabled={session.busy} onClick={() => { stopTools(); void session.hear(q); }}>{q}</button>)}</div>}
      </div>
      {/* A button pressed with the mouse or a finger lets go of the focus, so Space listens instead of pressing it again.
          A button reached with the keyboard keeps it. */}
      <div id="tools" onClick={e => { if (e.detail > 0) (e.target as HTMLElement).closest('button')?.blur(); }}>
        <button className="exit" aria-label={tr('ui.backTo', { tab: place })} onClick={leave}>
          <svg className="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg><span>{place}</span>
        </button>
        <button hidden={!session.canHint} onClick={() => { stopTools(); void session.hint(); }}><Ico n="hint" /><span>{tr('ui.hint')}</span></button>
        <button hidden={!session.canUndo} onClick={() => { stopTools(); session.takeBack(); }}><Ico n="undo" /><span>{tr('ui.undo')}</span></button>
        {lists && <button className="walk" disabled={at === 0} onClick={() => look(at - 1)}><Ico n="prev" /><span>{tr('ui.game.prev')}</span></button>}
        {lists && <button className="walk" disabled={!old} onClick={() => look(at + 1)}><Ico n="next" /><span>{tr('ui.game.next')}</span></button>}
        {/* The placement test: "not sure" passes a position on, counted as wrong (spec 2026-12-27, section 7). */}
        {session.opts.mode === 'test' && <button disabled={session.busy} onClick={() => { stopTools(); session.skip(); }}><Ico n="skip" /><span>{tr('ui.dunno')}</span></button>}
        {tip && <button className="tip" onClick={tipSeen}>{tr('ui.tipSpeak')}</button>}
        <button className="mic" hidden={mute} aria-pressed={listening} onClick={() => { tipSeen(); if (listening) endMic(); else if (typing) closeBox(); else openMic(); }}>
          <Ico n={canMic ? 'mic' : 'type'} /><span>{tr(canMic ? 'ui.coach.speak' : 'ui.coach.type')}</span>
        </button>
      </div>
      </div>
    </div>
    {/* On a computer the menu stays beside the board (look.css hides it on a phone). */}
    {s.ready && <Tabs here={origin} />}</>
  );
}
