// The coach looks at the newest games by itself while the learner is on Home or the lesson page (spec 2026-12-29 coach picks).
import { useEffect } from 'react';
import type { AppState, GameRecord } from '../core/types.ts';
import { GAMES_N } from '../core/picks.ts';
import { accuracyOf } from '../core/review.ts';
import { analyseGame, inTurn } from '../play/analysis.ts';
import type { Engine } from '../engine/engine.ts';

/** The page comes first: the work starts once it has settled. */
const WAIT_MS = 2500;

export const waiting = (s: AppState): GameRecord[] =>
  s.games.filter(g => g.opp !== 'friend' && g.side).slice(0, GAMES_N).filter(g => !accuracyOf(g));

interface Run { on: boolean; s: AppState; engine: Engine; busy(): boolean; pin(): { same(): boolean; save(): void } }

export function useAutoAnalysis({ on, s, engine, busy, pin }: Run): void {
  useEffect(() => {
    if (!on) return;
    let gone = false;
    const h = setTimeout(() => {
      const profile = pin();
      const cancelled = () => gone || !profile.same() || busy();
      void (async () => {
        for (const g of waiting(s)) {
          if (cancelled()) return;
          await inTurn(g, () => cancelled() ? Promise.resolve() : analyseGame(engine, g, { state: s, save: profile.save, cancelled }));
        }
      })().catch(() => { /* the engine stopped: the next visit goes on from here */ });
    }, WAIT_MS);
    // The engine is left alone: a board that opens may already be searching. The position being looked at is dropped.
    return () => { gone = true; clearTimeout(h); };
  }, [on, s, engine]); // eslint-disable-line react-hooks/exhaustive-deps
}
