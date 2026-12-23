// Shared types for the pure logic in src/core. No React, no browser calls.

export type Lang = 'hi' | 'en';
export const LANGS: Lang[] = ['hi', 'en'];
export type Color = 'w' | 'b';
export type Stage = 'basics' | 'opening' | 'middlegame' | 'endgame';
export type GamePhase = 'opening' | 'middlegame' | 'endgame';
export type Square = string;

/** One engine line. Score is from the side to move. */
export interface Line { cp?: number; mate?: number; pv: string[] }

export type Goal = 'collect' | 'line' | 'best' | 'mate' | 'queen';

export interface LessonText { title: string; steps: string[]; win: string }

export interface Lesson {
  id: string;
  stage: Stage;
  side: Color;
  /** Piece shown on the path square, e.g. "wr". */
  piece: string;
  goal: Goal;
  fen?: string;
  line?: string[];
  best?: string;
  /** For line lessons: how many plies of the line the home-screen preview shows. */
  previewPly?: number;
  text: Record<Lang, LessonText>;
  reviewedBy?: string;
}

export interface Slip {
  fen: string;
  played: [Square, Square];
  best: [Square, Square];
  box: number;
  due: number;
}

export interface DayLog { lessons: number; games: number; fixed: number; moves: number; puzzles?: number }

export interface SkillCount { moves: number; slips: number }

export interface SavedGame { pgn: string; side: Color; fen?: string; rated?: boolean; helps?: number; noHelp?: boolean; minStrength?: number }

/** The learner's game rating; history holds the day and the rating after each rated game. */
export interface GameRating { value: number; games: number; history: { d: number; r: number }[] }

export type Wood = 'walnut' | 'blue' | 'green' | 'dark' | 'marble' | 'purple' | 'pink' | 'night';
export type PieceSet = 'chessnut' | 'fantasy' | 'celtic' | 'spatial' | 'rhosgfx' | 'cburnett';

export interface Settings {
  lang: Lang;
  /** Coach strength 0..3 (PRD 8.6 levels 1..4). */
  level: number;
  talk: 'less' | 'normal';
  captions: boolean;
  rate: number;
  voiceName: string;
  adapt: boolean;
  wood: Wood;
  set: PieceSet;
  board3d: boolean;
  sounds: boolean;
  /** Play without help. */
  noHelp: boolean;
}

export interface PuzzleStats { rating: number; solved: number; tried: number; seen: string[] }

export interface AppState extends Settings {
  ready: boolean;
  greeted: boolean;
  /** First stage index chosen at first open (0 basics, 1 opening, 2 middlegame, 3 endgame). */
  start: number;
  done: Record<string, number>;
  slips: Slip[];
  log: Record<number, DayLog>;
  skill: Partial<Record<GamePhase, SkillCount>>;
  game: SavedGame | null;
  puzzles: PuzzleStats;
  rating: GameRating;
  xp: number;
  /** Badge id to the day it was earned. */
  badges: Record<string, number>;
  /** Wins against each coach strength 0..3. */
  wins: number[];
}
