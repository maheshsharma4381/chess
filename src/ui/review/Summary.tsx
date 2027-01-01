// The lower half of the report: a rise in accuracy, the parts of the game, and where to improve.
import { useMemo } from 'react';
import { accuracyGain, type Review } from '../../core/review.ts';
import type { Color, GamePhase, GameRecord } from '../../core/types.ts';
import { useApp } from '../ctx.tsx';
import { useOpenPuzzle } from '../useOpenPuzzle.ts';

const PHASES: GamePhase[] = ['opening', 'middlegame', 'endgame'];

/** `onLeave` runs before a puzzle is loaded, so the coach does not talk over the board. */
export function Summary({ record, review, onLeave }: { record: GameRecord; review: Review; onLeave(): void }) {
  const { s, tr } = useApp();
  const { open, busy, missing } = useOpenPuzzle();
  const gain = useMemo(() => record.side ? accuracyGain(s.games, record.id) : null, [s.games, record]);
  const shown = (['w', 'b'] as Color[]).filter(c => { const p = review.players[c]; return p && (gain || p.weakness || Object.keys(p.phases).length); });
  if (!shown.length) return null;
  return (
    <div className="summary">
      <h2>{tr('review.summary')}</h2>
      <div className="players">
        {shown.map(color => {
          const p = review.players[color]!;
          const name = tr(color === 'w' ? 'review.white' : 'review.black');
          return (
            <section key={color} aria-label={name}>
              <h3>{name}</h3>
              {!!gain && <p>{tr('review.gain', { n: gain })}</p>}
              {PHASES.map(ph => p.phases[ph] !== undefined && <p key={ph}>{tr('review.phase.' + ph)} {p.phases[ph]}%</p>)}
              {p.weakness && <>
                <h4>{tr('review.improve')}</h4>
                <p>{tr('review.weak.' + p.weakness)}</p>
                {p.theme && <button aria-busy={busy === p.theme} disabled={!!busy} onClick={() => { onLeave(); void open(p.theme!); }}>{tr('review.practice')}</button>}
              </>}
            </section>
          );
        })}
      </div>
      {missing && <p role="alert">{tr('ui.pzOffline')}</p>}
    </div>
  );
}
