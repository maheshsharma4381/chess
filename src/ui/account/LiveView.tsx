// One student's board, live, for the coach (spec 2026-12-27 login and coach, section 6). Read-only: nothing to tap.
import { useEffect, useState } from 'react';
import type { LiveState, Member } from '../../cloud/Cloud.ts';
import { activityText } from '../../core/live.ts';
import { useApp } from '../ctx.tsx';
import { Avatar, Page } from '../bits.tsx';
import { useCloud } from './useCloud.ts';

const FILES = 'abcdefgh';

/** The squares of a FEN, a8 first, as [square, piece letter or ''] (white is upper case). */
function squares(fen: string): [string, string][] {
  const rows = (fen.split(' ')[0] ?? '').split('/');
  return rows.flatMap((r, i) => [...r.replace(/\d/g, d => '.'.repeat(Number(d)))].map((c, j) => [FILES[j]! + (8 - i), c === '.' ? '' : c] as [string, string]));
}

function LiveBoard({ fen, side, last, label }: { fen: string; side: 'w' | 'b'; last: [string, string] | null; label: string }) {
  const { tr } = useApp();
  const cells = squares(fen);
  if (side === 'b') cells.reverse();
  return (
    <div id="board" className="live-board" role="group" aria-label={label}>
      {cells.map(([sq, p]) => {
        const dark = (FILES.indexOf(sq[0]!) + Number(sq[1])) % 2 === 0;
        const name = p && `${tr(p < 'a' ? 'ui.white' : 'ui.black')} ${tr('ui.pieces.' + p.toLowerCase())}`;
        return (
          <span key={sq} data-s={sq} role="img" aria-label={name ? `${sq}, ${name}` : sq} className={(dark ? 'd' : '') + (last?.includes(sq) ? ' last' : '')}>
            {p && <i className={(p < 'a' ? 'w' : 'b') + p.toLowerCase()} />}
          </span>
        );
      })}
    </div>
  );
}

export function LiveView() {
  const { tr, lang } = useApp();
  const { cloud, mine, openClassId, openStudentId } = useCloud();
  const k = mine.find(x => x.id === openClassId) ?? mine[0];
  const [m, setM] = useState<Member | null>(null);
  const [st, setSt] = useState<LiveState | null>(null);
  useEffect(() => {
    if (!cloud || !k) return;
    let live = true;
    void cloud.members(k.id).then(ms => { if (live) setM(ms.find(x => x.profileId === openStudentId) ?? null); }, () => {});
    return () => { live = false; };
  }, [cloud, k, openStudentId]);
  useEffect(() => {
    if (!cloud || !openStudentId) return;
    setSt(null);
    return cloud.watchStudent(openStudentId, setSt);
  }, [cloud, openStudentId]);
  const name = m?.nickname ?? '';
  const lastPiece = st?.fen && st.last ? squares(st.fen).find(([sq]) => sq === st.last![1])?.[1] : '';
  return (
    <Page here="live">
      <div className="me">
        {m && <Avatar a={m.avatar} size={56} />}
        <div className="me-txt">
          <h1>{name} {st && <span className="live-pill">{tr('ui.live.pill')}</span>}</h1>
          <p>{st ? activityText(st, tr, lang) : tr('ui.live.notLive')}</p>
        </div>
      </div>
      {st?.friend && <p className="k2-none">{tr('ui.live.friendN')}</p>}
      {st && !st.friend && st.fen && <>
        <LiveBoard fen={st.fen} side={st.side ?? 'w'} last={st.last} label={tr('ui.live.board', { name })} />
        <div className="live-facts">
          {st.last && lastPiece && <p>{tr('ui.live.lastMove', { piece: tr('ui.pieces.' + lastPiece.toLowerCase()), sq: st.last[1] })}</p>}
          <p>{st.slips ? tr('ui.live.slips', { n: st.slips }) : tr('ui.live.noSlips')}</p>
          {st.side && <p>{tr(st.side === 'w' ? 'ui.live.sideW' : 'ui.live.sideB', { name })}</p>}
        </div>
      </>}
    </Page>
  );
}
