// The live game itself (spec 2027-01-01 friend live): the board, both players, the clock, ready-made messages, the draw offer and the result.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Move } from 'chess.js';
import type { Color, GameRecord } from '../../core/types.ts';
import { codeName, type FriendView } from '../../core/friendGame.ts';
import { addGame, gameById } from '../../core/games.ts';
import { today } from '../../core/srs.ts';
import { raw } from '../../content/i18n/index.ts';
import { useApp } from '../ctx.tsx';
import { Avatar, Tabs } from '../bits.tsx';
import { CoachFace } from '../CoachFace.tsx';
import { Ico, MoveStrip, PlayerRow } from '../game/Moves.tsx';
import { makeSounds } from '../sound.ts';
import { land, lift, squares, type Drag } from '../screens/BoardScreen.tsx';
import type { FriendLink } from './useFriendGame.ts';

const sounds = makeSounds();
const other = (c: Color): Color => c === 'w' ? 'b' : 'w';
const mmss = (ms: number) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
type Sheet = 'menu' | 'msg' | 'resign' | null;

/** The moves on a board; null when one of them is not chess. */
function replay(list: string[]): Chess | null {
  const g = new Chess();
  try { for (const m of list) g.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }); return g; } catch { return null; }
}
/** The result the server was told is the one on the board. */
const honest = (g: Chess | null, v: FriendView) => !!g && (v.why !== 'mate' || (g.isCheckmate() && g.turn() !== v.winner));

export function FriendBoard({ link, view: v, gameId, mute, onMute, onLeave, onLearn }: {
  link: FriendLink; view: FriendView; gameId: string; mute: boolean; onMute(x: boolean): void;
  /** Done with this friend: the seat is given up. */
  onLeave(): void; onLearn(): void;
}) {
  const { tr, lang, me, s, go, update, openReview } = useApp();
  const T = (k: string, x?: Record<string, string | number>) => tr('ui.friendLive.' + k, x);
  const key = link.moves.join(' ');
  const made = useMemo(() => replay(link.moves), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const G = made ?? new Chess(), moves = useMemo(() => G.history({ verbose: true }), [made]); // eslint-disable-line react-hooks/exhaustive-deps
  const mine = v.side, friend = codeName(v.friend?.name ?? ''), face = v.friend!.avatar, ok = honest(made, v);
  const [ply, setPly] = useState<number | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [closed, setClosed] = useState(0); // the round whose result was closed, to look at the last board
  const [note, setNote] = useState('');
  const [say, setSay] = useState<{ me: boolean; m: number } | null>(null);
  const [, beat] = useState(0);
  const live = v.state === 'playing' && !G.isGameOver(), turn = G.turn() as Color, my = live && turn === mine && !link.sending;
  const ended = v.state === 'over' || v.state === 'closed', r = v.winner === null ? 'tie' : v.winner === mine ? 'win' : 'lose';
  const done = `${gameId}-${v.round}`;

  useEffect(() => { if (!note) return; const h = setTimeout(() => setNote(''), 2800); return () => clearTimeout(h); }, [note]);
  useEffect(() => { setPly(null); setSel(null); setSheet(null); }, [v.round]);
  // A move that chess does not allow, or a mate that is none: the game stops, and no result is kept.
  const { send, ask } = link;
  useEffect(() => { if (v.state === 'playing' && !made) void send({ do: 'broken' }); }, [v.state, made, send]);

  // The finished game goes to this phone's own games, for the review; the rating does not change.
  useEffect(() => {
    if (!ended || !ok || !moves.length || gameById(s, done)) return;
    const rec: GameRecord = { id: done, date: today(), at: Date.now(), pgn: G.pgn(), side: mine, opp: 'friend', result: v.winner ?? 'draw', attempts: [] };
    update(x => addGame(x, rec));
  }, [ended, done]); // eslint-disable-line react-hooks/exhaustive-deps

  // A new message shows for a few seconds; one from before this page opened does not.
  const heard = useRef(v.say?.n ?? 0);
  useEffect(() => {
    if (!v.say || v.say.n <= heard.current) return;
    heard.current = v.say.n;
    if (mute && !v.say.me) return;
    setSay(v.say);
  }, [v.say?.n]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!say) return; const h = setTimeout(() => setSay(null), 4000); return () => clearTimeout(h); }, [say]);
  // One's own draw offer that is gone while the game goes on was turned down.
  const offered = useRef(0);
  useEffect(() => {
    if (v.draw === 'me') { offered.current = v.round; return; }
    if (offered.current === v.round && v.state === 'playing') setNote(T('drawNo', { name: friend }));
    offered.current = 0;
  }, [v.draw, v.state]); // eslint-disable-line react-hooks/exhaustive-deps

  // The clock: the server's count, carried on here from the moment it came. At zero the server is asked who won.
  const since = performance.now() - link.got, left = (c: Color) => Math.max(0, v.ms[c] - (v.running === c && !link.sending ? since : 0));
  const zero = live && v.running !== null && left(v.running) === 0, ticking = live && v.mins > 0;
  useEffect(() => { if (!ticking) return; const h = setInterval(() => beat(x => x + 1), 250); return () => clearInterval(h); }, [ticking]);
  useEffect(() => { if (!zero) return; ask(); const h = setInterval(ask, 1000); return () => clearInterval(h); }, [zero, ask]);

  const play = (a: string, b: string, slid = true) => {
    const g = new Chess(G.fen()), full = replay(link.moves)!;
    let m: Move;
    try { m = g.move({ from: a, to: b, promotion: 'q' }); full.move({ from: a, to: b, promotion: 'q' }); } catch { return; }
    if (!slid) dragged.current = true;
    setPly(null); setSel(null); setSheet(null);
    void send({ do: 'move', round: v.round, n: link.moves.length, uci: m.from + m.to + (m.promotion ?? ''), ...(full.isCheckmate() ? { end: 'mate' as const } : full.isGameOver() ? { end: 'draw' as const } : {}) }).then(x => { if (!x) ask(); });
  };
  const count = useRef(moves.length);
  useEffect(() => {
    const was = count.current; count.current = moves.length;
    if (moves.length <= was || !s.sounds) return;
    sounds.play(G.inCheck() ? 'check' : moves.at(-1)!.captured ? 'capture' : 'move');
  }, [moves.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- the board ----
  const at = ply ?? moves.length, B = ply === null ? G : new Chess(ply ? moves[ply - 1]!.after : undefined), last = at ? [moves[at - 1]!.from, moves[at - 1]!.to] as string[] : [];
  const look = (n: number) => { setSel(null); setPly(n >= moves.length ? null : Math.max(0, n)); };
  const targets = sel && my && ply === null ? G.moves({ square: sel as never, verbose: true }) : [];
  const own = (sq: string) => my && ply === null && G.get(sq as never)?.color === mine;
  const all = squares(mine), board = useRef<HTMLDivElement>(null), drag = useRef<Drag | null>(null), dragged = useRef(false);
  const press = (sq: string) => {
    if (ply !== null) return look(moves.length);
    if (sel && targets.some(t => t.to === sq)) return play(sel, sq);
    setSel(own(sq) && sel !== sq ? sq : null);
  };
  useEffect(() => {
    const mv = (e: PointerEvent) => { const d = drag.current; if (!d?.el || e.pointerId !== d.id) return; if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) d.go = true; if (!d.go) return; if (!d.ghost) lift(d); d.ghost!.style.translate = `${e.clientX - d.size! / 2}px ${e.clientY - d.size! * .65}px`; };
    const up = (e: PointerEvent) => {
      const d = drag.current; if (!d || e.pointerId !== d.id) return; drag.current = null; land(d);
      if (!d.go) { if (d.was) setSel(null); return; }
      const to = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('.q[data-s]')?.dataset.s;
      if (to && to !== d.s && G.moves({ square: d.s as never, verbose: true }).some(m => m.to === to)) play(d.s, to, false);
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

  const lastM = moves.at(-1), foeC = other(mine), off = live && !v.here;
  const line = ply !== null ? tr('ui.game.old') : !link.net ? T('noNet') : link.sending ? T('sending') : ended ? (ok ? T('end.' + r, { name: friend }) : T('closed.broken'))
    : off ? T('off', { name: friend }) : my ? T(G.inCheck() ? 'check' : 'yours') : T('theirs', { name: friend });
  const sub = ply !== null || !link.net ? '' : off ? (v.awayLeft ? T('offN', { t: mmss(Math.max(0, v.awayLeft - since)) }) : T('offNoClock'))
    : lastM ? `${lastM.color === mine ? me.name : friend}: ${tr('ui.pieces.' + lastM.piece)} ${lastM.from} → ${lastM.to}` : tr('ui.game.none');
  const shown = moves.slice(0, at), time = (c: Color) => v.mins ? mmss(left(c)) : undefined, low = (c: Color) => !!v.mins && left(c) < 3e4;
  const msgs = raw<string[]>(lang, 'ui.friendLive.msgs'), stay = v.state === 'over';
  const saved = !!gameById(s, done);
  const after = <>
    {saved && <button className="main wide" onClick={() => openReview(done, 'friend')}>{tr('ui.review')}</button>}
    {stay && v.again.friend && !v.again.me && <p role="status">{T('againAsk', { name: friend })}</p>}
    {stay && v.again.me && <p role="status">{T('againWait', { name: friend })}</p>}
    <div className="row">
      {stay && !v.again.me && <button onClick={() => void send({ do: 'again' })}>{T('again')}</button>}
      {s.ready ? <button onClick={onLeave}>{T('another')}</button> : <button onClick={onLearn}>{T('learn')}</button>}
    </div>
  </>;
  return (
    <>
      <main id="game" className="vs friend" data-s="">
        <h1 className="sr">{T('title')}</h1>
        <PlayerRow pos="foe" name={friend} picture={<Avatar a={face} size={36} />} colour={foeC} moves={shown} sub={v.here ? T('online') : T('awayS')} clock={time(foeC)} low={low(foeC)} turn={live && turn !== mine} say={say && !say.me ? msgs[say.m] : undefined} />
        <PlayerRow pos="own" name={me.name} picture={<Avatar a={me.avatar} size={36} />} colour={mine} moves={shown} sub={tr(mine === 'w' ? 'review.white' : 'review.black')} clock={time(mine)} low={low(mine)} turn={live && turn === mine} say={say?.me ? msgs[say.m] : undefined} />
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
          {v.draw === 'friend' && live ? <><strong role="status">{T('drawAsk', { name: friend })}</strong><div className="fl-pair"><button onClick={() => void send({ do: 'draw' })}>{T('drawYes')}</button><button onClick={() => void send({ do: 'nodraw' })}>{T('drawKeep')}</button></div></>
            : sheet === 'msg' ? <div className="fl-chips">{msgs.map((m, i) => <button key={m} onClick={() => { setSheet(null); void send({ do: 'say', m: i }); }}>{m}</button>)}<button className="link" onClick={() => { onMute(!mute); setSheet(null); }}>{T(mute ? 'show' : 'hide')}</button></div>
            : sheet === 'menu' ? <div className="fl-pair three"><button disabled={v.draw === 'me'} onClick={() => { setSheet(null); void send({ do: 'draw' }).then(x => { if (x) setNote(T('drawWait')); }); }}><Ico n="draw" />{T('draw')}</button><button onClick={() => setSheet('resign')}><Ico n="flag" />{T('resign')}</button><button onClick={() => go('play')}><Ico n="exit" />{T('leave')}</button></div>
            : sheet === 'resign' ? <><strong>{T('sure')}</strong><div className="fl-pair"><button className="red" onClick={() => { setSheet(null); void send({ do: 'resign' }); }}>{T('yes')}</button><button onClick={() => setSheet(null)}>{T('stay')}</button></div></>
            : ended && closed === v.round && ply === null ? <div className="fl-after">{after}</div>
            : <p role="status" className={my && ply === null && link.net ? 'my' : ''}><strong>{line}</strong>{sub && <span>{sub}</span>}</p>}
        </div>
        <div id="tools">
          <button disabled={!live} aria-expanded={sheet === 'menu'} onClick={() => setSheet(sheet === 'menu' ? null : 'menu')}><Ico n="opt" /><span>{T('opt')}</span></button>
          <button disabled={!live} aria-expanded={sheet === 'msg'} onClick={() => setSheet(sheet === 'msg' ? null : 'msg')}><Ico n="msg" /><span>{T('msg')}</span></button>
          <button disabled={at === 0} onClick={() => look(at - 1)}><Ico n="prev" /><span>{tr('ui.game.prev')}</span></button>
          <button disabled={ply === null} onClick={() => look(at + 1)}><Ico n="next" /><span>{tr('ui.game.next')}</span></button>
        </div>
        </div>
        {ended && closed !== v.round && <div className="pcard-veil"><section className={'fl-over ' + (ok ? r : 'tie')} role="dialog" aria-modal="true" aria-label={line}>
          <button className="fl-x" aria-label={T('close')} onClick={() => setClosed(v.round)}>×</button>
          <h2>{ok ? T('end.' + r, { name: friend }) : T('closed.broken')}</h2>{ok && <p>{T('why.' + v.why)}</p>}
          <div className="versus"><span><Avatar a={me.avatar} size={56} /><b>{me.name}</b></span>{ok && <em>{r === 'win' ? '1 : 0' : r === 'lose' ? '0 : 1' : '½ : ½'}</em>}<span><Avatar a={face} size={56} /><b>{friend}</b></span></div>
          {saved && <div className="say"><CoachFace state="" label={tr('ui.coach.face')} /><p className="bubble">{T('coach')}</p></div>}
          {after}
        </section></div>}
        {note && <p className="toast" role="status">{note}</p>}
      </main>
      {s.ready && <Tabs here="play" />}
    </>
  );
}
