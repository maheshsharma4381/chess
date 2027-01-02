// The board screen's brain: lessons, free games, friend games, "My mistakes", puzzles and Puzzle Rush. No React and no browser calls here;
// the engine and the voice come in through deps, so this can be tested with fakes.
import { Chess, type Move } from 'chess.js';
import type { AppState, Attempt, Color, GameRecord, Lang, Lesson, Line, SavedGame, Stage, StepKind, Worst } from '../core/types.ts';
import { judge, pickReply, phase, uciMove, win, type Judgement } from '../core/judge.ts';
import { facts, flip, standing, worstPiece, type Fact } from '../core/facts.ts';
import { explain, factText, FALLBACK, pieceWord, spokenMove } from '../core/explain.ts';
import { intent as readIntent, type Intent } from '../core/intent.ts';
import { habitOf } from '../core/think.ts';
import * as M from '../core/manner.ts';
import { LESSONS, lessonsIn } from '../core/lessons.ts';
import { finishLesson, finishGame, countGame, countMove, countPlayed, addSlip, grade, due, countPuzzle, today } from '../core/srs.ts';
import { addGame, newGameId } from '../core/games.ts';
import { tally } from '../core/homework.ts';
import { checking } from '../core/check.ts';
import { COACHES, coachMove, ladderFor, linesFor, nextSide, recordLadder, type LadderResult } from '../core/ladder.ts';
import { recordTrial, trialFor, trialSide } from '../core/trial.ts';
import { rateGame, COACH_RATING, type RatingChange } from '../core/rating.ts';
import { XP, newBadges } from '../core/rewards.ts';
import { RUSH, rushStart, rushTarget, pickRush, endRush } from '../core/rush.ts';
import { pick, t, raw } from '../content/i18n/index.ts';
import { heroTargets, starLevel, starNext, starScore, type Hero, type StarLevel } from '../core/fun/stars.ts';
import { PAWN_LEVELS, pawnEnd, pawnReply, pawnStart } from '../core/fun/pawns.ts';
import { kingRound, wayOf, type KingTask, type Way } from '../core/fun/king.ts';
import { CAPTURE, captureStars, kingStars } from '../core/fun/capture.ts';
import { cardsOf, fun, recordBoss, recordCapture, recordKing, recordPawns, recordStars } from '../core/fun/progress.ts';
import type { Engine } from '../engine/engine.ts';
import { drawReply, type Level, type Reply } from '../content/explorer.ts';

export interface Puzzle { id: string; fen: string; moves: string[]; rating: number; theme: string }

export type Mode = 'learn' | 'free' | 'fix' | 'puzzle' | 'friend' | 'rush' | 'set' | 'test' | 'mini';
/** A game from खेल का मैदान (spec 2026-12-27 fun games). */
export type Mini =
  | { game: 'stars'; piece: Hero; n: number }
  | { game: 'pawns'; level: 1 | 2 | 3 }
  | { game: 'king'; seed: number }
  | { game: 'capture' }
  | { game: 'boss'; stage: Stage };
/** What the game bar shows (PRD 6.3, the bar in the lesson bar's place). */
export type GameBar =
  | { game: 'stars'; piece: Hero; n: number; moves: number; par: number; got: number; total: number }
  | { game: 'pawns'; level: number; mine: number; theirs: number }
  | { game: 'capture'; score: number; ends: number }
  | { game: 'king'; i: number; total: number; way: Way }
  | { game: 'boss'; stage: Stage; left: number | null; i?: number; total?: number };
export type GoalKind = 'collect' | 'line' | 'recall' | 'best' | 'mate' | 'queen' | 'set' | 'test';
export interface Options {
  mode: Mode;
  id?: string;
  recall?: boolean;
  fen?: string;
  side?: Color;
  resume?: SavedGame;
  more?: boolean;
  puzzle?: Puzzle;
  /** Puzzle Rush: the puzzles to draw from. */
  pool?: Puzzle[];
  /** Friend games: turn the board to the side to move. */
  flip?: boolean;
  /** `fix` from a game review: this one position, then back to that review. */
  reviewId?: string;
  /** Started from today's class for this step: the result carries it, and only such results move the class on. */
  cls?: StepKind;
  /** Started from the class's envelope (core/gift.ts): the result carries it. */
  gift?: string;
  /** `fix`: at most this many due positions (the class warm-up). */
  max?: number;
  /** A class set: guided "you tell me" positions, or practice puzzles, one after another. */
  set?: { step: 'ask' | 'practice'; list: Puzzle[] };
  /** The positions of the placement test, or of a stage's test. */
  test?: Puzzle[];
  /** With `test`: a stage's test (core/exam.ts), with the lesson behind each position. */
  exam?: { n: number; lessons: string[] };
  /** A game from खेल का मैदान. */
  mini?: Mini;
  /** Started from the Games page or a coach of the ladder: the board's exit goes back there. */
  from?: 'games' | 'ladder-coach' | 'trial';
  /** `free` against this coach of the ladder: no help, no easing, no rating (spec 2026-12-30 coach ladder). */
  ladder?: number;
  /** With `ladder`: a game of the coach test (core/trial.ts). Only its result is kept, apart from everything else. */
  trial?: boolean;
  /** Opening practice: the coach answers with real replies at this level while the data lasts (spec 2026-12-29). */
  practice?: { level: Level; side: Color; line?: string[] };
}

export interface Moment { fen: string; played: [string, string]; best: [string, string] }
export type Outcome =
  | { kind: 'lesson'; id: string; recall?: boolean; stars: number; slips: number; text: string; fen: string; side: Color; badges?: string[]; newCard?: string }
  | { kind: 'mini'; game: Mini['game']; piece?: Hero; level?: number; stage?: Stage; won: boolean; stars: number; score?: number; best?: number;
      moves?: number; par?: number; xp: number; party?: boolean; newCard?: string; badges?: string[]; why?: string }
  | { kind: 'game'; worst?: Worst; id?: string; won: boolean | null; slips: Moment[]; fen: string; side: Color; rating?: RatingChange; badges?: string[]; gameId?: string; ladder?: LadderResult; trial?: boolean }
  | { kind: 'fix'; fixed: number; reviewId?: string; badges?: string[] }
  | { kind: 'puzzle'; id: string; theme: string; solved: boolean; rating: number; fen: string; side: Color; badges?: string[] }
  | { kind: 'friend'; winner: Color | null; fen: string; gameId?: string; flip?: boolean }
  | { kind: 'rush'; score: number; best: number; prev: number; newBest: boolean; why: 'time' | 'lives' | 'empty'; badges?: string[] }
  | { kind: 'safety'; text: string }
  | { kind: 'set'; step: 'ask' | 'practice'; right: number; total: number; badges?: string[] }
  | { kind: 'test'; right: boolean[]; exam?: { n: number; lessons: string[]; ids: string[] } };
/** A result, and the class step or the envelope its session was started for. */
export type Result = Outcome & { cls?: StepKind; gift?: string };

export type Mood = 'idle' | 'talk' | 'think';

export interface Deps {
  engine: Engine;
  state: AppState;
  save(): void;
  /** Speak (or show) the words; resolves when done. */
  speak(text: string, lang: Lang): Promise<void>;
  stopSpeech(): void;
  changed(): void;
  done(r: Result): void;
  leave(): void;
  wait?(ms: number): Promise<void>;
  now?(): number;
  random?(): number;
  setTimer?(f: () => void, ms: number): () => void;
  /** Opening name for a position, if known (Phase 3). */
  openingName?(fen: string): string | null;
  /** The replies played after these moves at this level, with their shares; empty past the data. */
  bookReplies?(level: Level, sans: string[]): Promise<Reply[]>;
}

const clean = (s: string) => s.replace(/[+#]/g, '');
/** The words in the pieces they are spoken in: at most two sentences each (AGENTS: language rule). */
export function chunks(text: string): string[] {
  const parts = text.match(/[^.?!।]+[.?!।]+|[^.?!।]+$/g)?.map(s => s.trim()).filter(Boolean) ?? [text];
  return parts.flatMap((_, i) => (i % 2 ? [] : [parts.slice(i, i + 2).join(' ')]));
}
const realWait = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

export class Session {
  // What the board shows
  fen = new Chess().fen();
  side: Color = 'w';
  last: string[] = [];
  /** n goes up with every move made on the board, so the screen knows when to play a sound. */
  sound: { n: number; kind: 'move' | 'capture' | 'check' } = { n: 0, kind: 'move' };
  arrow: [string, string] | null = null;
  bad: string[] = [];
  busy = true;
  mood: Mood = 'idle';
  caption = '';
  active = false;
  opts: Options = { mode: 'free' };

  private g = new Chess();
  private lesson: Lesson | null = null;
  private step = 0;
  private tries = 0;
  private hints = 0;
  private slips = 0;
  private fixed = 0;
  /** This "My mistakes" position was just answered right and moved on towards being learned. */
  private advanced = false;
  private moments: Moment[] = [];
  /** First tries the coach took back, one per position, for the game record. */
  private attempts: Attempt[] = [];
  private startFen: string | undefined;
  private seenPhase = 'opening';
  private run = 0;
  private pre: Promise<Line[]> | null = null;
  private manner: M.MannerState = M.fresh();
  private levelShift = 0;
  private quiet = false;
  private moveStart = 0;
  private lastFacts: Fact[] | null = null;
  private explained = new Set<string>();
  private lastSaid = '';
  private cancelIdle: () => void = () => {};
  private pz = { step: 0, wrong: 0, failed: false };
  /** A class set or the placement test in progress: the list, where we are, and the answers so far. */
  private st: { list: Puzzle[]; i: number; right: number; answers: boolean[] } | null = null;
  /** `fix` positions done in this run, for `max`. */
  private fixN = 0;
  /** The Puzzle Rush in progress: score, lives left, when the clock runs out, puzzles already shown. */
  private rs: { start: number; score: number; lives: number; ends: number; used: Set<string>; stopClock: () => void } | null = null;
  private sayId = 0;
  /** Cards already earned when this session began, to spot a new one. */
  private cards0: string[] = [];
  /** A game from खेल का मैदान in progress. */
  private fn: {
    stars?: { level: StarLevel; at: string; left: string[]; moves: number; hist: { from: string; to: string; star: boolean }[] };
    king?: { tasks: KingTask[]; i: number; mistakes: number; right: number };
    boss?: { stage: Stage; limit: number | null; used: number; list: Puzzle[]; i: number };
  } = {};
  private named = false;
  /** Opening practice: the book reply the coach just played, to say how common it is; and whether the book has run out. */
  private bookNote: Reply | null = null;
  private bookOut = false;
  private saidBookEnd = false;
  private helps = 0;
  private rated = false;
  private noHelpGame = false;
  /** The coach of the ladder being played, and the learner's costliest move so far (also in the first games). */
  private lad: number | undefined;
  private worst: Worst | undefined;
  private ended = false;
  /** Weakest level the child chose during this game ("easier", "harder", the picker). Saved with the game. */
  private minLevel = 0;
  /** Weakest strength the coach played at in this sitting, automatic eases included (PRD 8.8).
   *  Kept in memory only, never saved: manner signals must not reach storage. */
  private sittingMin = 0;

  constructor(private d: Deps) {}

  private get S() { return this.d.state; }
  /** Every result goes out here, tagged with the class step its session was started for. */
  private report(r: Outcome) { const { cls, gift } = this.opts; this.d.done({ ...r, ...(cls && { cls }), ...(gift && { gift }) }); }
  private get lang(): Lang { return this.S.lang; }
  private wait(ms: number) { return (this.d.wait ?? realWait)(ms); }
  private now() { return (this.d.now ?? Date.now)(); }
  private rnd() { return (this.d.random ?? Math.random)(); }
  private emit() { this.d.changed(); }
  private goal() { return this.opts.mode === 'learn' ? this.lesson?.goal : undefined; }
  private book(): string[] | null { return this.opts.mode === 'learn' && this.lesson?.line ? this.lesson.line : null; }
  private piece(type: string) { return pieceWord(type, this.lang); }
  private sync() { this.fen = this.g.fen(); }
  private get friend() { return this.opts.mode === 'friend'; }
  get isFriend() { return this.friend; }
  /** One of the games that find the learner's level (core/check.ts). */
  private get first(): boolean { return this.opts.mode === 'free' && this.lad === undefined && checking(this.S); }
  /** The coach of the ladder on the board, or null. */
  get ladder(): number | null { return this.lad ?? null; }
  /** A game of the coach test. */
  get trial(): boolean { return this.lad !== undefined && !!this.opts.trial; }
  /**
   * What the coach of the learner's class may see now (spec 2026-12-27 login and coach, section 6), or null off the board.
   * A friend game sends only that it is one: the friend did not agree to be watched.
   */
  liveState(): { activity: string; fen: string | null; last: [string, string] | null; slips: number; side: Color | null; friend: boolean } | null {
    if (!this.active) return null;
    if (this.friend) return { activity: 'friend', fen: null, last: null, slips: 0, side: null, friend: true };
    const m = this.opts.mode;
    const activity = m === 'free' ? `game:${Math.max(1, Math.ceil(this.g.history().length / 2))}`
      : m === 'learn' ? `lesson:${this.opts.id ?? ''}`
      : m === 'puzzle' || m === 'set' || m === 'rush' ? `puzzles:${this.S.log[today()]?.solved ?? 0}`
      : m === 'mini' ? 'fun' : m === 'fix' ? 'fix' : 'play';
    const last = this.last.length >= 2 ? [this.last[0]!, this.last[1]!] as [string, string] : null;
    return { activity, fen: this.g.fen(), last, slips: this.slips, side: this.side, friend: false };
  }
  get turn(): Color { return this.g.turn(); }
  get over() { return this.g.isGameOver(); }
  /** The moves played so far, for the list beside the board; only in whole games. */
  get moves(): Move[] { return this.opts.mode === 'free' || this.friend ? this.g.history({ verbose: true }) : []; }
  get listsMoves(): boolean { return this.opts.mode === 'free' || this.friend; }
  /** How far the learner is with the lesson's goal, for the lesson bar. Learn mode only; null otherwise. */
  get goalProgress(): { kind: GoalKind; done: number; total: number } | null {
    if ((this.opts.mode === 'set' || this.opts.mode === 'test') && this.st) return { kind: this.opts.mode, done: this.st.i, total: this.st.list.length };
    const L = this.opts.mode === 'learn' ? this.lesson : null;
    if (!L) return null;
    if (L.goal === 'collect') {
      const pawns = (fen: string) => (fen.split(' ')[0]!.match(/p/g) || []).length;
      const start = pawns(L.fen ?? ''), left = pawns(this.g.fen());
      if (L.id !== 'pawn') return { kind: 'collect', done: start - left, total: start };
      const queen = /Q/.test(this.g.fen().split(' ')[0]!) ? 1 : 0;
      return { kind: left ? 'collect' : 'queen', done: start - left + queen, total: start + 1 };
    }
    if (L.goal === 'line' && L.line) {
      const first = L.fen && this.load(L.fen).turn() === L.side ? 0 : L.side === 'w' ? 0 : 1, mine = L.line.map((_, i) => i).filter(i => i % 2 === first);
      return { kind: this.opts.recall ? 'recall' : 'line', done: mine.filter(i => i < this.step).length, total: mine.length };
    }
    return { kind: L.goal as GoalKind, done: 0, total: 1 };
  }
  /** Which side is at the bottom of the board. */
  get view(): Color { return this.friend && !this.opts.flip ? 'w' : this.side; }
  private noteMove(m: Move) {
    this.last = [m.from, m.to];
    this.sound = { n: this.sound.n + 1, kind: /[+#]/.test(m.san) ? 'check' : m.captured ? 'capture' : 'move' };
  }
  get canHint() { return !this.noHelpGame && !this.friend && !this.rush && this.opts.mode !== 'test' && this.mini !== 'capture'; }
  get canUndo() {
    if (this.opts.mode === 'mini') return !this.ended && (this.mini === 'stars' ? !!this.fn.stars?.hist.length : this.mini === 'pawns' && this.g.history().length > 0);
    return !this.noHelpGame && !this.nothingToUndo && !this.rush && this.opts.mode !== 'set' && this.opts.mode !== 'test';
  }
  /** Which game from खेल का मैदान is on, if any. */
  private get mini(): Mini['game'] | undefined { return this.opts.mode === 'mini' ? this.opts.mini?.game : undefined; }
  /** Puzzle Rush, or free capture, which runs on the rush clock. */
  private get rush() { return this.opts.mode === 'rush' || this.mini === 'capture'; }
  /** For the rush bar: score, lives left and when the clock runs out (the deps' clock). Null outside a run. */
  get rushInfo(): { score: number; lives: number; ends: number } | null {
    return this.rs && this.opts.mode === 'rush' ? { score: this.rs.score, lives: this.rs.lives, ends: this.rs.ends } : null;
  }
  /** A coach game in which the child has not moved yet: at most the coach has. */
  private get nothingToUndo() { return this.opts.mode === 'free' && this.g.history().length < (this.g.turn() === this.side ? 2 : 1); }
  /** Count help in a free game; written into the saved game at once, so leaving does not forget it. */
  private helped(n: number) {
    if (this.opts.mode !== 'free') return;
    this.helps += n;
    if (this.S.game) { this.S.game.helps = this.helps; this.d.save(); }
  }
  /** Ids of the badges earned just now, if any; call just before done(). */
  private badges(): string[] | undefined {
    const got = newBadges(this.S);
    if (!got.length) return undefined;
    this.d.save(); return got;
  }

  // ---------- speaking ----------
  /** Speak at most two sentences at a time (AGENTS: language rule). */
  async say(text: string): Promise<void> {
    if (!text) return;
    const id = ++this.sayId;
    this.lastSaid = text;
    for (const chunk of chunks(text)) {
      if (id !== this.sayId) return;
      this.caption = chunk; this.mood = 'talk'; this.emit();
      try { await this.d.speak(chunk, this.lang); } catch { /* voice failed: captions already show the words */ }
    }
    if (id === this.sayId) { this.mood = 'idle'; this.emit(); }
  }
  private line(key: string, v?: Record<string, string | number>) { return this.say(pick(this.lang, 'coach.' + key, v, () => this.rnd())); }
  hush() { this.sayId++; this.d.stopSpeech(); if (this.mood === 'talk') { this.mood = 'idle'; this.emit(); } }

  // ---------- engine ----------
  private analyse(fen: string, lines: number, ms: number) { return this.d.engine.analyse(fen, { lines, ms }); }
  private prep() {
    this.pre = this.friend || this.trial || this.rush || this.opts.mode === 'test' || (this.opts.mode === 'mini' && this.mini !== 'boss') || this.g.isGameOver() || this.goal() === 'collect' ? null : this.analyse(this.g.fen(), 3, 600);
  }

  // ---------- start ----------
  begin(o: Options): Promise<void> {
    this.run++; this.hush(); this.d.engine.stop(); this.cancelIdle(); this.stopRush();
    if (o.mode !== 'fix' || !o.more) { this.fixed = 0; this.fixN = 0; }
    this.advanced = false;
    this.opts = o;
    const free = o.mode === 'free';
    const lad = this.lad = free ? o.resume?.ladder ?? o.ladder : undefined;
    this.worst = o.resume?.worst;
    // No rating from the ladder until people with known ratings have played its coaches.
    this.rated = free && lad === undefined && (o.resume ? o.resume.rated === true : !o.fen);
    this.noHelpGame = free && (lad !== undefined || (o.resume ? !!o.resume.noHelp : !o.fen && this.S.noHelp));
    this.helps = o.resume?.helps ?? 0; this.ended = false;
    this.lesson = o.mode === 'learn' && o.id ? LESSONS[o.id] ?? null : null;
    this.attempts = [...o.resume?.attempts ?? []];
    this.startFen = o.resume ? o.resume.start : o.fen;
    this.step = this.slips = this.tries = this.hints = 0;
    this.named = !!o.resume; this.moments = []; this.arrow = null; this.last = []; this.bad = []; this.lastFacts = null; this.explained.clear();
    this.caption = '';
    this.manner = M.fresh(this.now()); this.levelShift = 0; this.quiet = false; this.pz = { step: 0, wrong: 0, failed: false };
    // An old saved game may still carry minStrength, which could hold an automatic ease: it is ignored, and the next save drops it.
    this.minLevel = Math.min(o.resume?.minLevel ?? this.S.level, this.S.level);
    this.sittingMin = this.strength();
    this.active = true;
    this.cards0 = cardsOf(this.S); this.fn = {};
    if (o.mode === 'mini') return this.miniBegin(o);
    const fen = o.puzzle?.fen ?? o.fen ?? this.lesson?.fen;
    this.side = this.lesson?.side ?? 'w';
    this.g = fen ? this.load(fen) : new Chess();
    if (o.mode === 'fix' || (o.mode === 'free' && o.fen)) this.side = o.side ?? (this.g.turn() as Color);
    if (o.mode === 'friend') this.side = this.g.turn() as Color;
    if (o.mode === 'free' && o.practice && !o.fen && !o.resume) this.side = o.practice.side;
    if (lad !== undefined && !o.resume) this.side = o.trial ? trialSide(this.S) : nextSide(this.S);
    this.bookNote = null; this.bookOut = false; this.saidBookEnd = false;
    if (o.resume) { this.g = new Chess(); try { this.g.loadPgn(o.resume.pgn); } catch { this.g = new Chess(o.resume.fen); } this.side = o.resume.side; }
    this.seenPhase = phase(this.g.fen(), this.g.history().length);
    const bk = this.book();
    if (bk && this.g.turn() !== this.side) { this.g.move(bk[0]!); this.step = 1; }
    this.sync();
    const id = this.run;

    if (o.mode === 'rush') return this.rushBegin(o.pool ?? []);
    if (o.mode === 'set' || o.mode === 'test') { this.st = { list: (o.mode === 'set' ? o.set?.list : o.test) ?? [], i: 0, right: 0, answers: [] }; return this.setNext(); }
    if (o.mode === 'puzzle' && o.puzzle) {
      this.busy = true; this.emit();
      return (async () => {
        await this.wait(700); if (id !== this.run) return;
        const m = this.g.move(uciMove(o.puzzle!.moves[0]!));
        this.side = this.g.turn() as Color; this.noteMove(m); this.pz.step = 1; this.sync();
        this.yourTurn();
        await this.line('pzStart', { side: t(this.lang, 'coach.' + (this.side === 'w' ? 'white' : 'black')) });
      })();
    }
    if (lad !== undefined) {
      // Left between the last move and the result: the result still counts.
      if (this.g.isGameOver()) return this.finish();
      if (!o.resume) void this.line('ladder.start', { name: this.coachName(lad), side: t(this.lang, 'coach.' + (this.side === 'w' ? 'white' : 'black')) });
    }
    if (!this.g.isGameOver() && this.g.turn() !== this.side && this.goal() !== 'collect') { this.busy = true; this.emit(); return this.reply(id); }
    this.yourTurn();
    if (o.mode === 'friend') return Promise.resolve();
    const moves = this.g.history().length;
    const open = async () => {
      if (id !== this.run || this.g.history().length !== moves) return;
      if (o.mode === 'fix') return this.line(o.reviewId ? 'try.start' : 'fix');
      if (o.mode === 'free') return o.fen || o.resume || lad !== undefined ? undefined : this.opening();
      if (this.book()) return this.teach();
      return this.say(this.lesson!.text[this.lang].steps[0]!);
    };
    return open();
  }

  /** The start of a game: a habit of playing fast or missing the reply is what the coach reminds of. */
  private opening() {
    if (checking(this.S)) return this.line('firstGame');
    const h = habitOf(this.S);
    return h && (h.thought === 'hurry' || h.thought === 'missed') ? this.say(t(this.lang, 'ui.think.tip.' + h.thought)) : this.line('free');
  }

  private load(fen: string): Chess {
    try { return new Chess(fen); } catch { return new Chess(fen, { skipValidation: true }); }
  }

  private coachName(n: number) { return raw<string[]>(this.lang, 'ui.ladder.names')[n]!; }

  /** Keep the game as it stands. A ladder game counts from the learner's first move. */
  private saveGame() {
    const x: SavedGame = { pgn: this.g.pgn(), side: this.side, fen: this.g.fen(), rated: this.rated, helps: this.helps, noHelp: this.noHelpGame, minLevel: this.minLevel, attempts: [...this.attempts], ...this.startPart(), ...(this.first && this.worst && { worst: this.worst }) };
    if (this.lad === undefined) this.S.game = x;
    else if (this.g.history().length > (this.side === 'w' ? 0 : 1)) (this.trial ? trialFor(this.S) : ladderFor(this.S)).game = { ...x, ladder: this.lad, ...(this.worst && { worst: this.worst }) };
    this.d.save();
  }

  private yourTurn() {
    this.busy = false; this.tries = 0; this.hints = 0; this.moveStart = this.now();
    if (this.opts.mode === 'free' && !this.g.isGameOver()) this.saveGame();
    this.prep(); this.sync(); this.emit();
    this.cancelIdle();
    if (this.S.adapt && this.opts.mode === 'free' && !this.noHelpGame) {
      const id = this.run, at = this.g.history().length;
      this.cancelIdle = (this.d.setTimer ?? ((f, ms) => { const h = setTimeout(f, ms); return () => clearTimeout(h); }))(() => {
        if (id !== this.run || this.busy || this.g.history().length !== at) return;
        if (M.onIdle(this.manner, M.IDLE_MS) === 'offer_hint') void this.say(pick(this.lang, 'manner.offer_hint', undefined, () => this.rnd()));
      }, M.IDLE_MS);
    }
  }

  // ---------- the learner moves ----------
  legalTargets(from: string): { to: string; capture: boolean }[] {
    if (this.busy) return [];
    const st = this.fn.stars;
    if (st) return from === st.at ? heroTargets(st.level.piece, from, new Set(st.level.rocks)).map(to => ({ to, capture: false })) : [];
    const p = this.g.get(from as never);
    if (!p || p.color !== this.side) return [];
    return this.g.moves({ square: from as never, verbose: true }).map(m => ({ to: m.to, capture: !!m.captured }));
  }
  pieceAt(sq: string) { return this.g.get(sq as never) ?? null; }

  async play(from: string, to: string, promotion = 'q'): Promise<void> {
    if (this.busy || !this.active) return;
    if (this.opts.mode === 'mini' && this.opts.mini?.game === 'stars') return this.starMove(from, to);
    // Words about the position before this move no longer fit the board.
    this.busy = true; this.hush(); this.cancelIdle(); this.arrow = null; this.bad = []; this.caption = '';
    const id = this.run, before = this.pre, fen0 = this.g.fen(), took = this.now() - this.moveStart;
    const prevMove = this.g.history({ verbose: true }).at(-1);
    let m: Move;
    try { m = this.g.move({ from, to, promotion }); } catch { this.busy = false; this.emit(); return; }
    this.noteMove(m); this.sync(); this.emit();

    // Saved before the coach answers, so leaving the board is no way to take a bad move back.
    if (this.lad !== undefined) this.saveGame();
    if (this.friend) return this.friendMove();
    if (this.trial) return this.g.isGameOver() ? this.finish() : this.reply(id);
    if (this.mini === 'pawns') return this.pawnMove(m, id);
    if (this.mini === 'king') return this.kingMove(m, fen0, id);
    if (this.mini === 'boss') return this.bossMove(m, id);
    if (this.goal() === 'collect') {
      this.theirs();
      const b = this.g.fen().split(' ')[0]!, pawn = this.opts.id === 'pawn';
      if (!/p/.test(b) && (!pawn || /Q/.test(b))) return this.complete();
      this.busy = false; this.sync(); this.emit(); return;
    }

    if (this.rush) return this.rushMove(m, fen0, id);
    if (this.opts.mode === 'test') return this.testMove(m, fen0, id);
    if (this.opts.mode === 'set') return this.setMove(m, fen0, id);
    if (this.opts.mode === 'puzzle') return this.puzzleMove(m, fen0, id);

    const bk = this.book();
    if (bk && this.step < bk.length) {
      const ok = clean(m.san) === clean(bk[this.step]!);
      countMove(this.S, this.lesson!.fen ? phase(fen0, this.step) : 'opening', !ok); this.d.save();
      if (ok) { this.step++; return this.reply(id); }
      const want = new Chess(fen0).move(bk[this.step]!);
      this.slips++;
      await this.wait(500); if (id !== this.run) return;
      this.g.undo(); this.last = []; this.arrow = [want.from, want.to]; this.busy = false; this.sync(); this.emit();
      return this.line('detour', { piece: this.piece(want.piece), to: want.to });
    }

    this.mood = 'think'; this.emit();
    let lines = before ? await before : [];
    if (id !== this.run) return;
    if (!lines.length && !new Chess(fen0).isGameOver()) { lines = await this.analyse(fen0, 3, 500); if (id !== this.run) return; }
    const over = this.g.isGameOver();
    const after = over || !lines[0] || lines[0].pv[0] === m.lan ? null : await this.analyse(this.g.fen(), 1, 450);
    if (id !== this.run) return;
    this.mood = 'idle';
    let j: Judgement = judge(lines, m.lan, after);
    if (over) j = { ...j, kind: !this.g.isCheckmate() && lines[0] && win(lines[0]) > 65 ? 'missed' : 'ok' };
    if (this.goal() === 'best' && clean(m.san) !== clean(this.lesson!.best!)) j = { ...j, kind: j.kind === 'danger' ? 'danger' : 'missed' };
    const slip = j.kind === 'danger' || j.kind === 'missed';
    const fs = slip ? facts({ fen: fen0, move: m.lan, before: lines, after, ply: new Chess(fen0).history().length || this.g.history().length - 1 }) : [];

    if (this.tries === 0) {
      // A try from a review counts only for a saved mistake that is due today. Any other is practice and changes
      // nothing, so repeating it cannot earn XP or clear "My mistakes", and a friend game adds nothing.
      const counts = !this.opts.reviewId || due(this.S).some(x => x.fen === this.opts.fen);
      if (counts) countMove(this.S, phase(fen0, this.g.history().length - 1), slip);
      if (counts && this.opts.mode === 'free') countPlayed(this.S);
      if (this.opts.mode === 'fix') {
        if (counts) {
          grade(this.S, this.opts.fen!, !slip);
          if (!slip) { this.fixed++; this.S.xp += XP.fixed; this.advanced = true; }
        }
      }
      else if (slip && lines[0]) {
        const best = lines[0].pv[0]!;
        const x: Moment = { fen: fen0, played: [m.from, m.to], best: [best.slice(0, 2), best.slice(2, 4)] };
        this.slips++; this.moments.push(x);
        if (this.opts.mode === 'free') addSlip(this.S, x);
        if ((this.lad !== undefined || this.first) && j.loss > (this.worst?.loss ?? 0)) {
          const fact = fs.find(f => !FALLBACK.includes(f.id));
          this.worst = { ...x, move: Math.ceil(this.g.history().length / 2), loss: j.loss, ...(fact && { fact }) };
        }
      }
      this.d.save();
      if (this.S.adapt && this.opts.mode === 'free' && this.lad === undefined) {
        const recapture = !!m.captured && !!prevMove?.captured && prevMove.to === m.to;
        const top = fs.find(f => !['threat', 'bestMove', 'worstPiece'].includes(f.id));
        const change = M.onMove(this.manner, { ms: took, slip, recapture, fact: top?.id ?? null, san: m.san, great: j.kind === 'great' }, this.now());
        if (change) await this.adapt(change);
        if (id !== this.run) return;
      }
    }
    if (slip && this.tries < 3 && !this.noHelpGame) return this.mistake(j, m, lines, after, fen0, fs);
    if (this.opts.mode === 'fix') {
      this.busy = true;
      // In a try, say only what is true: a move let through after three slips is not right, and practice moves nothing on.
      await this.line(!this.opts.reviewId ? 'fixed' : slip ? 'try.over' : this.advanced ? 'try.fixed' : 'try.right');
      if (id === this.run) this.nextFix(); return;
    }
    const goal = this.goal();
    if (goal === 'best' || (goal === 'mate' && this.g.isCheckmate()) || (goal === 'queen' && (this.g.isCheckmate() || m.promotion === 'q'))) return this.complete();
    if (over) return this.finish();
    if (j.kind === 'great' && this.lad === undefined && this.S.talk !== 'less' && !this.quiet) void this.line('great', { san: spokenMove(m.san, this.lang) });
    return this.reply(id);
  }

  /** Remove the opponent's turn on boards without kings (basic lessons): the learner moves again. */
  private theirs() {
    const f = this.g.fen().split(' ');
    f[1] = this.side; f[3] = '-';
    this.g = new Chess(f.join(' '), { skipValidation: true }); this.sync();
  }

  private async mistake(j: Judgement, m: Move, lines: Line[], after: Line[] | null, fen0: string, fs: Fact[]) {
    const id = this.run;
    const bestU = lines[0]!.pv[0]!;
    const best = new Chess(fen0).move(uciMove(bestU));
    const encourage = this.manner.lastChange != null && this.levelShift < 0;
    // Decided before an encourage moves `tries` on, so it never hides the first try.
    if (this.tries === 0) this.noteAttempt(m);
    this.tries++;
    this.helped(0.5);
    if (encourage && this.tries === 1) this.tries = 2;
    let threat: Move | null = null;
    if (after?.[0]?.pv[0]) { try { threat = new Chess(this.g.fen()).move(uciMove(after[0].pv[0])); } catch { threat = null; } }
    if (j.kind === 'danger' && threat) this.bad = [threat.to];
    this.lastFacts = fs;
    this.emit();
    const prefer = j.kind === 'danger' ? 'threat' : 'bestMove';
    const e = explain(fs, this.lang, 'ask', prefer);
    const repeat = e.fact && this.explained.has(e.fact.id) && !['threat', 'bestMove'].includes(e.fact.id) && this.S.adapt;
    let talk: Promise<void> | undefined;
    if (this.tries === 1 && repeat) {
      talk = this.line('takeBack').then(() => this.say(pick(this.lang, 'manner.show', undefined, () => this.rnd())));
    } else if (this.tries === 1) {
      if (e.fact) this.explained.add(e.fact.id);
      talk = this.say(`${t(this.lang, 'coach.takeBack')} ${e.text}`);
    } else if (this.tries === 2) talk = this.line('hint', { piece: this.piece(best.piece), from: best.from });
    await this.wait(1500); if (id !== this.run) return;
    this.g.undo(); this.last = []; this.bad = [];
    if (this.tries > 2 || (this.tries === 1 && repeat)) this.arrow = [best.from, best.to];
    this.busy = false; this.moveStart = this.now(); this.sync(); this.emit();
    if (this.tries > 2) {
      await talk;
      if (id !== this.run) return;
      const say = explain(fs, this.lang, 'say', prefer);
      talk = say.fact && say.fact.id !== 'bestMove' ? this.say(say.text) : this.line('show', { piece: this.piece(best.piece), to: best.to });
    }
    return talk;
  }

  /** Keep the first try at this position; called while the move is still on the board. */
  private noteAttempt(m: Move) {
    const ply = this.g.history().length - 1;
    if (this.opts.mode !== 'free' || this.attempts.some(a => a.ply === ply)) return;
    this.attempts.push({ ply, uci: m.lan, san: m.san });
    if (this.S.game) this.S.game.attempts = [...this.attempts]; // saved by helped(), so leaving does not forget it
  }

  private startPart() { return this.startFen ? { start: this.startFen } : {}; }

  /** Add the finished game to the kept games and return its id. */
  private keep(side: Color | null, opp: GameRecord['opp'], winner: Color | null): string {
    const id = newGameId();
    addGame(this.S, { id, date: today(), at: Date.now(), ...this.startPart(), pgn: this.g.pgn(), side, opp, ...(opp === 'ladder' && { ladder: this.lad }), result: winner ?? 'draw', attempts: [...this.attempts] });
    return id;
  }

  private async adapt(m: M.Manner) {
    const S = this.S;
    if (m === 'encourage') {
      this.levelShift = Math.max(this.levelShift - 1, -S.level);
      const good = M.goodMove(this.manner);
      return good ? this.say(pick(this.lang, 'manner.encourage', { san: spokenMove(good, this.lang) }, () => this.rnd()))
        : this.say(pick(this.lang, 'manner.encourageNoMove', undefined, () => this.rnd()));
    }
    if (m === 'stretch') { this.quiet = true; this.levelShift = Math.min(this.levelShift + 1, 3 - S.level); }
    if (m === 'show_differently') return; // handled when the explanation would repeat
    return this.say(pick(this.lang, 'manner.' + m, undefined, () => this.rnd()));
  }

  private strength(): number {
    if (this.lesson?.fen) return 3;
    return Math.max(0, Math.min(3, this.S.level + this.levelShift));
  }

  private noteStrength() {
    this.minLevel = Math.min(this.minLevel, this.S.level);
    this.sittingMin = Math.min(this.sittingMin, this.strength());
  }

  private async reply(id: number): Promise<void> {
    const bk = this.book();
    await this.wait(450); if (id !== this.run) return;
    this.noteStrength();
    let m: Move | null = null;
    if (bk && this.step < bk.length) { m = this.g.move(bk[this.step]!); this.step++; }
    else if (bk && this.opts.mode === 'learn') return this.complete();
    if (!m && !bk && this.opts.mode === 'free' && this.opts.practice && !this.bookOut && this.d.bookReplies && this.g.turn() !== this.side && !this.g.isGameOver()) {
      let rs: Reply[] = [];
      try { rs = await this.d.bookReplies(this.opts.practice.level, this.g.history()); } catch { /* no data: the engine plays */ }
      if (id !== this.run) return;
      // The opening being practised comes first, while the game is still on its line; then real shares.
      const h = this.g.history(), line = this.opts.practice.line ?? [];
      const onLine = h.length < line.length && h.every((x, i) => x === line[i]);
      const r = onLine ? rs.find(x => x.san === line[h.length]) ?? { san: line[h.length]!, games: 0, share: 0 } : drawReply(rs, () => this.rnd());
      if (r) { try { m = this.g.move(r.san); this.bookNote = r.share ? r : null; } catch { m = null; } }
      if (!m) this.bookOut = true;
    }
    if (!m && this.g.turn() !== this.side && !this.g.isGameOver()) {
      this.mood = 'think'; this.emit();
      const c = this.lad === undefined ? undefined : COACHES[this.lad]!;
      const ls = c ? await this.d.engine.analyse(this.g.fen(), { lines: linesFor(c), depth: c.depth, fresh: true }) : await this.analyse(this.g.fen(), this.strength() >= 3 ? 1 : 8, 400);
      if (id !== this.run) return;
      this.mood = 'idle';
      const u = ls.length ? c ? coachMove(ls, c, () => this.rnd()) : pickReply(ls, this.strength(), () => this.rnd()) : this.g.moves({ verbose: true })[0]?.lan;
      if (u) m = this.g.move(uciMove(u));
    }
    if (m) { this.noteMove(m); this.sync(); this.emit(); }
    if (this.g.isGameOver()) return this.finish();
    if (bk && this.step >= bk.length && this.opts.mode === 'learn') return this.complete();
    this.yourTurn();
    return this.teach();
  }

  private async teach(): Promise<void> {
    const bk = this.book();
    if (bk && this.step < bk.length) {
      if (this.opts.recall) return this.line(this.step > 1 ? 'yourMove' : 'recall');
      const w = new Chess(this.g.fen()).move(bk[this.step]!);
      this.arrow = [w.from, w.to]; this.emit();
      const i = this.step / 2;
      return this.say(this.lesson!.text[this.lang].steps[Math.floor(i)] ?? '');
    }
    if (this.lesson?.fen || this.S.talk === 'less' || this.opts.mode !== 'free' || this.lad !== undefined) return;
    if (this.bookNote) {
      const r = this.bookNote; this.bookNote = null;
      return this.line('bookShare', { san: spokenMove(r.san, this.lang), share: r.share });
    }
    if (this.bookOut && this.opts.practice && !this.saidBookEnd) { this.saidBookEnd = true; return this.line('bookEnd'); }
    if (!this.named && this.g.history().length <= 20) {
      const name = this.d.openingName?.(this.g.fen());
      if (name) { this.named = true; return this.say(t(this.lang, 'answers.opening', { name: name.split(':')[0]!.trim() })); }
    }
    const p = phase(this.g.fen(), this.g.history().length);
    if (p !== this.seenPhase) { this.seenPhase = p; if (p !== 'opening') return this.line(p); }
  }

  private async complete() {
    this.busy = true; this.arrow = null; this.mood = 'idle'; this.emit();
    const id = this.run, old = this.S.done[this.opts.id!] ?? 0, stars = finishLesson(this.S, this.opts.id!, this.slips);
    tally(this.S).lessonAt[this.opts.id!] = Date.now();
    this.S.xp += XP.star * Math.max(0, stars - old); this.d.save();
    const text = this.lesson!.text[this.lang].win;
    const w = this.say(text);
    await Promise.race([w, this.wait(1400)]); if (id !== this.run) return;
    this.close();
    this.report({ kind: 'lesson', id: this.opts.id!, recall: this.opts.recall, stars, slips: this.slips, text, fen: this.g.fen(), side: this.side, badges: this.badges(), newCard: this.newCard() });
  }

  /** Who gave mate, if the game ended that way. */
  private winner(): Color | null { return this.g.isCheckmate() ? (this.g.turn() === 'w' ? 'b' : 'w') : null; }

  private async finish() {
    this.busy = true; this.arrow = null; this.mood = 'idle'; this.emit();
    const id = this.run;
    const won = this.g.isCheckmate() ? this.g.turn() !== this.side : null;
    let rating: RatingChange | undefined, gameId: string | undefined, ladder: LadderResult | undefined;
    if (this.trial) {
      this.ended = true;
      recordTrial(this.S, this.lad!, this.side, won, this.g.history().length); this.d.save();
    } else if (this.opts.mode === 'free') {
      // Counted at once: leaving before the result screen must not lose a result, and take-back must not replay it.
      this.ended = true;
      if (this.lad === undefined) finishGame(this.S); else countGame(this.S);
      tally(this.S).coachGames++;
      this.S.xp += XP.game + (won ? XP.win : 0);
      this.noteStrength();
      if (this.rated) {
        // Wins and draws: against the weakest strength used, eases included. A loss: against the weakest level the child
        // chose, so a coach that eased itself never makes a loss cost more (spec: no rating that punishes children).
        const k = won === false ? this.minLevel : Math.min(this.minLevel, this.sittingMin);
        rating = rateGame(this.S.rating, COACH_RATING[k]!, won === null ? 0.5 : won ? 1 : 0, this.noHelpGame ? 0 : this.helps, today());
        if (won) this.S.wins[k]!++;
      }
      gameId = this.keep(this.side, this.lad === undefined ? this.minLevel : 'ladder', this.winner());
      if (this.lad !== undefined) ladder = recordLadder(this.S, this.lad, won, this.worst);
      this.d.save();
    }
    if (won !== null && this.lad !== undefined) void this.line(won ? 'ladder.win' : 'ladder.lose', { name: this.coachName(this.lad) });
    else void this.line(won === null ? (this.g.isStalemate() ? 'stalemate' : 'draw') : won ? 'youWin' : 'iWin');
    await this.wait(1800); if (id !== this.run) return;
    this.close();
    this.report({ kind: 'game', id: this.opts.id, won, slips: this.moments, fen: this.g.fen(), side: this.side, ...(this.opts.trial ? { trial: true } : { rating, badges: this.badges(), gameId }), ...(ladder && { ladder }), ...(this.first && this.worst && { worst: this.worst }) });
  }

  private nextFix() {
    const { reviewId } = this.opts;
    const n = reviewId ? undefined : due(this.S)[0];
    this.fixN++;
    if (n && !(this.opts.max && this.fixN >= this.opts.max)) { void this.begin({ mode: 'fix', fen: n.fen, more: true, cls: this.opts.cls, max: this.opts.max }); return; }
    // Back in a review there is no result screen to show a badge, so it waits for the next one.
    this.close(); this.report({ kind: 'fix', fixed: this.fixed, ...(reviewId ? { reviewId } : { badges: this.badges() }) });
  }

  // ---------- friend games: two people, one phone, no engine ----------
  private async friendMove() {
    this.side = this.g.turn() as Color;
    if (this.g.isGameOver()) return this.friendDone();
    this.yourTurn();
    if (this.g.inCheck()) return this.line('check');
  }

  private async friendDone() {
    this.busy = true; this.emit();
    const id = this.run;
    const winner = this.winner();
    // Kept at once, like a coach game; so it is over, and a take-back cannot replay it into a second record.
    this.ended = true;
    const gameId = this.keep(null, 'friend', winner);
    this.d.save();
    void (winner ? this.line('friendWin', { side: t(this.lang, 'coach.' + (winner === 'w' ? 'white' : 'black')) })
      : this.line(this.g.isStalemate() ? 'stalemate' : 'friendDraw'));
    await this.wait(1800); if (id !== this.run) return;
    this.close();
    this.report({ kind: 'friend', winner, fen: this.g.fen(), gameId, flip: this.opts.flip });
  }

  // ---------- puzzles ----------
  private async puzzleMove(m: Move, fen0: string, id: number) {
    const p = this.opts.puzzle!, want = p.moves[this.pz.step]!;
    const right = m.lan === want || this.g.isCheckmate();
    if (!right) {
      this.pz.wrong++; this.pz.failed = true;
      await this.wait(500); if (id !== this.run) return;
      this.g.undo(); this.last = []; this.sync();
      if (this.pz.wrong >= 2) {
        const w = new Chess(fen0).move(uciMove(want));
        this.arrow = [w.from, w.to]; this.busy = false; this.emit();
        return this.line('pzShow', { move: spokenMove(w.san, this.lang) });
      }
      this.busy = false; this.emit();
      return this.line('pzWrong');
    }
    this.pz.step++;
    if (this.pz.step >= p.moves.length || this.g.isCheckmate()) return this.puzzleDone(!this.pz.failed);
    void this.line('pzRight');
    await this.wait(500); if (id !== this.run) return;
    const r = this.g.move(uciMove(p.moves[this.pz.step]!));
    this.pz.step++; this.noteMove(r); this.sync();
    this.yourTurn();
  }

  private async puzzleDone(solved: boolean) {
    this.busy = true; this.arrow = null; this.emit();
    const id = this.run, p = this.opts.puzzle!, st = this.S.puzzles;
    const expect = 1 / (1 + 10 ** ((p.rating - st.rating) / 400));
    st.rating = Math.max(400, Math.round(st.rating + 32 * ((solved ? 1 : 0) - expect)));
    st.tried++; if (solved) st.solved++;
    st.seen = [...st.seen.filter(x => x !== p.id), p.id].slice(-500);
    countPuzzle(this.S, today(), solved); if (solved) { this.S.xp += XP.puzzle; this.solvedTheme(p.theme); } this.d.save();
    if (solved) void this.line('pzSolved');
    await this.wait(1200); if (id !== this.run) return;
    this.close();
    this.report({ kind: 'puzzle', id: p.id, theme: p.theme, solved, rating: st.rating, fen: this.g.fen(), side: this.side, badges: this.badges() });
  }

  // ---------- class sets and the placement test (spec 2026-12-27) ----------
  /** Set up the next position: the opponent's first move, then the learner's turn. After the last, the result. */
  private async setNext() {
    const st = this.st!, p = st.list[st.i], id = this.run;
    if (!p) return this.setOver();
    this.opts = { ...this.opts, puzzle: p };
    this.pz = { step: 0, wrong: 0, failed: false }; this.arrow = null; this.last = []; this.bad = []; this.tries = 0; this.hints = 0;
    this.g = this.load(p.fen); this.side = this.g.turn() === 'w' ? 'b' : 'w'; this.busy = true; this.sync(); this.emit();
    await this.wait(600); if (id !== this.run) return;
    const m = this.g.move(uciMove(p.moves[0]!));
    this.side = this.g.turn() as Color; this.noteMove(m); this.pz.step = 1; this.sync();
    this.yourTurn();
    if (this.opts.mode === 'test') { this.caption = t(this.lang, 'coach.rushSide', { side: t(this.lang, 'coach.' + (this.side === 'w' ? 'white' : 'black')) }); this.emit(); return; }
    await this.line('pzStart', { side: t(this.lang, 'coach.' + (this.side === 'w' ? 'white' : 'black')) });
  }

  private async setOver() {
    const st = this.st!;
    this.busy = true; this.arrow = null; this.emit();
    this.close();
    if (this.opts.mode === 'test') {
      const x = this.opts.exam;
      return this.report({ kind: 'test', right: st.answers, ...(x && { exam: { ...x, ids: st.list.map(p => p.id) } }) });
    }
    this.report({ kind: 'set', step: this.opts.set!.step, right: st.right, total: st.list.length, badges: this.badges() });
  }

  /** A test: one move per position, right or not, and no teaching. A wrong move in a stage's test is kept to practise. */
  private async testMove(m: Move, fen0: string, id: number) {
    const p = this.opts.puzzle!;
    let ok = m.lan === p.moves[this.pz.step] || this.g.isCheckmate();
    // A position from a lesson can have other moves as good as the lesson's: those are right too.
    if (!ok && p.theme === 'line') {
      this.mood = 'think'; this.emit();
      const lines = await this.analyse(fen0, 3, 500); if (id !== this.run) return;
      const after = this.g.isGameOver() ? null : await this.analyse(this.g.fen(), 1, 450); if (id !== this.run) return;
      this.mood = 'idle';
      const k = judge(lines, m.lan, after).kind;
      ok = !!lines[0] && k !== 'danger' && k !== 'missed';
    }
    if (!ok && this.opts.exam) { const w = uciMove(p.moves[this.pz.step]!); addSlip(this.S, { fen: fen0, played: [m.from, m.to], best: [w.from, w.to] }); this.d.save(); }
    this.testAnswer(ok, id);
  }
  /** "I don't know": the position counts as wrong. */
  skip(): void {
    if (this.opts.mode !== 'test' || this.busy || !this.active) return;
    this.busy = true; this.emit();
    this.testAnswer(false, this.run);
  }
  private async testAnswer(ok: boolean, id: number) {
    const st = this.st!;
    st.answers.push(ok);
    this.busy = true; this.emit();
    await this.line('testNext');
    await this.wait(400); if (id !== this.run) return;
    st.i++;
    return this.setNext();
  }

  private async setMove(m: Move, fen0: string, id: number) {
    const p = this.opts.puzzle!, want = p.moves[this.pz.step]!, ask = this.opts.set!.step === 'ask';
    if (m.lan === want || this.g.isCheckmate()) {
      this.pz.step++;
      if (this.pz.step >= p.moves.length || this.g.isCheckmate()) return this.setSolved(id);
      void this.line('pzRight');
      await this.wait(500); if (id !== this.run) return;
      const r = this.g.move(uciMove(p.moves[this.pz.step]!));
      this.pz.step++; this.noteMove(r); this.sync();
      return this.yourTurn();
    }
    const w = new Chess(fen0).move(uciMove(want));
    // A line position: a sound move off the line is not a mistake, only not this opening's move.
    if (ask && p.theme === 'line') {
      this.mood = 'think'; this.emit();
      const lines = await this.analyse(fen0, 3, 500); if (id !== this.run) return;
      const after = this.g.isGameOver() ? null : await this.analyse(this.g.fen(), 1, 450); if (id !== this.run) return;
      this.mood = 'idle';
      const j = judge(lines, m.lan, after);
      if (j.kind !== 'danger' && j.kind !== 'missed') {
        this.pz.failed = true;
        await this.wait(500); if (id !== this.run) return;
        this.g.undo(); this.last = []; this.busy = false; this.sync(); this.emit();
        return this.line('lineGood', { move: spokenMove(w.san, this.lang) });
      }
      return this.setWrong(m, fen0, w, id, lines, after);
    }
    return this.setWrong(m, fen0, w, id);
  }

  private async setWrong(m: Move, fen0: string, w: Move, id: number, lines?: Line[], after?: Line[] | null) {
    const ask = this.opts.set!.step === 'ask';
    this.pz.wrong++;
    if (!this.pz.failed) addSlip(this.S, { fen: fen0, played: [m.from, m.to], best: [w.from, w.to] });
    this.pz.failed = true; this.d.save();
    if (!ask) {
      await this.wait(500); if (id !== this.run) return;
      this.g.undo(); this.last = []; this.sync();
      if (this.pz.wrong >= 2) { this.arrow = [w.from, w.to]; this.busy = false; this.emit(); return this.line('pzShow', { move: spokenMove(w.san, this.lang) }); }
      this.busy = false; this.emit();
      return this.line('pzWrong');
    }
    // Guided: the computed reason first, then the piece, then the arrow.
    let talk: Promise<void>;
    if (this.pz.wrong === 1) {
      this.mood = 'think'; this.emit();
      const before = lines ?? await this.analyse(fen0, 3, 500); if (id !== this.run) return;
      const aft = after !== undefined ? after : this.g.isGameOver() ? null : await this.analyse(this.g.fen(), 1, 450); if (id !== this.run) return;
      this.mood = 'idle';
      // The move number comes from the position itself: a puzzle from move 20 is not the opening.
      const fs = before.length ? facts({ fen: fen0, move: m.lan, before, after: aft }) : [];
      talk = this.say(`${t(this.lang, 'coach.takeBack')} ${explain(fs, this.lang, 'ask', 'bestMove').text}`);
    } else if (this.pz.wrong === 2) talk = this.line('hint', { piece: this.piece(w.piece), from: w.from });
    else { this.arrow = [w.from, w.to]; talk = this.line('show', { piece: this.piece(w.piece), to: w.to }); }
    await this.wait(1200); if (id !== this.run) return;
    this.g.undo(); this.last = []; this.busy = false; this.sync(); this.emit();
    return talk;
  }

  private async setSolved(id: number) {
    const st = this.st!, p = this.opts.puzzle!, S = this.S.puzzles, practice = this.opts.set!.step === 'practice';
    this.busy = true; this.arrow = null; this.emit();
    if (!this.pz.failed) st.right++;
    if (practice) {
      const expect = 1 / (1 + 10 ** ((p.rating - S.rating) / 400));
      S.rating = Math.max(400, Math.round(S.rating + 32 * ((this.pz.failed ? 0 : 1) - expect)));
      S.tried++; if (!this.pz.failed) S.solved++;
    }
    if (p.theme !== 'line') S.seen = [...S.seen.filter(x => x !== p.id), p.id].slice(-500);
    countPuzzle(this.S, today(), !this.pz.failed); if (!this.pz.failed) { this.S.xp += XP.puzzle; this.solvedTheme(p.theme); }
    this.d.save();
    await this.line(this.pz.failed ? 'pzRight' : 'pzSolved');
    await this.wait(600); if (id !== this.run) return;
    st.i++;
    return this.setNext();
  }

  // ---------- Puzzle Rush ----------
  private timer(f: () => void, ms: number) {
    return (this.d.setTimer ?? ((g, t) => { const h = setTimeout(g, t); return () => clearTimeout(h); }))(f, ms);
  }
  private stopRush() { this.rs?.stopClock(); this.rs = null; }

  private rushBegin(pool: Puzzle[]): Promise<void> {
    // Free capture: one minute, no lives, from the easiest position up.
    const capture = this.mini === 'capture', ms = capture ? CAPTURE.ms : RUSH.ms;
    const start = capture ? Math.min(...pool.map(p => p.rating), 9999) : rushStart(this.S.puzzles.rating);
    const r = this.rs = { start, score: 0, lives: capture ? Infinity : RUSH.lives, ends: this.now() + ms, used: new Set<string>(), stopClock: () => {} };
    r.stopClock = this.timer(() => { if (this.rs === r) void this.rushOver('time'); }, ms);
    void this.line(capture ? 'fun.captureStart' : 'rushStart');
    return this.rushNext(pool);
  }

  /** Set up the next puzzle: the opponent's first move, then the learner's turn. The side is shown, not spoken. */
  private async rushNext(pool = this.opts.pool ?? []) {
    const r = this.rs!, p = pickRush(pool, rushTarget(r.start, r.score), r.used, () => this.rnd());
    if (!p) return this.rushOver('empty');
    r.used.add(p.id);
    this.opts = { ...this.opts, puzzle: p };
    this.pz = { step: 0, wrong: 0, failed: false }; this.arrow = null; this.last = []; this.bad = [];
    this.g = this.load(p.fen); this.side = this.g.turn() === 'w' ? 'b' : 'w'; this.busy = true; this.sync(); this.emit();
    const id = this.run;
    await this.wait(400); if (id !== this.run) return;
    const m = this.g.move(uciMove(p.moves[0]!));
    this.side = this.g.turn() as Color; this.noteMove(m); this.pz.step = 1;
    this.caption = t(this.lang, 'coach.rushSide', { side: t(this.lang, 'coach.' + (this.side === 'w' ? 'white' : 'black')) });
    this.yourTurn();
  }

  /** One puzzle of the run is over: count it for the day, never for the puzzle rating. */
  private rushCount(solved: boolean) {
    if (this.mini === 'capture') { if (solved) this.rs!.score++; return; }
    const p = this.opts.puzzle!, st = this.S.puzzles;
    st.seen = [...st.seen.filter(x => x !== p.id), p.id].slice(-500);
    countPuzzle(this.S, today(), solved);
    if (solved) { this.rs!.score++; this.S.xp += XP.rush; this.solvedTheme(p.theme); }
    this.d.save();
  }

  /** Counted for the coach's homework (spec 2026-12-27 login and coach). */
  private solvedTheme(theme: string) { const th = tally(this.S).theme; th[theme] = (th[theme] ?? 0) + 1; }

  private async rushMove(m: Move, fen0: string, id: number) {
    const p = this.opts.puzzle!, want = p.moves[this.pz.step]!, r = this.rs!;
    const capture = this.mini === 'capture';
    if (m.lan !== want && !this.g.isCheckmate()) {
      r.lives--; this.rushCount(false);
      this.g.undo(); this.last = [];
      const w = new Chess(fen0).move(uciMove(want));
      this.arrow = [w.from, w.to]; this.sync(); this.emit();
      void this.line(capture ? 'fun.captureWrong' : 'rushWrong');
      await this.wait(capture ? 1000 : 1200); if (id !== this.run) return;
      return r.lives > 0 ? this.rushNext() : this.rushOver('lives');
    }
    this.pz.step++;
    // Free capture asks only the first capture.
    if (capture || this.pz.step >= p.moves.length || this.g.isCheckmate()) { this.rushCount(true); return this.rushNext(); }
    await this.wait(300); if (id !== this.run) return;
    const reply = this.g.move(uciMove(p.moves[this.pz.step]!));
    this.pz.step++; this.noteMove(reply); this.sync();
    this.yourTurn();
  }

  private async rushOver(why: 'time' | 'lives' | 'empty') {
    const r = this.rs; if (!r || !this.active) return;
    this.rs = null; r.stopClock();
    this.run++; this.hush(); this.busy = true; this.arrow = null; this.emit();
    if (this.mini === 'capture') {
      const c = recordCapture(this.S, r.score); this.d.save();
      void this.say(t(this.lang, 'coach.fun.captureEnd', { n: r.score }));
      const id = this.run;
      await this.wait(1500); if (id !== this.run) return;
      this.close();
      this.report({ kind: 'mini', game: 'capture', won: true, score: r.score, best: c.best, stars: captureStars(r.score), xp: c.xp, party: c.party, newCard: this.newCard(), badges: this.badges() });
      return;
    }
    const id = this.run, rec = endRush(this.S, r.score);
    this.d.save();
    const badges = this.badges();
    void this.say(t(this.lang, 'coach.' + (why === 'lives' ? 'rushLives' : 'rushTime'), { n: r.score }) + ' ' +
      (rec.newBest ? t(this.lang, 'coach.rushBest') : t(this.lang, 'coach.rushRecord', { best: rec.best })));
    await this.wait(1500); if (id !== this.run) return;
    this.close();
    this.report({ kind: 'rush', score: r.score, best: rec.best, prev: rec.prev, newBest: rec.newBest, why, badges });
  }

  // ---------- fun games (spec 2026-12-27 fun games) ----------
  /** What the game bar shows; null outside खेल का मैदान. */
  get gameBar(): GameBar | null {
    const o = this.opts.mini;
    if (this.opts.mode !== 'mini' || !o) return null;
    if (o.game === 'stars' && this.fn.stars) {
      const st = this.fn.stars;
      return { game: 'stars', piece: o.piece, n: o.n, moves: st.moves, par: st.level.par, got: st.level.stars.length - st.left.length, total: st.level.stars.length };
    }
    if (o.game === 'pawns') {
      const b = this.g.fen().split(' ')[0]!;
      return { game: 'pawns', level: o.level, mine: (b.match(/P/g) || []).length, theirs: (b.match(/p/g) || []).length };
    }
    if (o.game === 'king' && this.fn.king) {
      const k = this.fn.king;
      return { game: 'king', i: Math.min(k.i + 1, k.tasks.length), total: k.tasks.length, way: k.tasks[Math.min(k.i, k.tasks.length - 1)]!.way };
    }
    if (o.game === 'capture') return this.rs ? { game: 'capture', score: this.rs.score, ends: this.rs.ends } : null;
    if (o.game === 'boss' && this.fn.boss) {
      const b = this.fn.boss;
      return b.limit == null ? { game: 'boss', stage: b.stage, left: null, i: Math.min(b.i + 1, b.list.length), total: b.list.length }
        : { game: 'boss', stage: b.stage, left: b.limit - b.used };
    }
    return null;
  }

  /** A star or a rock drawn on a square in star hunt; they are not pieces. */
  mark(sq: string): 'star' | 'rock' | null {
    const st = this.fn.stars;
    if (!st) return null;
    return st.left.includes(sq) ? 'star' : st.level.rocks.includes(sq) ? 'rock' : null;
  }

  /** The first card earned since this session began, if any. */
  private newCard(): string | undefined {
    return cardsOf(this.S).find(c => !this.cards0.includes(c));
  }

  private miniTurn() { this.busy = false; this.tries = 0; this.hints = 0; this.moveStart = this.now(); this.sync(); this.emit(); }

  private miniBegin(o: Options): Promise<void> {
    const m = o.mini!;
    this.side = 'w';
    if (m.game === 'stars') {
      const level = starLevel(m.piece, m.n);
      this.fn.stars = { level, at: level.from, left: [...level.stars], moves: 0, hist: [] };
      this.starBoard();
      this.miniTurn();
      return this.line('fun.starStart', { piece: this.piece(m.piece) });
    }
    if (m.game === 'pawns') {
      this.g = this.load(o.fen ?? pawnStart(m.level));
      this.miniTurn();
      return this.line('fun.pawnStart');
    }
    if (m.game === 'king') {
      this.fn.king = { tasks: kingRound(m.seed), i: 0, mistakes: 0, right: 0 };
      this.g = this.load(this.fn.king.tasks[0]!.fen);
      this.miniTurn();
      return this.kingAsk('fun.kingStart');
    }
    if (m.game === 'capture') return this.rushBegin(o.pool ?? []);
    return this.bossBegin(m.stage, o);
  }

  /** The board holds only the star-hunt piece; stars and rocks are marks. */
  private starBoard() {
    const st = this.fn.stars!, f = 'abcdefgh'.indexOf(st.at[0]!), r = Number(st.at[1]);
    const rows = Array.from({ length: 8 }, (_, i) => (8 - i === r ? (f ? String(f) : '') + st.level.piece.toUpperCase() + (7 - f ? String(7 - f) : '') : '8'));
    this.g = this.load(rows.join('/') + ' w - - 0 1');
    this.sync();
  }

  private async starMove(from: string, to: string) {
    const st = this.fn.stars!;
    if (!this.legalTargets(from).some(x => x.to === to)) return;
    this.busy = true; this.hush(); this.arrow = null; this.caption = '';
    const star = st.left.includes(to);
    st.hist.push({ from, to, star }); st.moves++; st.at = to;
    if (star) st.left = st.left.filter(x => x !== to);
    this.starBoard();
    this.last = [from, to];
    this.sound = { n: this.sound.n + 1, kind: star ? 'capture' : 'move' };
    if (st.left.length) { this.miniTurn(); return; }
    const o = this.opts.mini as Extract<Mini, { game: 'stars' }>, stars = starScore(st.moves, st.level.par);
    const r = recordStars(this.S, o.piece, o.n, stars); this.d.save();
    return this.miniEnd(t(this.lang, 'coach.fun.starDone', { n: st.moves }),
      { kind: 'mini', game: 'stars', piece: o.piece, level: o.n, won: true, stars, moves: st.moves, par: st.level.par, xp: r.xp, party: r.party });
  }

  private starBack() {
    const st = this.fn.stars!, h = st.hist.pop();
    if (!h) return;
    this.hush();
    st.at = h.from; st.moves--;
    if (h.star) st.left.push(h.to);
    this.starBoard(); this.last = []; this.arrow = null;
    this.miniTurn();
  }

  private async pawnMove(m: Move, id: number) {
    const o = this.opts.mini as Extract<Mini, { game: 'pawns' }>;
    if (await this.pawnOver(o.level)) return;
    await this.wait(450); if (id !== this.run) return;
    const L = PAWN_LEVELS[o.level - 1]!;
    this.mood = 'think'; this.emit();
    const u = pawnReply(this.g.fen(), L.depth, L.spread, () => this.rnd());
    this.mood = 'idle';
    const r = this.g.move(uciMove(u));
    this.noteMove(r); this.sync(); this.emit();
    if (await this.pawnOver(o.level)) return;
    this.miniTurn();
    void m;
  }

  /** The race is over: record it and report. */
  private async pawnOver(level: 1 | 2 | 3): Promise<boolean> {
    const e = pawnEnd(this.g.fen());
    if (!e) return false;
    const won = e.winner === this.side, r = recordPawns(this.S, level, won); this.d.save();
    await this.miniEnd(t(this.lang, `coach.fun.${won ? 'pawnWin' : 'pawnLose'}.${e.how}`),
      { kind: 'mini', game: 'pawns', level, won, stars: fun(this.S).pawns, xp: r.xp, party: r.party });
    return true;
  }

  private kingAsk(key: string) {
    const k = this.fn.king!;
    return this.line(key, { way: t(this.lang, 'coach.fun.ways.' + k.tasks[k.i]!.way) });
  }

  private async kingMove(m: Move, fen0: string, id: number) {
    const k = this.fn.king!, task = k.tasks[k.i]!;
    if (!wayOf(fen0, m.lan).includes(task.way)) {
      k.mistakes++;
      this.g = this.load(task.fen); this.last = []; this.sync();
      this.miniTurn();
      return this.kingAsk('fun.kingOther');
    }
    k.right++; k.i++;
    void this.line('fun.kingRight');
    await this.wait(700); if (id !== this.run) return;
    if (k.i < k.tasks.length) {
      this.g = this.load(k.tasks[k.i]!.fen); this.last = [];
      this.miniTurn();
      return this.kingAsk('fun.kingAsk');
    }
    const stars = kingStars(k.mistakes), r = recordKing(this.S, stars, k.right); this.d.save();
    return this.miniEnd(t(this.lang, 'coach.fun.kingDone'), { kind: 'mini', game: 'king', won: true, stars, xp: r.xp, party: r.party });
  }

  // ---------- bosses ----------
  private static readonly BOSS_FEN: Partial<Record<Stage, string>> = { basics: '8/8/4k3/8/8/2K5/8/3Q4 w - - 0 1', endgame: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1' };
  private static readonly BOSS_LIMIT: Record<Stage, number | null> = { basics: 15, opening: 10, middlegame: null, endgame: 25 };

  private async bossBegin(stage: Stage, o: Options) {
    this.fn.boss = { stage, limit: Session.BOSS_LIMIT[stage], used: 0, list: o.pool ?? [], i: 0 };
    void this.line('fun.bossStart.' + stage);
    if (stage === 'middlegame') return this.bossPuzzle();
    this.g = o.fen ? this.load(o.fen) : stage === 'opening' ? new Chess() : this.load(Session.BOSS_FEN[stage]!);
    this.miniTurn(); this.prep();
  }

  /** The next of the three puzzles: the opponent's first move, then the learner's turn. */
  private async bossPuzzle() {
    const b = this.fn.boss!, p = b.list[b.i];
    if (!p) return this.bossEnd(true);
    this.opts = { ...this.opts, puzzle: p };
    this.pz = { step: 0, wrong: 0, failed: false }; this.arrow = null; this.last = [];
    this.g = this.load(p.fen); this.busy = true; this.sync(); this.emit();
    const id = this.run;
    await this.wait(400); if (id !== this.run) return;
    const m = this.g.move(uciMove(p.moves[0]!));
    this.side = this.g.turn() as Color; this.noteMove(m); this.pz.step = 1;
    this.miniTurn();
  }

  private async bossMove(m: Move, id: number) {
    const b = this.fn.boss!;
    if (b.stage === 'middlegame') {
      const p = this.opts.puzzle!;
      if (m.lan !== p.moves[this.pz.step] && !this.g.isCheckmate()) return this.bossEnd(false, 'wrong');
      this.pz.step++;
      if (this.pz.step >= p.moves.length || this.g.isCheckmate()) { b.i++; void this.line('fun.kingRight'); return this.bossPuzzle(); }
      await this.wait(300); if (id !== this.run) return;
      this.noteMove(this.g.move(uciMove(p.moves[this.pz.step]!))); this.pz.step++; this.sync();
      return this.miniTurn();
    }
    b.used++;
    if (this.g.isCheckmate()) return this.bossEnd(true);
    // A repeated position is no draw in a mating boss: the move limit ends a shuffle.
    if (this.g.isStalemate()) return this.bossEnd(false, 'stalemate');
    if (b.stage === 'opening' && this.g.isGameOver()) return this.bossEnd(false, 'over');
    if (b.stage !== 'opening' && b.used >= b.limit!) return this.bossEnd(false, 'moves');
    // The coach answers: the best move in the mating bosses, coach level 1 in the opening boss.
    await this.wait(450); if (id !== this.run) return;
    this.mood = 'think'; this.emit();
    const ls = await this.analyse(this.g.fen(), b.stage === 'opening' ? 8 : 1, 400);
    if (id !== this.run) return;
    this.mood = 'idle';
    const u = ls.length ? (b.stage === 'opening' ? pickReply(ls, 0, () => this.rnd()) : ls[0]!.pv[0]!) : this.g.moves({ verbose: true })[0]?.lan;
    if (u) { this.noteMove(this.g.move(uciMove(u))); this.sync(); this.emit(); }
    const board = this.g.fen().split(' ')[0]!;
    if (b.stage !== 'opening' && !/[QR]/.test(board)) return this.bossEnd(false, 'piece');
    if (this.g.isCheckmate() || (b.stage === 'opening' && this.g.isGameOver())) return this.bossEnd(false, 'over');
    if (b.stage === 'opening' && b.used >= 10) {
      const why = this.openingFault();
      return why ? this.bossEnd(false, why) : this.bossEnd(true);
    }
    this.miniTurn(); this.prep();
  }

  /** The first test the opening boss fails after move 10, in order: development, castling, material; null when all pass. */
  private openingFault(): 'develop' | 'castle' | 'material' | null {
    const at = (sq: string, type: string) => { const p = this.g.get(sq as never); return p?.color === 'w' && p.type === type; };
    if (at('b1', 'n') || at('g1', 'n') || at('c1', 'b') || at('f1', 'b')) return 'develop';
    if (!this.g.history({ verbose: true }).some(m => m.color === 'w' && (m.flags.includes('k') || m.flags.includes('q')))) return 'castle';
    const VAL: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }, sum = { w: 0, b: 0 };
    for (const row of this.g.board()) for (const p of row) if (p) sum[p.color] += VAL[p.type]!;
    return sum.w < sum.b ? 'material' : null;
  }

  private bossEnd(won: boolean, why?: string) {
    const b = this.fn.boss!, r = recordBoss(this.S, b.stage, won); this.d.save();
    return this.miniEnd(t(this.lang, won ? 'coach.fun.bossWin' : 'coach.fun.bossLose.' + why),
      { kind: 'mini', game: 'boss', stage: b.stage, won, stars: won ? 3 : 0, xp: r.xp, party: r.party, why });
  }

  private async miniHint() {
    const id = this.run;
    let u: string | null = null;
    if (this.fn.stars) {
      const st = this.fn.stars, to = starNext(st.level.piece, st.at, st.left, st.level.rocks);
      if (!to) return;
      if (++this.hints < 2) return this.line('fun.starHint', { sq: to });
      u = st.at + to;
    } else if (this.fn.king) {
      const task = this.fn.king.tasks[this.fn.king.i]!;
      u = this.g.moves({ verbose: true }).find(m => wayOf(task.fen, m.lan).includes(task.way))?.lan ?? null;
    } else if (this.mini === 'pawns') {
      u = pawnReply(this.g.fen(), 3, 0, () => this.rnd());
    }
    if (!u || id !== this.run) return;
    const from = u.slice(0, 2), to = u.slice(2, 4);
    this.arrow = [from, to]; this.emit();
    return this.line('show', { piece: this.piece(this.g.get(from as never)?.type ?? 'p'), to });
  }

  /** A game from खेल का मैदान is over: say the words, then report with any new card and badges. */
  private async miniEnd(words: string, r: Extract<Outcome, { kind: 'mini' }>) {
    // Over from here: take back must not undo a recorded result (it could be won again for more XP).
    this.ended = true; this.busy = true; this.arrow = null; this.emit();
    const id = this.run;
    const w = this.say(words);
    await Promise.race([w, this.wait(1400)]); if (id !== this.run) return;
    this.close();
    this.report({ ...r, newCard: this.newCard(), badges: this.badges() });
  }

  // ---------- tools ----------
  async hint(): Promise<void> {
    if (this.busy || !this.active) return;
    if (!this.canHint) return this.line('helpOff');
    if (this.goal() === 'collect') return this.say(this.lesson!.text[this.lang].steps[0]!);
    if (this.mini && this.mini !== 'boss') return this.miniHint();
    const id = this.run, bk = this.book();
    let u: string | undefined;
    if (this.opts.mode === 'puzzle' || this.opts.mode === 'set' || this.fn.boss?.stage === 'middlegame') u = this.opts.puzzle!.moves[this.pz.step];
    else if (bk && this.step < bk.length) u = new Chess(this.g.fen()).move(bk[this.step]!).lan;
    else u = (await (this.pre ?? this.analyse(this.g.fen(), 1, 500)))[0]?.pv[0];
    if (id !== this.run || !u) return;
    const from = u.slice(0, 2), to = u.slice(2, 4), piece = this.piece(this.g.get(from as never)?.type ?? 'p');
    if (this.opts.mode === 'puzzle' || this.opts.mode === 'set') this.pz.failed = true;
    this.helped(1);
    if (++this.hints < 2) return this.line('hint', { piece, from });
    this.arrow = [from, to]; this.emit();
    return this.line('show', { piece, to });
  }

  takeBack(): void {
    if (!this.active || this.ended || this.rush) return;
    if (this.opts.mode === 'mini' && !this.canUndo) return;
    if (this.fn.stars) return this.starBack();
    if (this.noHelpGame) { void this.line('helpOff'); return; }
    // Nothing of the child's to take back in a coach game: a restart here would forget the first tries and change the coach's opening.
    if (this.nothingToUndo) return;
    if (this.goal() === 'collect' || this.opts.mode === 'puzzle' || !this.g.history().length) { void this.begin(this.opts); return; }
    this.run++; this.hush(); this.d.engine.stop();
    this.g.undo();
    if (this.friend) this.side = this.g.turn() as Color; // one move back; it is that player's turn again
    else {
      if (this.g.turn() !== this.side && this.g.history().length) this.g.undo();
      if (this.g.turn() !== this.side) { void this.begin(this.opts); return; }
    }
    // Tries made after this point belong to a line that is gone.
    this.attempts = this.attempts.filter(x => x.ply <= this.g.history().length);
    if (this.book()) this.step = Math.min(this.step, this.g.history().length);
    this.last = []; this.arrow = null; this.bad = [];
    this.helped(1);
    this.yourTurn();
  }

  /** Stop the current session: speech, searches and timers (PRD 13 trap 3). */
  close() { this.active = false; this.run++; this.cancelIdle(); this.stopRush(); this.d.engine.stop(); }
  stop() { if (this.active) { this.hush(); this.close(); } }

  // ---------- spoken doubts (PRD 8.4) ----------
  async hear(text: string): Promise<void> {
    if (!this.active) return;
    // Only the coach's own words go under the board (PRD 6.3); the bubble waits for the answer.
    this.caption = ''; this.emit();
    const lessonIds = Object.keys(LESSONS);
    // Star hunt and pawn race have no kings: chess.js and Stockfish cannot read those boards, so no moves are read and the engine is not asked.
    const kingless = this.mini === 'stars' || this.mini === 'pawns';
    const it: Intent = readIntent(text, this.busy || kingless ? undefined : this.g.fen(), lessonIds);
    const L = this.lang, S = this.S;
    if (kingless && ['why', 'plan', 'whatIf', 'threat', 'better'].includes(it.kind)) return this.line('fun.noEngine');
    const asksHelp = ['why', 'plan', 'whatIf', 'threat', 'better'].includes(it.kind) || (it.kind === 'cmd' && (it.cmd === 'hint' || (it.cmd === 'back' && !this.friend)));
    if ((this.noHelpGame || this.friend) && asksHelp) return this.line('helpOff');
    switch (it.kind) {
      case 'distress': {
        const msg = t(L, 'answers.distress');
        this.stop(); await this.say(msg);
        // Not tagged with a class step: after this message the screen offers no "next step", only the way home.
        this.d.done({ kind: 'safety', text: msg }); return;
      }
      case 'ease': if (this.lad !== undefined) return this.line('ladder.fixed'); M.words(this.manner); this.levelShift = Math.max(this.levelShift - 1, -S.level); return this.say(t(L, 'answers.ease'));
      case 'lang': S.lang = it.lang; this.d.save(); this.emit(); return this.line('lang');
      case 'lesson': return this.begin({ mode: 'learn', id: it.id });
      case 'stage': {
        const ids = lessonsIn(it.stage);
        const id = ids.find(k => !S.done[k] && k !== this.opts.id) ?? ids.find(k => k !== this.opts.id) ?? ids[0]!;
        return this.begin({ mode: 'learn', id });
      }
      case 'cmd':
        switch (it.cmd) {
          case 'free': return this.begin({ mode: 'free' });
          case 'home': this.stop(); this.d.leave(); return;
          case 'back': {
            // Say "taken back" only when there was something to take back.
            const undone = this.canUndo && !this.ended;
            this.takeBack(); return this.friend || !undone ? undefined : this.line('back');
          }
          case 'hint': return this.hint();
          case 'repeat': return this.say(this.lastSaid);
          case 'easier': case 'harder':
            if (this.mini === 'boss') return this.line('fun.bossFixed');
            if (this.lad !== undefined) return this.line('ladder.fixed');
            S.level = Math.max(0, Math.min(3, S.level + (it.cmd === 'harder' ? 1 : -1))); this.d.save(); return this.line(it.cmd);
        }
        return;
      case 'human': return this.say(t(L, 'answers.humanNo'));
      case 'why':
        return this.say(this.lastFacts ? explain(this.lastFacts, L, 'say', 'threat').text : t(L, 'answers.noSlip'));
      case 'plan': {
        if (this.book()) return this.say(t(L, 'plan.lesson'));
        const p = phase(this.g.fen(), this.g.history().length);
        const worst = worstPiece(this.g.fen(), this.side);
        const q = worst ? factText({ id: 'worstPiece', priority: 5, vars: { piece: worst.piece, sq: worst.sq } }, L, 'ask') : t(L, 'plan.question');
        return this.say(`${t(L, 'plan.' + p)} ${q}`);
      }
      case 'whatIf': return this.whatIf(it.move);
      case 'threat': return this.threat();
      case 'better': {
        if (this.busy) return this.say(t(L, 'answers.notYourTurn'));
        const ls = await (this.pre ?? this.analyse(this.g.fen(), 1, 400));
        return this.say(t(L, 'standing.' + standing(ls[0])));
      }
      case 'define': return this.say(raw<{ def: string }>(L, 'glossary.' + it.term)?.def ?? t(L, 'answers.termUnknown'));
      case 'opening': {
        const name = this.d.openingName?.(this.g.fen());
        return this.say(name ? t(L, 'answers.opening', { name }) : t(L, 'answers.openingUnknown'));
      }
      case 'play': {
        if (this.busy) return this.say(t(L, 'answers.notYourTurn'));
        const mv = new Chess(this.g.fen()).move(it.move);
        return this.play(mv.from, mv.to, mv.promotion ?? 'q');
      }
      case 'offTopic': return this.line('offTopic');
      default: return this.line(this.noHelpGame || this.friend ? 'helpNoHelp' : 'help');
    }
  }

  private async whatIf(san: string | null) {
    const L = this.lang;
    if (this.busy) return this.say(t(L, 'answers.notYourTurn'));
    if (!san) return this.say(t(L, 'answers.whatIfNoMove'));
    const id = this.run, fen0 = this.g.fen();
    this.mood = 'think'; this.emit();
    const before = await (this.pre ?? this.analyse(fen0, 3, 500));
    const g = new Chess(fen0), m = g.move(san);
    const after = before[0]?.pv[0] === m.lan || g.isGameOver() ? null : await this.analyse(g.fen(), 1, 500);
    if (id !== this.run) return;
    this.mood = 'idle';
    const j = judge(before, m.lan, after), move = spokenMove(m.san, L);
    if (before[0]?.pv[0] === m.lan) return this.say(t(L, 'answers.whatIfBest', { move }));
    if (j.kind === 'ok' || j.kind === 'great') return this.say(t(L, 'answers.whatIfGood', { move }));
    const fs = facts({ fen: fen0, move: m.lan, before, after });
    const e = explain(fs, L, 'say', 'threat');
    if (e.fact && e.fact.id !== 'bestMove') return this.say(e.text);
    const reply = after?.[0]?.pv[0] ? new Chess(g.fen()).move(uciMove(after[0].pv[0])) : null;
    return this.say(reply ? t(L, 'answers.whatIfBad', { move, reply: spokenMove(reply.san, L) }) : e.text);
  }

  /** What does the opponent threaten? Let the opponent move twice (a "null move") and compare. */
  private async threat() {
    const L = this.lang;
    if (this.busy) return this.say(t(L, 'answers.notYourTurn'));
    if (this.g.inCheck()) return this.say(raw<{ def: string }>(L, 'glossary.check').def);
    const id = this.run, fen = this.g.fen();
    const now = await (this.pre ?? this.analyse(fen, 1, 400));
    const nullFen = flip(fen).fen();
    const ls = await this.analyse(nullFen, 1, 500);
    if (id !== this.run) return;
    const top = ls[0], cur = now[0];
    if (!top || !cur) return this.say(t(L, 'answers.threatNone'));
    const gain = win(top) - (100 - win(cur));
    if (gain < 12) return this.say(t(L, 'answers.threatNone'));
    const m = new Chess(nullFen).move(uciMove(top.pv[0]!));
    this.bad = [m.to]; this.emit();
    return this.say(t(L, 'answers.threatIs', { move: spokenMove(m.san, L) }));
  }
}
