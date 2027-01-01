// Today's class for Home, Result and the wrap screen: the view, and running a step or the homework.
import { useEffect, useRef, useState } from 'react';
import type { Homework, Lang, StepKind } from '../core/types.ts';
import type { Options } from '../play/session.ts';
import { classFor, markStep, askPositions, pickSome, gameStartFen, GAME_FROM_PUZZLE, PRACTICE_N, type ClassView } from '../core/klass.ts';
import { lesson } from '../core/lessons.ts';
import { due, today } from '../core/srs.ts';
import { choosePuzzle, loadTheme } from '../content/puzzles.ts';
import { miniOf } from '../core/gift.ts';
import { giftText } from './Envelope.tsx';
import { useApp } from './ctx.tsx';

/** Homework puzzles in one sitting. */
const HW_N = 3;

export function useClass(): { view: ClassView; run(kind: StepKind): Promise<void>; homework(): Promise<void>; busy: StepKind | 'hw' | null; note: string; stepName(kind: StepKind): string } {
  const { s, update, start, go, tr } = useApp();
  const d = today();
  // Building the class can start or roll it, or decide today's warm-up: then it is saved once.
  const before = JSON.stringify(s.cls);
  const view = classFor(s, d);
  const changed = JSON.stringify(s.cls) !== before;
  // Housekeeping, not the child's doing: quiet, so it never makes this copy look newer than the online one.
  useEffect(() => { if (changed) update(undefined, true); });
  const [busy, setBusy] = useState<StepKind | 'hw' | null>(null);
  const [note, setNote] = useState('');
  const shown = useRef(true);
  useEffect(() => { shown.current = true; return () => { shown.current = false; }; }, []);

  /** Load the class theme's puzzles; null when they cannot load (offline). */
  const puzzles = async (theme: string, kind: StepKind | 'hw') => {
    setBusy(kind); setNote('');
    try { return await loadTheme(theme); } catch { return null; } finally { setBusy(null); }
  };
  const begin = (o: Options) => { if (shown.current) start(o); };
  /** Steps that need puzzles pass on when none can be had, so the class is never stuck. */
  const skip = (kinds: StepKind[]) => {
    update(x => { for (const k of kinds) if (view.steps.some(y => y.kind === k)) markStep(x, k, d); });
    setNote(tr('ui.cls.skipped'));
  };

  const run = async (kind: StepKind) => {
    const L = lesson(view.id), theme = view.theme;
    if (kind === 'warm') {
      const first = due(s, d)[0];
      // The due positions can run out during the day: then the warm-up has nothing left to do.
      if (!first) { update(x => markStep(x, 'warm', d)); return; }
      return begin({ mode: 'fix', fen: first.fen, max: 3, cls: 'warm' });
    }
    if (kind === 'learn') return begin({ mode: 'learn', id: view.id, cls: 'learn' });
    if (kind === 'ask' || kind === 'practice') {
      const list = view.line && kind === 'ask' ? askPositions(L, [], s.puzzles, Math.random)
        : theme ? await puzzles(theme, kind) : null;
      if (!shown.current) return;
      const set = !list ? [] : kind === 'ask' ? (view.line ? list : askPositions(L, list, s.puzzles, Math.random)) : pickSome(list, s.puzzles, PRACTICE_N, Math.random);
      if (!set.length) return skip(kind === 'ask' && !view.line ? ['ask', 'practice'] : [kind]);
      return begin({ mode: 'set', set: { step: kind, list: set }, cls: kind });
    }
    if (kind === 'game') {
      if (view.small) return begin({ mode: 'mini', mini: miniOf(s, view.small), cls: 'game' });
      if (s.game) return begin({ mode: 'free', resume: s.game, cls: 'game' });
      // A puzzle that cannot load leaves the normal start position.
      const list = theme && GAME_FROM_PUZZLE.includes(theme) ? await puzzles(theme, kind) : null;
      const p = list ? choosePuzzle(list, s.puzzles) : null;
      return begin({ mode: 'free', ...gameStartFen(theme, L, p), cls: 'game' });
    }
    go('wrap');
  };

  const homework = async () => {
    const hw = s.hw;
    if (!hw) return;
    if (hw.kind === 'lesson') return begin({ mode: 'learn', id: hw.id, recall: lesson(hw.id).goal === 'line' });
    const list = await puzzles(hw.theme, 'hw');
    const set = list ? pickSome(list, s.puzzles, Math.min(HW_N, hw.left), Math.random) : [];
    if (!set.length) { setNote(tr('ui.pzOffline')); return; }
    begin({ mode: 'set', set: { step: 'practice', list: set } });
  };

  /** A beginner's small game goes by its own name. */
  const stepName = (kind: StepKind) => kind === 'game' && view.small ? giftText(view.small, tr).title : tr('ui.cls.step.' + kind);
  return { view, run, homework, busy, note, stepName };
}

/** The homework line: a theme's puzzles, or a lesson again (a line lesson from memory); or that it is done. */
export function homeworkText(hw: Homework, tr: (p: string, v?: Record<string, string | number>) => string, lang: Lang): string {
  if (hw.kind === 'puzzles') return hw.left ? tr('ui.cls.hwPuzzles', { theme: tr('ui.pzThemes.' + hw.theme), n: hw.left }) : tr('ui.cls.hwDone');
  if (hw.done) return tr('ui.cls.hwDone');
  const L = lesson(hw.id);
  return tr(L.goal === 'line' ? 'ui.cls.hwLine' : 'ui.cls.hwLesson', { title: L.text[lang].title });
}
