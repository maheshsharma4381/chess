// The coach speaking in a review: one run at a time, each sentence shown as a caption and spoken, or left up long
// enough to read where there is no voice. stop(), and leaving the screen, end everything.
import { useCallback, useEffect, useRef, useState } from 'react';
import { chunks } from '../../play/session.ts';
import { useApp } from '../ctx.tsx';

export interface Part {
  /** Bring the board to what is about to be said. */
  show?(): void;
  lines: string[];
}

/** A moment to see the board change before the words about it. */
const LOOK_MS = 600;
const readingMs = (text: string) => Math.max(3000, 1200 + text.length * 60);

export function useCoach() {
  const { s, lang, voice } = useApp();
  const [caption, setCaption] = useState('');
  /** The key moments are being played. */
  const [touring, setTouring] = useState(false);
  const run = useRef(0);
  const busy = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const stop = useCallback(() => {
    run.current++;
    clearTimeout(timer.current);
    // Only our own speech: after a run has ended, whoever is speaking now is left alone.
    if (busy.current) voice.stop();
    busy.current = false;
    setTouring(false); setCaption('');
  }, [voice]);
  useEffect(() => stop, [stop]);

  const say = async (parts: Part[], tour = false) => {
    stop();
    const id = run.current, live = () => id === run.current;
    // A wait that stop() clears never ends, so nothing after it runs.
    const wait = (ms: number) => new Promise<void>(ok => { timer.current = setTimeout(ok, ms); });
    busy.current = true; setTouring(tour);
    for (const part of parts) {
      if (part.show) { part.show(); await wait(LOOK_MS); if (!live()) return; }
      for (const text of part.lines.flatMap(chunks)) {
        setCaption(text);
        const ready = await voice.ready(lang);
        if (!live()) return;
        let spoken = false;
        if (ready === 'ok') try { await voice.speak(text, { lang, rate: s.rate }); spoken = true; } catch { /* the caption has the words */ }
        if (!live()) return;
        if (!spoken) await wait(readingMs(text));
        if (!live()) return;
      }
    }
    busy.current = false; setTouring(false); setCaption('');
  };

  return { caption, touring, say, stop };
}
export type Coach = ReturnType<typeof useCoach>;
