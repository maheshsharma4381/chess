// Stockfish 19 lite, single-threaded, in a Web Worker (PRD 7). Loaded in the background after the first screen.
import { uciEngine, type Engine } from './engine.ts';

let shared: Engine | null = null;
export function webEngine(): Engine {
  if (shared) return shared;
  const url = new URL('engine/stockfish-19-lite-single.js', document.baseURI);
  let w = new Worker(url), onLine: (l: string) => void = () => {};
  const wire = () => { w.onmessage = e => onLine(String(e.data)); };
  wire();
  shared = uciEngine({
    post: c => w.postMessage(c),
    listen: cb => { onLine = cb; },
    restart: () => { w.terminate(); w = new Worker(url); wire(); w.postMessage('uci'); }
  });
  return shared;
}
