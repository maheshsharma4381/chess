// The only way the app talks to a chess engine (PRD 4 "Engine rule", PRD 7). Swap the engine by swapping this implementation.
import type { Line } from '../core/types.ts';

export interface AnalyseOptions {
  lines: number; ms?: number; depth?: number;
  /** Forget earlier searches first: a coach that looks one move ahead must not profit from the deep search made for the learner. */
  fresh?: boolean;
}
export interface Engine {
  analyse(fen: string, o: AnalyseOptions): Promise<Line[]>;
  /** Cancel the running search and drop queued ones (they resolve with []). */
  stop(): void;
}

export interface UciPort {
  post(cmd: string): void;
  listen(cb: (line: string) => void): void;
  /** Start a fresh engine process after a crash or a hang. */
  restart?(): void;
}

/** A search that runs this much longer than asked is treated as a crashed engine (PRD 13 trap 3). */
export const WATCHDOG_MS = 8000;

const INFO = /multipv (\d+) .*?score (cp|mate) (-?\d+)(.*?) pv (.+)$/;

/** Parse one UCI "info" line into [index, Line], or null. Bound scores are skipped. */
export function parseInfo(l: string): [number, Line] | null {
  if (!l.startsWith('info') || / (lower|upper)bound/.test(l)) return null;
  const m = l.match(INFO);
  if (!m) return null;
  const line: Line = { pv: m[5]!.trim().split(/\s+/) };
  if (m[2] === 'cp') line.cp = Number(m[3]); else line.mate = Number(m[3]);
  return [Number(m[1]) - 1, line];
}

/** A UCI engine behind the Engine interface: one search at a time, in order. */
export function uciEngine(port: UciPort): Engine {
  let chain: Promise<unknown> = Promise.resolve();
  let current: { out: Line[]; done: (l: Line[]) => void } | null = null;
  let gen = 0;
  port.listen(l => {
    if (!current) return;
    const p = parseInfo(l);
    if (p) current.out[p[0]] = p[1];
    else if (l.startsWith('bestmove')) { const c = current; current = null; c.done(c.out.filter(Boolean)); }
  });
  port.post('uci');
  return {
    analyse(fen, o) {
      const my = gen;
      const job = () => new Promise<Line[]>(done => {
        if (my !== gen) return done([]);
        const timer = setTimeout(() => {
          if (current?.done !== finish) return;
          current = null; port.restart?.(); finish([]);
        }, (o.depth ? 30_000 : (o.ms ?? 400)) + WATCHDOG_MS);
        function finish(l: Line[]) { clearTimeout(timer); done(l); }
        current = { out: [], done: finish };
        if (o.fresh) port.post('setoption name Clear Hash');
        port.post('setoption name MultiPV value ' + Math.max(1, o.lines));
        port.post('position fen ' + fen);
        port.post(o.depth ? 'go depth ' + o.depth : 'go movetime ' + (o.ms ?? 400));
      });
      const p = chain.then(job, job);
      chain = p;
      return p;
    },
    stop() { gen++; if (current) port.post('stop'); }
  };
}
