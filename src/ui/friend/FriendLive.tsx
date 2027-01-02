// A live game with a friend by a link (spec 2027-01-01 friend live): inviting, the friend's first page, letting them in, then the game.
// The inviter's adult is logged in; the friend needs no account. Only a name from our own list and the picture go to the other phone.
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import type { Cloud } from '../../cloud/Cloud.ts';
import type { Color } from '../../core/types.ts';
import { PUBLIC_URL } from '../../core/card.ts';
import { waLink } from '../../core/invite.ts';
import { codeName, isKey, MINUTES, nameCode, newKey, playLink, playText, type EndWhy, type Face, type Minutes } from '../../core/friendGame.ts';
import { raw } from '../../content/i18n/index.ts';
import type { Avatar as Look } from '../../data/store.ts';
import { useApp } from '../ctx.tsx';
import { Avatar, MiniBoard, Page, Seg } from '../bits.tsx';
import { AFTER_LOGIN, useCloud } from '../account/useCloud.ts';
import { LangButtons } from '../screens/Welcome.tsx';
import { FriendBoard } from './FriendBoard.tsx';
import { useFriendGame } from './useFriendGame.ts';
import { keepSeat, PLAY, readSeat, type SeatKey } from './seat.ts';

const ENDS: EndWhy[] = ['mate', 'draw', 'time', 'left', 'resign'];
const useT = () => { const { tr } = useApp(); return (k: string, v?: Record<string, string | number>) => tr('ui.friendLive.' + k, v); };

function Frame({ side = 'w', note, onBack, children }: { side?: Color; note?: string; onBack?: () => void; children: ReactNode }) {
  return <Page here="friend" onBack={onBack}><div className="fl-page"><div className="fl-board"><MiniBoard side={side} /></div><section className="fl-panel">{children}</section></div>{note && <p className="toast" role="status">{note}</p>}</Page>;
}
function Versus({ friend, own }: { friend?: { name: string; avatar: Look } | null; own?: string }) {
  const { me } = useApp(), T = useT();
  return <div className="versus"><span><Avatar a={me.avatar} size={72} /><b>{own ?? me.name}</b></span><em>{T('vs')}</em>
    <span>{friend ? <Avatar a={friend.avatar} size={72} /> : <span className="av none" aria-hidden="true">?</span>}<b>{friend ? codeName(friend.name) : '…'}</b></span></div>;
}

export function FriendLive() {
  const { me } = useApp(), { cloud } = useCloud(), T = useT();
  const [seat, setSeat] = useState<SeatKey | null>(() => readSeat(me.id));
  const [invite, setInvite] = useState(() => sessionStorage.getItem(PLAY));
  const keep = useCallback((x: SeatKey | null) => { keepSeat(me.id, x); setSeat(x); }, [me.id]);
  const used = useCallback(() => { sessionStorage.removeItem(PLAY); setInvite(null); }, []);
  // Another link opened while this page shows: readHash in App has put its key away.
  useEffect(() => { const on = () => setInvite(sessionStorage.getItem(PLAY)); addEventListener('hashchange', on); return () => removeEventListener('hashchange', on); }, []);
  const own = !!seat?.id && seat.invite === invite;
  useEffect(() => { if (own) used(); }, [own, used]);

  if (!cloud) return <Frame><h1>{T('title')}</h1><p aria-busy="true">{T('looking')}</p></Frame>;
  if (invite && !own) return seat?.id
    ? <Frame><h1>{T('title')}</h1><p role="alert">{T('busyLink')}</p><div className="fl-end"><button className="main wide" onClick={used}>{T('toGame')}</button></div></Frame>
    : <Invited key={invite} cloud={cloud} invite={invite} seat={seat?.invite === invite ? seat : null} keep={keep} used={used} />;
  return seat?.id ? <Live key={seat.id} cloud={cloud} seat={seat} keep={keep} /> : <Setup cloud={cloud} keep={keep} />;
}

/** The inviter: time, colour, then the link. */
function Setup({ cloud, keep }: { cloud: Cloud; keep(x: SeatKey | null): void }) {
  const { lang, me, go, start } = useApp(), { account } = useCloud(), T = useT();
  const [mins, setMins] = useState<Minutes>(0), [side, setSide] = useState<Color | 'r'>('w');
  const [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const [name] = useState(() => nameCode(me.name, lang)), [keys] = useState(() => ({ id: '', key: newKey(), invite: newKey() }));
  const make = async () => {
    if (!account) { sessionStorage.setItem(AFTER_LOGIN, 'friend'); go('login'); return; }
    setBusy(true); setErr('');
    try {
      const id = await cloud.friendMake({ ...keys, mins, side: side === 'r' ? (Math.random() < .5 ? 'w' : 'b') : side, face: { name, avatar: me.avatar } });
      keep({ ...keys, id });
    } catch (e) { setErr(T((e as Error).message === 'limit' ? 'limit' : 'fail')); setBusy(false); }
  };
  return <Frame side={side === 'b' ? 'b' : 'w'}>
    <h1>{T('title')}</h1><Versus />
    <h2>{T('time')}</h2><Seg<Minutes> value={mins} values={[...MINUTES]} labels={raw(lang, 'ui.friendLive.times')} label={T('time')} onPick={setMins} />
    <h2>{T('side')}</h2><Seg<Color | 'r'> value={side} values={['w', 'r', 'b']} labels={raw(lang, 'ui.friendLive.sides')} label={T('side')} onPick={setSide} />
    {codeName(name) !== me.name && <p className="small">{T('shown', { name: codeName(name) })}</p>}
    {!account && <p className="small">{T('needLogin')}</p>}
    {err && <p className="err" role="alert">{err}</p>}
    <div className="fl-end"><button className="main wide" disabled={busy} aria-busy={busy} onClick={() => void make()}>{T(busy ? 'making' : account ? 'make' : 'login')}</button><button className="link" onClick={() => start({ mode: 'friend', flip: false })}>{T('onePhone')}</button></div>
  </Frame>;
}

/** The friend's first page: who invites, one button, no questions. */
function Invited({ cloud, invite, seat, keep, used }: { cloud: Cloud; invite: string; seat: SeatKey | null; keep(x: SeatKey | null): void; used(): void }) {
  const { s, lang, me, profiles, editProfile, go, update } = useApp(), T = useT();
  const [found, setFound] = useState<'looking' | 'none' | 'fail' | { face: Face; mins: Minutes }>('looking');
  const [busy, setBusy] = useState(false), [err, setErr] = useState(''), [n, setN] = useState(0);
  // A phone that has never been set up gets a fun name, as everyone does.
  const [fun] = useState(() => { const taken = profiles.list.map(p => p.name), free = raw<string[]>(lang, 'ui.funNames').filter(x => !taken.includes(x)); return free[Math.floor(Math.random() * free.length)] ?? me.name; });
  const [pick] = useState(Math.random), code = nameCode(s.ready ? me.name : fun, lang, pick, typeof found === 'object' ? found.face.name : '');
  useEffect(() => {
    let open = true;
    setFound('looking');
    // The key went out but no answer came back: the seat may be taken by this very phone, so ask for it again.
    const first = seat ? cloud.friendJoin(invite, seat.key, { name: code, avatar: me.avatar }).then(id => { if (open) { keep({ ...seat, id }); used(); } return true; }, () => false) : Promise.resolve(false);
    void first.then(async got => {
      if (got || !open) return;
      if (!isKey(invite)) { setFound('none'); return; }
      try { const x = await cloud.friendLook(invite); if (open) setFound(x ?? 'none'); } catch { if (open) setFound('fail'); }
    });
    return () => { open = false; };
  }, [cloud, invite, n]); // eslint-disable-line react-hooks/exhaustive-deps
  const join = async () => {
    const x = seat ?? { id: '', key: newKey(), invite };
    setBusy(true); setErr(''); keep(x);
    if (!s.ready) editProfile(me.id, codeName(code), me.avatar);
    try { const id = await cloud.friendJoin(invite, x.key, { name: code, avatar: me.avatar }); keep({ ...x, id }); used(); } catch (e) {
      if ((e as Error).message === 'gone') { keep(null); setFound('none'); } else setErr(T('fail'));
      setBusy(false);
    }
  };
  const out = () => { used(); keep(null); if (!s.ready) update(x => { x.greeted = true; }); go(s.ready ? 'learn' : 'welcome'); };
  return <Frame onBack={out}>
    {!s.ready && <LangButtons />}
    {found === 'looking' ? <><h1>{T('title')}</h1><p aria-busy="true">{T('looking')}</p></>
      : found === 'none' ? <><h1>{T('title')}</h1><p role="alert">{T('noLink')}</p><div className="fl-end"><button className="main wide" onClick={out}>{T('learn')}</button></div></>
      : found === 'fail' ? <><h1>{T('title')}</h1><p role="alert">{T('fail')}</p><div className="fl-end"><button className="main wide" onClick={() => setN(x => x + 1)}>{T('retry')}</button></div></>
      : <>
        <h1>{T('from', { name: codeName(found.face.name) })}</h1><Versus friend={found.face} own={s.ready ? me.name : codeName(code)} />
        <p>{raw<string[]>(lang, 'ui.friendLive.times')[MINUTES.indexOf(found.mins)]}</p>
        <p className="small">{T('fromN', { name: codeName(code) })}</p>
        {err && <p className="err" role="alert">{err}</p>}
        <div className="fl-end"><button className="main wide" disabled={busy} aria-busy={busy} onClick={() => void join()}>{T('joinGo')}</button><button className="link" onClick={out}>{T('cant')}</button></div>
      </>}
  </Frame>;
}

/** From the link on: waiting, letting in, the game, and what is said when it closes. */
function Live({ cloud, seat, keep }: { cloud: Cloud; seat: SeatKey; keep(x: SeatKey | null): void }) {
  const { s, lang, go, update } = useApp(), T = useT();
  const link = useFriendGame(cloud, seat.id, seat.key), v = link.view;
  const [note, setNote] = useState('');
  useEffect(() => { if (!note) return; const h = setTimeout(() => setNote(''), 2600); return () => clearTimeout(h); }, [note]);
  const quit = async () => { await link.send({ do: 'quit' }); keep(null); };
  const learn = () => { void quit(); update(x => { x.greeted = true; }); go(s.ready ? 'learn' : 'welcome'); };
  const copy = () => { void (async () => { try { await navigator.clipboard.writeText(playLink(PUBLIC_URL, seat.invite)); setNote(T('copied')); } catch { setNote(T('copyFail')); } })(); };
  const board = !!v && v.round > 0 && (v.state === 'playing' || v.state === 'over' || ENDS.includes(v.why as EndWhy));

  if (board && !link.gone) return <FriendBoard link={link} view={v} gameId={seat.id} mute={!!seat.mute} onMute={x => keep({ ...seat, mute: x })} onLeave={() => void quit()} onLearn={learn} />;
  if (link.gone || v?.state === 'closed') return <Frame>
    <h1>{T('title')}</h1><p role="alert">{T('closed.' + (link.gone ? 'gone' : v!.why))}</p>
    <div className="fl-end">{s.ready ? <button className="main wide" onClick={() => keep(null)}>{T('another')}</button> : <button className="main wide" onClick={learn}>{T('learn')}</button>}</div>
  </Frame>;
  if (!v) return <Frame><h1>{T('title')}</h1>{link.net ? <p aria-busy="true">{T('looking')}</p> : <p role="alert">{T('noNet')}</p>}</Frame>;
  const bad = !link.net && <p className="err" role="alert">{T('noNet')}</p>;
  if (v.me === 'g') return <Frame side={v.side}>
    <h1>{T('from', { name: codeName(v.friend!.name) })}</h1><Versus friend={v.friend} />
    <p className="fl-wait" role="status"><u aria-hidden="true" />{T('waitIn', { name: codeName(v.friend!.name) })}</p>{bad}
    <div className="fl-end"><button className="link" onClick={learn}>{T('leave')}</button></div>
  </Frame>;
  if (v.state === 'came') return <Frame side={v.side}>
    <h1>{T('came', { name: codeName(v.friend!.name) })}</h1><p>{T('cameN')}</p><Versus friend={v.friend} />{bad}
    <div className="fl-end"><button className="main wide" onClick={() => void link.send({ do: 'admit' })}>{T('start')}</button><button className="wide" onClick={() => void quit()}>{T('notMine')}</button></div>
  </Frame>;
  return <Frame side={v.side} note={note}>
    <h1>{T('ready')}</h1><p>{T('readyN')}</p><Versus />
    <p className="fl-wait" role="status"><u aria-hidden="true" />{T('wait')}</p>{bad}
    <div className="fl-end"><a className="btn main wide" href={waLink(playText(lang, PUBLIC_URL, seat.invite))} target="_blank" rel="noopener noreferrer">{T('wa')}</a><button className="wide" onClick={copy}>{T('copy')}</button><button className="link" onClick={() => void quit()}>{T('cancel')}</button></div>
  </Frame>;
}
