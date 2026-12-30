// Plays coach strengths against each other and places them on one scale (spec 2026-12-30 coach ladder).
// The scale is only relative: which human rating it matches is found by people with known ratings playing the coaches.
//   node scripts/measure-coaches.ts <seconds> <engines> name:depth:stray ...     (list them weakest first)
// `old:<level>` is today's coach level 0 to 3, `sf:<elo>` the engine's own rated setting.
import { Chess } from 'chess.js';
import { fork, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { parseInfo } from '../src/engine/engine.ts';
import { pickReply, uciMove } from '../src/core/judge.ts';
import { coachMove, linesFor } from '../src/core/ladder.ts';
import type { Line } from '../src/core/types.ts';

const [secs = '60', engines = '4', ...specs] = process.argv.slice(2);
interface Player { name: string; lines: number; go: string; elo?: number; pick(l: Line[], best: string): string }
const players: Player[] = specs.map(s => {
  const [name, a, b] = s.split(':');
  if (name === 'old') return { name: s, lines: a === '3' ? 1 : 8, go: 'depth 10', pick: l => pickReply(l, Number(a)) };
  if (name === 'sf') return { name: s, lines: 1, go: 'depth 8', elo: Number(a), pick: (_, best) => best };
  const st = { depth: Number(a), stray: Number(b) };
  return { name: s, lines: linesFor(st), go: 'depth ' + a, pick: l => coachMove(l, st) };
});

function start() {
  const p = spawn(process.execPath, [createRequire(import.meta.url).resolve('stockfish/bin/stockfish-19-lite-single.js')], { stdio: ['pipe', 'pipe', 'ignore'] });
  let buf = '', on: (l: string) => void = () => {};
  p.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { on(buf.slice(0, i).trim()); buf = buf.slice(i + 1); } });
  p.stdin.write('uci\n');
  return {
    move: (fen: string, x: Player) => new Promise<string>(ok => {
      const out: Line[] = [];
      on = l => {
        const i = parseInfo(l);
        if (i) out[i[0]] = i[1]; else if (l.startsWith('bestmove')) ok(x.pick(out.filter(Boolean), l.split(' ')[1]!));
      };
      p.stdin.write(`setoption name Clear Hash\nsetoption name UCI_LimitStrength value ${!!x.elo}\n${x.elo ? `setoption name UCI_Elo value ${x.elo}\n` : ''}setoption name MultiPV value ${x.lines}\nposition fen ${fen}\ngo ${x.go}\n`);
    }),
    quit: () => p.kill()
  };
}

/** White's score. Four random plies first, so that no two games are the same. */
async function game(e: ReturnType<typeof start>, w: Player, b: Player): Promise<number> {
  const g = new Chess();
  for (let i = 0; i < 4; i++) { const m = g.moves(); g.move(m[Math.floor(Math.random() * m.length)]!); }
  // Asking chess.js whether the game is over is the slow part: the engine says when no move is left, a draw is looked for every fourth ply.
  for (let ply = 4; ply < 240; ply++) {
    if (ply % 4 === 0 && g.isDraw()) return 0.5;
    if (!g.moves().length) break;
    g.move(uciMove(await e.move(g.fen(), g.turn() === 'w' ? w : b)));
  }
  return g.isCheckmate() ? (g.turn() === 'b' ? 1 : 0) : 0.5;
}

const n = players.length, won = players.map(() => Array<number>(n).fill(0)), met = players.map(() => Array<number>(n).fill(0));
// Neighbours, and the ones after them: far apart, one side wins every game and nothing is learnt.
const pairs = players.flatMap((_, i) => [1, 2].filter(k => i + k < n).map(k => [i, i + k] as const));
const end = Date.now() + Number(secs) * 1000;

// Each engine has a process of its own: chess.js costs more time than the engine, so in one process they would all wait for it.
if (process.send) {
  const e = start();
  for (let k = Number(process.env.MEASURE_FROM); Date.now() < end; k++) {
    const [a, b] = pairs[k % pairs.length]!, flip = Math.floor(k / pairs.length) % 2 === 1;
    process.send!([a, b, flip ? 1 - await game(e, players[b]!, players[a]!) : await game(e, players[a]!, players[b]!)]);
  }
  e.quit();
  process.disconnect!(); // sends what is still waiting
  await new Promise(ok => setTimeout(ok, 100));
  process.exit();
}
let next = 0;
await Promise.all(Array.from({ length: Number(engines) }, (_, i) => new Promise<void>(ok => {
  const c = fork(process.argv[1]!, process.argv.slice(2), { env: { ...process.env, MEASURE_FROM: String(i * Math.ceil(pairs.length * 2 / Number(engines))) } });
  c.on('message', m => {
    const [a, b, r] = m as [number, number, number];
    next++; won[a]![b]! += r; won[b]![a]! += 1 - r; met[a]![b]!++; met[b]![a]!++;
  });
  c.on('exit', () => ok());
})));

// The ratings that explain the results best; half a draw per pair keeps a clean sweep finite.
const r = players.map(() => 0), E = (a: number, b: number) => 1 / (1 + 10 ** ((b - a) / 400));
for (let it = 0; it < 20000; it++) for (let i = 0; i < n; i++) {
  let d = 0, m = 0;
  for (let j = 0; j < n; j++) if (met[i]![j]) { const c = met[i]![j]! + 0.5; d += won[i]![j]! + 0.25 - c * E(r[i]!, r[j]!); m += c; }
  if (m) r[i]! += 60 * d / m;
}
console.log(`${next} games`);
players.forEach((p, i) => console.log(p.name.padEnd(14), String(Math.round(r[i]! - r[0]!)).padStart(6),
  i + 1 < n ? `   lost to next ${won[i + 1]![i]}/${met[i]![i + 1]}` : ''));
