// A live game with a friend by a link (spec 2027-01-01 friend live). PROTOTYPE: no server yet, the computer moves for the friend.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Chess, type Move } from 'chess.js';
import type { Color } from '../../core/types.ts';
import { raw } from '../../content/i18n/index.ts';
import { useApp } from '../ctx.tsx';
import { Avatar, MiniBoard, Page, Seg, Tabs } from '../bits.tsx';
import { CoachFace } from '../CoachFace.tsx';
import { Ico, MoveStrip, PlayerRow } from '../game/Moves.tsx';
import { makeSounds } from '../sound.ts';
import { land, lift, squares, type Drag } from '../screens/BoardScreen.tsx';
import { friendStart, sampleMove, type Stage } from './sample.ts';

const sounds = makeSounds();
const other = (c: Color): Color => c === 'w' ? 'b' : 'w';
const FRIEND = { piece: 'b', colour: 'blue' } as const;
const mmss = (ms: number) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
type End = { r: 'win' | 'lose' | 'tie'; why: 'mate' | 'time' | 'resign' | 'draw' };
type Sheet = 'menu' | 'msg' | 'resign' | null;

export function FriendLive() {
  const { tr, lang, me, s, go, start: startBoard } = useApp();
  const T = (k: string, v?: Record<string, string | number>) => tr('ui.friendLive.' + k, v);
  const from = useRef(friendStart.take());
  const [stage, setStage] = useState<Stage>(from.current === 'over' ? 'game' : from.current);
  const [mins, setMins] = useState(10);
  const [side, setSide] = useState<Color | 'r'>('w');
  const [mine, setMine] = useState<Color>('w');
  const game = useRef(new Chess());
  const [moves, setMoves] = useState<Move[]>([]);
  const [ply, setPly] = useState<number | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [end, setEnd] = useState<End | null>(null);
  const [seen, setSeen] = useState(false); // the result was closed: the last board can be looked at
  const [off, setOff] = useState(0);
  const [note, setNote] = useState('');
  const [say, setSay] = useState<{ me?: string; fr?: string }>({});
  const clock = useRef({ w: 0, b: 0, at: 0 });
  const [, beat] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (f: () => void, ms: number) => { timers.current.push(setTimeout(f, ms)); };
  const stop = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  useEffect(() => stop, []);
  const friend = T('name'), tell = (x: string) => { setNote(x); later(() => setNote(''), 2600); };
  const pop = (who: 'me' | 'fr', text: string) => { setSay(x => ({ ...x, [who]: text })); later(() => setSay(x => ({ ...x, [who]: undefined })), 2800); };

  const begin = (c: Color, sans: string[] = []) => {
    stop();
    const g = game.current = new Chess();
    for (const m of sans) g.move(m);
    setMine(c); setMoves(g.history({ verbose: true })); setPly(null); setSel(null); setSheet(null); setEnd(null); setSeen(false); setOff(0); setSay({}); setStage('game');
    clock.current = { w: mins * 6e4, b: mins * 6e4, at: Date.now() };
    if (!sans.length) later(() => pop('fr', raw<string[]>(lang, 'ui.friendLive.msgs')[0]!), 1200);
  };
  const invite = () => { setStage('invite'); if (!from.current || from.current === 'setup') later(() => setStage(x => x === 'invite' ? 'came' : x), 4000); };
  const reset = () => { stop(); from.current = 'setup'; setStage('setup'); setEnd(null); };
  useEffect(() => {
    if (from.current !== 'game' && from.current !== 'over') return;
    begin('w', 'e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6 d3 d6 Bg5 h6 Bh4 Bg4 c3 Qd7 Nbd2 Nh5 h3 Bxf3 Qxf3'.split(' '));
    if (from.current === 'over') setEnd({ r: 'win', why: 'resign' });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const G = game.current, live = stage === 'game' && !end, turn = G.turn() as Color, my = live && turn === mine;
  const move = (a: string, b: string, slide = true) => {
    const m = game.current.move({ from: a, to: b, promotion: 'q' }), g = game.current;
    if (!slide) dragged.current = true;
    if (s.sounds) sounds.play(g.inCheck() ? 'check' : m.captured ? 'capture' : 'move');
    setMoves(g.history({ verbose: true })); setPly(null); setSel(null);
    if (g.isCheckmate()) setEnd({ r: m.color === mine ? 'win' : 'lose', why: 'mate' }); else if (g.isGameOver()) setEnd({ r: 'tie', why: 'draw' });
  };
  // The friend's move.
  useEffect(() => {
    if (!live || turn === mine || off) return;
    const h = setTimeout(() => { const m = sampleMove(game.current); if (m) move(m.from, m.to); }, 900 + Math.random() * 1300);
    return () => clearTimeout(h);
  }, [moves.length, live, mine, off]); // eslint-disable-line react-hooks/exhaustive-deps
  // The clock starts after both first moves, and stands still while the friend's internet is away.
  useEffect(() => {
    if (!live) return;
    clock.current.at = Date.now();
    const h = setInterval(() => {
      const c = clock.current, now = Date.now(), t = game.current.turn() as Color;
      if (mins && !off && game.current.history().length > 1) { c[t] = Math.max(0, c[t] - (now - c.at)); if (!c[t]) setEnd({ r: t === mine ? 'lose' : 'win', why: 'time' }); }
      c.at = now; beat(x => x + 1);
    }, 200);
    return () => clearInterval(h);
  }, [live, mins, off, mine, moves.length]);

  // ---- the board ----
  const at = ply ?? moves.length, B = ply === null ? G : new Chess(ply ? moves[ply - 1]!.after : undefined), last = at ? [moves[at - 1]!.from, moves[at - 1]!.to] as string[] : [];
  const look = (n: number) => { setSel(null); setPly(n >= moves.length ? null : Math.max(0, n)); };
  const targets = sel && my && ply === null ? G.moves({ square: sel as never, verbose: true }) : [];
  const own = (sq: string) => my && ply === null && G.get(sq as never)?.color === mine;
  const all = squares(mine), board = useRef<HTMLDivElement>(null), drag = useRef<Drag | null>(null), dragged = useRef(false);
  const press = (sq: string) => {
    if (ply !== null) return look(moves.length);
    if (sel && targets.some(t => t.to === sq)) return move(sel, sq);
    setSel(own(sq) && sel !== sq ? sq : null);
  };
  useEffect(() => {
    const mv = (e: PointerEvent) => { const d = drag.current; if (!d?.el || e.pointerId !== d.id) return; if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) d.go = true; if (!d.go) return; if (!d.ghost) lift(d); d.ghost!.style.translate = `${e.clientX - d.size! / 2}px ${e.clientY - d.size! * .65}px`; };
    const up = (e: PointerEvent) => {
      const d = drag.current; if (!d || e.pointerId !== d.id) return; drag.current = null; land(d);
      if (!d.go) { if (d.was) setSel(null); return; }
      const to = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('.q[data-s]')?.dataset.s;
      if (to && to !== d.s && game.current.moves({ square: d.s as never, verbose: true }).some(m => m.to === to)) move(d.s, to, false);
    };
    const no = () => { land(drag.current); drag.current = null; };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', no);
    return () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', no); };
  });
  useLayoutEffect(() => {
    if (dragged.current || !moves.length || matchMedia('(prefers-reduced-motion: reduce)').matches) { dragged.current = false; return; }
    const m = moves.at(-1)!, a = all.indexOf(m.from), b = all.indexOf(m.to), el = board.current?.querySelector<HTMLElement>(`[data-s="${m.to}"] i`);
    if (!el || ply !== null) return;
    el.parentElement!.style.zIndex = '3';
    el.animate([{ translate: `${(a % 8 - b % 8) * 100}% ${(Math.floor(a / 8) - Math.floor(b / 8)) * 100}%` }, { translate: '0% 0%' }], { duration: 200, easing: 'ease-out' }).finished.then(() => { if (el.parentElement) el.parentElement.style.zIndex = ''; }, () => {});
  }, [moves.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const foe = <Avatar a={FRIEND} size={36} />, self = <Avatar a={me.avatar} size={36} />;
  const versus = (known: boolean) => <div className="versus"><span><Avatar a={me.avatar} size={72} /><b>{me.name}</b></span><em>{T('vs')}</em><span>{known ? <Avatar a={FRIEND} size={72} /> : <span className="av none" aria-hidden="true">?</span>}<b>{known ? friend : T('friend')}</b></span></div>;
  const frame = (body: ReactNode) => <Page here="friend" onBack={stage === 'setup' ? undefined : reset}><div className="fl-page"><div className="fl-board"><MiniBoard side={side === 'b' ? 'b' : 'w'} /></div><section className="fl-panel">{body}</section></div>{note && <p className="toast" role="status">{note}</p>}</Page>;

  if (stage === 'setup') return frame(<>
    <h1>{T('title')}</h1>{versus(false)}
    <h2>{T('time')}</h2><Seg value={mins} values={[0, 10, 15]} labels={raw(lang, 'ui.friendLive.times')} label={T('time')} onPick={setMins} />
    <h2>{T('side')}</h2><Seg<Color | 'r'> value={side} values={['w', 'r', 'b']} labels={raw(lang, 'ui.friendLive.sides')} label={T('side')} onPick={setSide} />
    <div className="fl-end"><button className="main wide" onClick={invite}>{T('make')}</button><button className="link" onClick={() => startBoard({ mode: 'friend', flip: false })}>{T('onePhone')}</button></div>
  </>);
  if (stage === 'invite') return frame(<>
    <h1>{T('ready')}</h1><p>{T('readyN')}</p>{versus(false)}
    <p className="fl-wait" role="status"><u aria-hidden="true" />{T('wait')}</p>
    <div className="fl-end"><button className="main wide" onClick={() => tell(T('copied'))}>{T('wa')}</button><button className="wide" onClick={() => tell(T('copied'))}>{T('copy')}</button><button className="link" onClick={reset}>{T('cancel')}</button></div>
  </>);
  if (stage === 'came') return frame(<>
    <h1>{T('came', { name: friend })}</h1><p>{T('cameN')}</p>{versus(true)}
    <div className="fl-end"><button className="main wide" onClick={() => begin(side === 'r' ? (Math.random() < .5 ? 'w' : 'b') : side)}>{T('start')}</button><button className="wide" onClick={reset}>{T('notMine')}</button></div>
  </>);

  const lastM = moves.at(-1), line = ply !== null ? tr('ui.game.old') : off ? T('off', { name: friend }) : end ? T('end.' + end.r, { name: friend }) : my ? T(G.inCheck() ? 'check' : 'yours') : T('theirs', { name: friend });
  const sub = ply !== null ? '' : off ? T('offN', { t: mmss(Math.max(0, off - Date.now())) }) : lastM ? `${lastM.color === mine ? me.name : friend}: ${tr('ui.pieces.' + lastM.piece)} ${lastM.from} → ${lastM.to}` : tr('ui.game.none');
  const shown = moves.slice(0, at), time = (c: Color) => mins ? mmss(clock.current[c] || (stage === 'game' && !end ? 0 : clock.current[c])) : undefined;
  const again = <div className="row"><button onClick={() => begin(other(mine))}>{T('again')}</button><button onClick={reset}>{T('another')}</button></div>;
  const review = <button className="main wide" onClick={() => go('profile')}>{tr('ui.review')}</button>;
  return (
    <>
      <main id="game" className="vs friend" data-s="">
        <h1 className="sr">{T('title')}</h1>
        <PlayerRow pos="foe" name={friend} picture={foe} colour={other(mine)} moves={shown} sub={off ? T('away') : T('online')} clock={time(other(mine))} low={!!mins && clock.current[other(mine)] < 3e4} turn={live && turn !== mine} say={say.fr} />
        <PlayerRow pos="own" name={me.name} picture={self} colour={mine} moves={shown} sub={tr(mine === 'w' ? 'review.white' : 'review.black')} clock={time(mine)} low={!!mins && clock.current[mine] < 3e4} turn={my} say={say.me} />
        <div id="stage"><div id="plane"><div id="board" ref={board} role="grid" aria-label={tr('ui.boardLabel')}>
          {all.map((sq, i) => {
            const p = B.get(sq as never), t = targets.find(x => x.to === sq);
            return <button key={sq} data-s={sq} aria-label={sq + (p ? `, ${tr('ui.' + (p.color === 'w' ? 'white' : 'black'))} ${tr('ui.pieces.' + p.type)}` : '')} aria-pressed={sel === sq}
              className={'q' + ((sq.charCodeAt(0) + Number(sq[1])) % 2 ? '' : ' d') + (last.includes(sq) ? ' last' : '') + (sel === sq ? ' sel' : '') + (t ? ' to' + (t.captured ? ' cap' : '') : '') + (p?.type === 'k' && p.color === B.turn() && B.inCheck() ? ' bad' : '')}
              onPointerDown={e => { if (e.button !== 0) return; land(drag.current); if (own(sq)) { const was = sel === sq; setSel(sq); drag.current = { id: e.pointerId, s: sq, was, x: e.clientX, y: e.clientY, el: e.currentTarget.querySelector('i') }; } else press(sq); }}
              onClick={e => { if (e.detail === 0) press(sq); }}>
              {p && <i className={p.color + p.type} />}{i > 55 && <span className="f" aria-hidden="true">{sq[0]}</span>}{i % 8 === 0 && <span className="r" aria-hidden="true">{sq[1]}</span>}
            </button>;
          })}
        </div></div></div>
        <div id="side">
        <MoveStrip moves={moves} at={at} onPick={look} />
        <div id="coach" className="fl-info">
          {sheet === 'msg' ? <div className="fl-chips">{raw<string[]>(lang, 'ui.friendLive.msgs').map(m => <button key={m} onClick={() => { setSheet(null); pop('me', m); }}>{m}</button>)}</div>
            : sheet === 'menu' ? <div className="fl-pair"><button onClick={() => { setSheet(null); tell(T('drawSent')); later(() => tell(T('drawNo', { name: friend })), 1800); }}><Ico n="draw" />{T('draw')}</button><button onClick={() => setSheet('resign')}><Ico n="flag" />{T('resign')}</button></div>
            : sheet === 'resign' ? <><strong>{T('sure')}</strong><div className="fl-pair"><button className="red" onClick={() => { setSheet(null); setEnd({ r: 'lose', why: 'resign' }); }}>{T('yes')}</button><button onClick={() => setSheet(null)}>{T('stay')}</button></div></>
            : <p role="status" className={my && ply === null ? 'my' : ''}><strong>{line}</strong>{sub && <span>{sub}</span>}</p>}
          {end && seen && <div className="fl-after">{review}{again}</div>}
          {live && !off && <button className="link fl-net" onClick={() => { setOff(Date.now() + 18e4); later(() => setOff(0), 6000); }}>{T('tryOff')}</button>}
        </div>
        <div id="tools">
          <button disabled={!!end} aria-expanded={sheet === 'menu'} onClick={() => setSheet(sheet === 'menu' ? null : 'menu')}><Ico n="opt" /><span>{T('opt')}</span></button>
          <button disabled={!!end} aria-expanded={sheet === 'msg'} onClick={() => setSheet(sheet === 'msg' ? null : 'msg')}><Ico n="msg" /><span>{T('msg')}</span></button>
          <button disabled={at === 0} onClick={() => look(at - 1)}><Ico n="prev" /><span>{tr('ui.game.prev')}</span></button>
          <button disabled={ply === null} onClick={() => look(at + 1)}><Ico n="next" /><span>{tr('ui.game.next')}</span></button>
        </div>
        </div>
        {end && !seen && <div className="pcard-veil"><section className={'fl-over ' + end.r} role="dialog" aria-modal="true" aria-label={T('end.' + end.r, { name: friend })}>
          <button className="fl-x" aria-label={T('close')} onClick={() => setSeen(true)}>×</button>
          <h2>{T('end.' + end.r, { name: friend })}</h2><p>{T('why.' + end.why)}</p>
          <div className="versus"><span><Avatar a={me.avatar} size={56} /><b>{me.name}</b></span><em>{end.r === 'win' ? '1 : 0' : end.r === 'lose' ? '0 : 1' : '½ : ½'}</em><span><Avatar a={FRIEND} size={56} /><b>{friend}</b></span></div>
          <div className="say"><CoachFace state="" label={tr('ui.coach.face')} /><p className="bubble">{T('coach')}</p></div>
          {review}{again}
        </section></div>}
        {note && <p className="toast" role="status">{note}</p>}
      </main>
      <Tabs here="play" />
    </>
  );
}
