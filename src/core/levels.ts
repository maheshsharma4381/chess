// The learning path in ten steps of skill (spec 2027-01-01 levels). Each mixes openings, tactics and endgames that a player
// of that strength can use. The reviewing chess coach checks this table.
import type { AppState } from './types.ts';

export const LEVELS: string[][] = [
  ['rook', 'bishop', 'queen', 'king', 'knight', 'pawn'],
  ['check', 'checkmate', 'values', 'castling', 'stalemate', 'enpassant'],
  ['fork', 'pin', 'threat', 'weakf7', 'queenmate', 'fiveways', 'backrank', 'italian', 'tworooks'],
  ['skewer', 'centre', 'defender', 'escape', 'rookmate', 'london', 'kingwall', 'discovered', 'opposition', 'worstpiece', 'opera', 'square'],
  ['deflection', 'openfile', 'caro', 'sacrifice', 'breakthrough', 'queens', 'scotch'],
  ['smothered', 'lucena', 'ruylopez', 'sicilian', 'french', 'kingsindian'],
  ['greekgift', 'philidor', 'catalan', 'twobishops', 'triangle', 'nimzo', 'windmill', 'queenpawn'],
  ['anastasia', 'slav', 'wrongbishop', 'doublecheck', 'evans', 'xray', 'pawnrace', 'boden'],
  ['interference', 'najdorf', 'zugzwang', 'zwischenzug', 'english', 'clearance', 'reti', 'attraction'],
  ['trapped', 'grunfeld', 'simplify', 'overload', 'vienna', 'underpromotion', 'saavedra', 'kinghunt']
];
/** 1..10, as shown. */
export const levelOf = (id: string): number => LEVELS.findIndex(l => l.includes(id)) + 1;

/** Levels the learner's answers say they know already: how the pieces move, and for a player also check, mate and the rules. */
export const known = (s: AppState): number => Math.min(s.start, 2);
/** Levels in the learner's order: from their own up, then what was passed over but is worth a class. */
export const levelsFor = (s: AppState): number[] => {
  const all = LEVELS.map((_, i) => i + 1);
  return [...all.slice(s.start), ...all.slice(known(s), s.start)];
};
