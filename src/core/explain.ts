// Turning facts into words (PRD 8.3): the most important fact fills a template, two sentences at most.
// If no fact is found the coach says so honestly. Moves are spoken as words, never as notation.
import type { Lang } from './types.ts';
import type { Fact, FactId } from './facts.ts';
import { oblique, pick, raw, t } from '../content/i18n/index.ts';

const PIECE_KEYS = ['piece', 'by', 'target', 'pinned', 'behind', 'captured'] as const;
export const FALLBACK: FactId[] = ['threat', 'bestMove', 'worstPiece'];

export const pieceWord = (type: string, lang: Lang): string => raw<Record<string, string>>(lang, 'ui.pieces')[type] ?? type;

/** "Nf3" -> "knight to f3" / "घोड़ा f3 पर"; "exd5" -> "pawn takes on d5"; "O-O" -> "castle short". */
export function spokenMove(san: string, lang: Lang): string {
  const s = san.replace(/[+#!?]/g, '');
  if (s === 'O-O' || s === 'O-O-O') return lang === 'hi' ? (s === 'O-O' ? 'छोटा कैसल' : 'बड़ा कैसल') : s === 'O-O' ? 'castle on the king side' : 'castle on the queen side';
  const m = s.match(/^([KQRBN])?([a-h]?[1-8]?)(x)?([a-h][1-8])(?:=([QRBN]))?$/);
  if (!m) return san;
  const piece = pieceWord((m[1] || 'P').toLowerCase(), lang), to = m[4]!, promo = m[5] ? pieceWord(m[5].toLowerCase(), lang) : '';
  if (lang === 'hi') return `${m[3] ? `${oblique(piece)} से ${to} पर मारना` : `${piece} ${to} पर`}${promo ? `, और ${promo} बनाना` : ''}`;
  return `${piece} ${m[3] ? 'takes on' : 'to'} ${to}${promo ? ` and becomes a ${promo}` : ''}`;
}

/** Vars with piece letters replaced by words and SAN moves spoken. */
export function words(vars: Fact['vars'], lang: Lang): Record<string, string | number> {
  const out: Record<string, string | number> = { ...vars };
  for (const k of PIECE_KEYS) if (typeof vars[k] === 'string' && (vars[k] as string).length === 1) out[k] = pieceWord(vars[k] as string, lang);
  if (typeof vars.san === 'string') out.move = spokenMove(vars.san, lang);
  return out;
}

export function factText(f: Fact, lang: Lang, mode: 'say' | 'ask'): string {
  return pick(lang, `facts.${f.id}.${mode}`, words(f.vars, lang));
}

export interface Explanation { text: string; fact: Fact | null }

/**
 * The most important explanation for a slip.
 * prefer: 'threat' when the learner walked into something (danger), 'bestMove' when a chance was missed.
 */
export function explain(fs: Fact[], lang: Lang, mode: 'say' | 'ask', prefer: 'threat' | 'bestMove' = 'bestMove', skip: FactId[] = []): Explanation {
  const usable = fs.filter(f => !skip.includes(f.id));
  const main = usable.find(f => !FALLBACK.includes(f.id));
  if (main) return { text: factText(main, lang, mode), fact: main };
  const order: FactId[] = prefer === 'threat' ? ['threat', 'bestMove'] : ['bestMove', 'threat'];
  for (const id of order) {
    const f = usable.find(x => x.id === id);
    if (f) return { text: factText(f, lang, mode), fact: f };
  }
  return { text: t(lang, 'coach.help'), fact: null };
}
