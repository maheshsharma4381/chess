// The coach beside the move shown: its mark and why it is right or wrong, always in words and, unless turned off, aloud.
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { useApp } from '../ctx.tsx';
import { CoachFace } from '../CoachFace.tsx';
import type { Coach } from './useCoach.ts';

interface Props {
  coach: Coach; why: string;
  /** Changes with every move shown, so each is read once. */
  view: unknown;
  sound: boolean; onSound(on: boolean): void;
  /** The move with its mark. */
  children: ReactNode;
}
/** Stepping quickly past moves does not start a word of each. */
const SETTLE_MS = 350;

export function CoachPanel({ coach, why, view, sound, onSound, children }: Props) {
  const { tr } = useApp();
  // The key moments speak for themselves. Read aloud, a reason stays whole on the screen.
  useEffect(() => {
    if (!sound || !why || coach.touring) return;
    const h = setTimeout(() => void coach.say([{ lines: [why] }]), SETTLE_MS);
    return () => clearTimeout(h);
  }, [view, why, sound]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section className="coach" aria-label={tr('review.coach')}>
      <CoachFace state={coach.caption ? 'talk' : ''} label={tr('ui.coach.face')} />
      <div className="told">
        <div className="now">{children}</div>
        <p className="caption" aria-live="polite">{coach.touring && coach.caption ? coach.caption : why}</p>
        {coach.touring && <button className="link" onClick={coach.stop}>{tr('review.skip')}</button>}
      </div>
      <button className="sound" aria-pressed={sound} aria-label={tr('review.sound')} onClick={() => { if (sound) coach.stop(); onSound(!sound); }}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d={'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z' + (sound ? 'M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11' : 'M16 9.5l5 5M21 9.5l-5 5')} /></svg>
      </button>
    </section>
  );
}
