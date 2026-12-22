// Stockfish 19 lite, single-threaded, in a Web Worker (PRD 7). Loaded in the background after the first screen.
import { uciEngine, type Engine } from './engine.ts';

let shared: Engine | null = null;
export function webEngine(): Engine {
  if (shared) return shared;
  const w = new Worker(new URL('engine/stockfish-19-lite-single.js', document.baseURI));
  shared = uciEngine({ post: c => w.postMessage(c), listen: cb => { w.onmessage = e => cb(String(e.data)); } });
  return shared;
}
