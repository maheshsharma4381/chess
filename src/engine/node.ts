// Stockfish in Node, for scripts (verify-content, review files) and engine tests. Never imported by the app.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { uciEngine, type Engine } from './engine.ts';

export function nodeEngine(): Engine & { quit(): void } {
  const bin = createRequire(import.meta.url).resolve('stockfish/bin/stockfish-19-lite-single.js');
  const p = spawn(process.execPath, [bin], { stdio: ['pipe', 'pipe', 'ignore'] });
  let buf = '';
  const e = uciEngine({
    post: c => p.stdin.write(c + '\n'),
    listen: cb => p.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { cb(buf.slice(0, i).trim()); buf = buf.slice(i + 1); } })
  });
  return { ...e, quit: () => { p.stdin.write('quit\n'); p.kill(); } };
}
