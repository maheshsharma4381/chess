// The moving board on the first screen, with the coach's words beside it. It only shows; nothing on it can be tapped but pause.
import { useEffect, useMemo, useState } from 'react';
import { useApp } from './ctx.tsx';
import { ArrowShape } from './bits.tsx';
import { CoachFace } from './CoachFace.tsx';
import { demoFrames, STOP_FRAME } from './demo.ts';

const xy = (sq: string): [number, number] => [sq.charCodeAt(0) - 97, 8 - Number(sq[1])];
const mid = (sq: string): [number, number] => { const [x, y] = xy(sq); return [x + 0.5, y + 0.5]; };

export function DemoBoard() {
  const { lang, tr } = useApp();
  const frames = useMemo(() => demoFrames(lang), [lang]);
  // With reduced motion the coach's reason stands still; the play button still works.
  const [still] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [paused, setPaused] = useState(still);
  const [i, setI] = useState(still ? STOP_FRAME : 0);
  const f = frames[i]!;
  useEffect(() => {
    if (paused) return;
    const id = setTimeout(() => setI((i + 1) % frames.length), f.ms);
    return () => clearTimeout(id);
  }, [i, paused, frames, f.ms]);
  return (
    <section className="demo" data-tone={f.tone} aria-label={tr('ui.wlc.demo.label')}>
      <div className="demo-board" role="img" aria-label={frames[STOP_FRAME]!.say}>
        {Array.from({ length: 64 }, (_, k) => {
          const sq = 'abcdefgh'[k % 8]! + (8 - (k >> 3));
          return <b key={k} className={((k + (k >> 3)) % 2 ? 'd' : '') + (f.last?.includes(sq) ? ' last' : '')} />;
        })}
        {f.pieces.map(p => { const [x, y] = xy(p.sq); return <i key={p.id} className={p.k} data-s={p.sq} style={{ transform: `translate(${x * 100}%, ${y * 100}%)` }} />; })}
        {f.arrow && <svg viewBox="0 0 8 8"><ArrowShape from={mid(f.arrow[0])} to={mid(f.arrow[1])} colour={f.arrow[2]} /></svg>}
      </div>
      <div className="demo-say">
        <CoachFace state="" label={tr('ui.coach.face')} />
        {/* The board's label already gives the reason; words that change by themselves would only interrupt a screen reader.
            Every line keeps its place, so the page does not jump when the words change. */}
        <p className="bubble" aria-hidden="true">{frames.map((x, k) => <span key={k} className={k === i ? 'on' : ''}>{x.say}</span>)}</p>
        <button type="button" className="demo-stop" aria-label={tr(paused ? 'ui.wlc.demo.play' : 'ui.wlc.demo.pause')} onClick={() => setPaused(!paused)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={paused ? 'M8 5l11 7-11 7z' : 'M7 5h4v14H7zM13 5h4v14h-4z'} /></svg>
        </button>
      </div>
    </section>
  );
}
