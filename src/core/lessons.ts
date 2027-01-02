// Lesson content lives in src/content/lessons.json (PRD 10.1). This module types and indexes it.
import data from '../content/lessons.json' with { type: 'json' };
import type { Lesson, Stage } from './types.ts';
import type { Theme } from '../content/puzzles.ts';

export const STAGES: Stage[] = ['basics', 'opening', 'middlegame', 'endgame'];
export const STAGE_PIECE: Record<Stage, string> = { basics: 'wp', opening: 'wn', middlegame: 'wr', endgame: 'wq' };

const list = data as Lesson[];
export const LESSONS: Record<string, Lesson> = Object.fromEntries(list.map(l => [l.id, l]));
export const LESSON_IDS: string[] = list.map(l => l.id);
export const lessonsIn = (s: Stage): string[] => list.filter(l => l.stage === s).map(l => l.id);
/** Without the lessons added later (`deep`): what a boss or a stage badge asks for. */
export const coreIn = (s: Stage): string[] => lessonsIn(s).filter(id => !LESSONS[id]!.deep);
export const lesson = (id: string): Lesson => {
  const l = LESSONS[id];
  if (!l) throw new Error('No lesson ' + id);
  return l;
};

/** The puzzle theme of each lesson's idea; null when the puzzles have none. The chess expert checks this table. */
export const LESSON_THEME: Record<string, Theme | null> = {
  rook: null, bishop: null, queen: null, king: null, knight: null, pawn: null, check: null, checkmate: 'mateIn1', stalemate: null,
  castling: null, values: 'hangingPiece', enpassant: null,
  italian: null, london: null, queens: null, caro: null, ruylopez: null, scotch: null, french: null, sicilian: null, kingsindian: null,
  fork: 'fork', pin: 'pin', backrank: 'backRankMate', opera: 'mateIn2', sacrifice: 'mateIn2', skewer: 'skewer', discovered: 'discoveredAttack',
  deflection: 'mateIn2', weakf7: 'mateIn1', defender: 'hangingPiece', openfile: 'mateIn2', smothered: 'mateIn2',
  opposition: 'pawnEndgame', lucena: 'rookEndgame', queenmate: 'mateIn1', tworooks: 'mateIn1', rookmate: 'mateIn1', square: 'pawnEndgame', breakthrough: 'pawnEndgame',
  catalan: null, nimzo: null, greekgift: 'mateIn2', twobishops: 'mateIn2', windmill: 'discoveredAttack',
  triangle: 'pawnEndgame', philidor: 'rookEndgame', queenpawn: null,
  slav: null, evans: null, anastasia: 'mateIn3', doublecheck: 'doubleCheck', xray: 'xRayAttack', boden: 'mateIn3', wrongbishop: 'bishopEndgame', pawnrace: 'pawnEndgame', najdorf: null, english: null, interference: 'interference', clearance: 'clearance', zwischenzug: 'intermezzo', attraction: 'attraction', zugzwang: 'zugzwang', reti: 'pawnEndgame', grunfeld: null, vienna: null, trapped: 'trappedPiece', kinghunt: 'attraction', overload: 'deflection', underpromotion: 'underPromotion', saavedra: 'rookEndgame', simplify: 'queenEndgame',
  // The defensive puzzles start at 1100: too hard beside the stage 3 lessons, which ask their own positions.
  threat: null, fiveways: null, centre: null, escape: 'defensiveMove', kingwall: null, worstpiece: null
};
