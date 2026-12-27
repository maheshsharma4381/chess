// What a card in "मेरे पत्ते" shows (spec 2026-12-27 fun games, section 9): its piece, title and line.
import { LESSONS, STAGE_PIECE } from '../core/lessons.ts';
import type { Lang, Stage } from '../core/types.ts';

const GAME_PIECE: Record<string, string> = { stars: 'wn', pawns: 'wp', capture: 'bn', king: 'wk' };
const BOSS_PIECE: Record<string, string> = { basics: 'wq', opening: 'wn', middlegame: 'wr', endgame: 'wk' };

export interface CardText { piece: string; title: string; line: string; kind: 'lesson' | 'game' | 'boss'; id: string }

export function cardText(card: string, tr: (k: string, v?: Record<string, string | number | undefined>) => string, lang: Lang): CardText {
  const [kind, id] = card.split(':') as ['lesson' | 'game' | 'boss', string];
  if (kind === 'lesson') {
    const L = LESSONS[id]!;
    return { kind, id, piece: L.piece || STAGE_PIECE[L.stage], title: L.text[lang].title, line: tr('ideas.' + id) };
  }
  if (kind === 'game') return { kind, id, piece: GAME_PIECE[id]!, title: tr(`ui.fun.games.${id}.name`), line: tr('ui.fun.cards.game.' + id) };
  return { kind, id, piece: BOSS_PIECE[id as Stage]!, title: tr('ui.fun.boss.' + id), line: tr('ui.fun.cards.boss.' + id) };
}
