// Starts a stage's test (core/exam.ts): its themes' puzzles are loaded first.
import { useEffect, useRef, useState } from 'react';
import { buildExam, examThemes, EXAM_N } from '../core/exam.ts';
import { loadTheme } from '../content/puzzles.ts';
import { useApp } from './ctx.tsx';

export function useExam() {
  const { s, start } = useApp();
  const [busy, setBusy] = useState(false);
  const [missing, setMissing] = useState(false);
  const shown = useRef(true);
  useEffect(() => { shown.current = true; return () => { shown.current = false; }; }, []);

  const open = async (n: number) => {
    setBusy(true); setMissing(false);
    const pools = Object.fromEntries(await Promise.all(examThemes(n).map(async th => [th, await loadTheme(th).catch(() => [])] as const)));
    if (!shown.current) return;
    setBusy(false);
    const items = buildExam(s, n, pools);
    // Fewer than six would not be the same test.
    if (items.length < EXAM_N) { setMissing(true); return; }
    start({ mode: 'test', test: items.map(x => x.puzzle), exam: { n, lessons: items.map(x => x.lesson) } });
  };
  return { open, busy, missing };
}
