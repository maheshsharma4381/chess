// Shared types for the pure logic in src/core. No React, no browser calls.

import type { Fact } from './facts.ts';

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
  /** A lesson added after the first 40: it does not count for the bosses and badges. */
  deep?: boolean;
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

/** One day's counts. `solved` counts puzzles solved; `played` counts the learner's own moves in coach games. */
export interface DayLog { lessons: number; games: number; fixed: number; moves: number; puzzles?: number; solved?: number; played?: number; fun?: number }

export interface SkillCount { moves: number; slips: number }

/** A move the coach took back: the child's first try at position `ply` (half-moves from the game's start). */
export interface Attempt { ply: number; uci: string; san: string; after?: Line[] | null }

/** A game in progress. `start` is the FEN it began from, when not the normal position. */
export interface SavedGame { pgn: string; side: Color; fen?: string; rated?: boolean; helps?: number; noHelp?: boolean; minLevel?: number; attempts?: Attempt[]; start?: string;
  /** Ladder games: the coach (0 = the first), and the learner's costliest move so far; the first games keep that move too. */
  ladder?: number; worst?: Worst }

/** The learner's costliest move of a ladder game. `fact` is the computed reason, when one was found. */
export interface Worst { fen: string; played: [Square, Square]; best: [Square, Square]; move: number; loss: number; fact?: Fact }

/** The ladder of coaches (core/ladder.ts). */
export interface Ladder {
  /** The day each coach was beaten; its length is the coach whose turn it is. */
  won: number[];
  /** The last games against that coach, oldest first, at most five: w, l or d. */
  last: string;
  /** Ladder games finished, to take turns with the colours. */
  n: number;
  /** The unfinished ladder game. It has a place of its own, so a class or free game never replaces it. */
  game?: SavedGame;
  /** The mistake of the last lost game, until the next win. */
  lost?: Worst;
}

/** The coach test (core/trial.ts): games by people whose rating is known. It touches nothing else in the state. */
export interface Trial {
  rating?: number; kind: TrialKind;
  games: TrialGame[];
  game?: SavedGame;
}
export type TrialKind = 'fide' | 'chesscom' | 'lichess';
/** `n` is the coach (0 = the first), `r` the tester's result, `moves` their own moves. */
export interface TrialGame { n: number; side: Color; r: 'w' | 'l' | 'd'; moves: number }

/** The learner's reason for a move that went wrong. */
export type Thought = 'attack' | 'defend' | 'place' | 'missed' | 'hurry' | 'trade' | 'king' | 'unsure';

/** A finished game, kept for review. */
export interface GameRecord {
  id: string;
  /** Day number, as `today()` gives it. */
  date: number;
  /** FEN when the game did not start from the normal position. */
  start?: string;
  /** The played line. */
  pgn: string;
  /** The child's side; null in a friend game. */
  side: Color | null;
  /** Coach level 0..3 the child chose, a coach of the ladder, or 'friend'. */
  opp: number | 'friend' | 'ladder';
  /** Which coach of the ladder, 0 = the first. */
  ladder?: number;
  result: 'w' | 'b' | 'draw';
  /** When it ended (ms); games kept before 29 Dec 2026 have only the day. */
  at?: number;
  attempts: Attempt[];
  /** Index i is the position after i half-moves; filled by the review. */
  evals?: (Line[] | null)[];
  /** Each player's accuracy, stored when the analysis completes, so that lists need not build the review again. */
  accuracy?: Partial<Record<Color, number | null>>;
  /** What the learner said they were thinking, by half-move (core/think.ts). */
  thoughts?: Record<number, Thought>;
  /** The review's mistakes are already in "My mistakes". */
  slipsAdded?: boolean;
}

/** The learner's game rating; history holds the day and the rating after each rated game. */
export interface GameRating { value: number; games: number; history: { d: number; r: number }[] }

export type Wood = 'walnut' | 'blue' | 'green' | 'dark' | 'marble' | 'purple' | 'pink' | 'night';
export type PieceSet = 'matte' | 'chessnut' | 'fantasy' | 'celtic' | 'spatial' | 'rhosgfx' | 'cburnett';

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
  /** Version of the default board look; a profile saved before 1 still had Chessnut on walnut as its default. */
  look: number;
  board3d: boolean;
  sounds: boolean;
  /** Play without help. */
  noHelp: boolean;
  /** The app's colours; dark unless chosen. */
  theme?: 'dark' | 'light';
}

export interface PuzzleStats { rating: number; solved: number; tried: number; seen: string[] }

export interface AppState extends Settings {
  ready: boolean;
  greeted: boolean;
  /** Where the path starts (core/levels.ts): 0 is the first level. */
  start: number;
  done: Record<string, number>;
  slips: Slip[];
  log: Record<number, DayLog>;
  skill: Partial<Record<GamePhase, SkillCount>>;
  game: SavedGame | null;
  /** Finished games, newest first. */
  games: GameRecord[];
  puzzles: PuzzleStats;
  rating: GameRating;
  xp: number;
  /** Badge id to the day it was earned. */
  badges: Record<string, number>;
  /** Wins against each coach strength 0..3. */
  wins: number[];
  /** One-time tips already seen, e.g. 'speak'. */
  tips: string[];
  /** Puzzle Rush: the most puzzles solved in one run, and how many runs. */
  rush: { best: number; runs: number };
  /** Random id sent on the weekly coach card, so the coach's page knows two cards are the same student. Made on first use. */
  cardId?: string;
  /** Today's class (spec 2026-12-27 coaching room): kept until it is finished, across days. */
  cls?: ClassState;
  /** Homework from the last finished class. */
  hw?: Homework;
  /** The envelope from the last finished class (core/gift.ts): what it holds, the day it came or was opened, and whether it was played. */
  gift?: { id: string; d: number; open?: true; done?: true };
  /** Every envelope opened so far, oldest first. */
  gifts?: string[];
  /** Mistakes retired from the notebook after five right answers. */
  kept?: number;
  /** The games of खेल का मैदान (spec 2026-12-27 fun games). */
  fun?: FunState;
  /** Counts the coach's homework is measured against (spec 2026-12-27 login and coach): puzzles solved per theme,
   * when each lesson was last finished, and finished games against the coach. Made on first use. */
  tally?: Tally;
  /** When each lesson's class practice was last done well (ms): the lesson is firm (core/picks.ts). */
  proof?: Record<string, number>;
  /** Where each coach homework started from, by homework id: taken once, the first time it is seen. */
  hwBase?: Record<string, HwBase>;
  /** When this profile was last really changed on this phone (ms). Housekeeping saves (the day's class roll,
   * homework baselines) leave it alone, so they never make an old copy look new. */
  updated?: number;
  /** The online copy's time when this phone last pulled or saved it (ms); see `decide` in core/sync.ts. */
  synced?: number;
  ladder?: Ladder;
  trial?: Trial;
  /** The stage tests taken (core/exam.ts), by stage: the most right answers, and when it was last taken (ms). */
  exams?: Record<number, { best: number; at: number }>;
  /** The first games, from which the coach finds the learner's level (core/check.ts); `end` is when the plan was taken (ms). */
  check?: { games: { id: string; opp: number; score: number }[]; end?: number };
}

export interface Tally { theme: Record<string, number>; lessonAt: Record<string, number>; coachGames: number }
export interface HwBase { at: number; solved: number; games: number }

/** Best results in the games: star-hunt levels ("stars:n:3" -> stars), the highest pawn-race level won, the best capture score,
 * the best save-the-king stars, and the day each boss was first won. */
export interface FunState { stars: Record<string, number>; pawns: number; capture: number; king: number; boss: Partial<Record<Stage, number>> }

/** The six steps of a class, always in this order. */
export type StepKind = 'warm' | 'learn' | 'ask' | 'practice' | 'game' | 'wrap';

export interface ClassState {
  /** The lesson the class is about. */
  id: string;
  /** Day it started. */
  d: number;
  done: StepKind[];
  /** "You tell me" positions right on the first try. */
  ask?: number;
  /** The class game's first slip, for the wrap screen. */
  moment?: { fen: string; played: [Square, Square]; best: [Square, Square] };
  gameId?: string;
  /** Day it finished. */
  end?: number;
  /** Day the warm-up was last decided, and whether it is in the class that day. */
  warmDay?: number;
  warm?: boolean;
}

export type Homework = { kind: 'puzzles'; theme: string; left: number } | { kind: 'lesson'; id: string; done?: boolean };
