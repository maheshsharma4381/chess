// Counting for the opening explorer (spec 2026-12-29 opening explorer): read Lichess PGN, pick the level, count move trees.
// Pure, so it is unit-tested; scripts/build-explorer.ts streams the database through it.
import type { Level, Tree } from '../src/content/explorer.ts';

/** The base time in seconds of a TimeControl header ("300+3" → 300); null for correspondence ("-"). */
export function timeBase(tc: string): number | null {
  const m = /^(\d+)\+(\d+)$/.exec(tc);
  return m ? Number(m[1]) : null;
}

/** Lichess's own estimate of a game's length: base + 40 × increment. Under 180 seconds it is bullet. */
function estimate(tc: string): number | null {
  const m = /^(\d+)\+(\d+)$/.exec(tc);
  return m ? Number(m[1]) + 40 * Number(m[2]) : null;
}

/** The level a game counts for (the two ratings' average), or null: bullet, correspondence or a missing rating. */
export function gameLevel(h: Record<string, string>): Level | null {
  const e = estimate(h.TimeControl ?? '');
  if (e == null || e < 180) return null;
  const w = Number(h.WhiteElo), b = Number(h.BlackElo);
  if (!Number.isFinite(w) || !Number.isFinite(b) || !w || !b) return null;
  const avg = (w + b) / 2;
  return avg < 1400 ? 'beginner' : avg < 1800 ? 'club' : 'strong';
}

const RESULT = /^(1-0|0-1|1\/2-1\/2|\*)$/;
/** The first `max` moves of a movetext, as plain SAN. */
export function sanList(text: string, max: number): string[] {
  const out: string[] = [];
  for (const tok of text.replace(/\{[^}]*\}/g, ' ').split(/\s+/)) {
    if (out.length >= max) break;
    if (!tok || RESULT.test(tok) || tok.startsWith('$') || /^\d+\.+$/.test(tok)) continue;
    const san = tok.replace(/^\d+\.+/, '').replace(/[!?]+$/, '');
    if (san) out.push(san);
  }
  return out;
}

export interface Game { headers: Record<string, string>; moves: string }
/** Feed lines one by one; a finished game comes back once its movetext ends. */
export class PgnReader {
  private headers: Record<string, string> = {};
  private moves: string[] = [];
  push(line: string): Game | null {
    const l = line.trim();
    if (l.startsWith('[')) {
      const m = /^\[(\w+)\s+"(.*)"\]$/.exec(l);
      if (m) this.headers[m[1]!] = m[2]!;
      return null;
    }
    if (l) { this.moves.push(l); return null; }
    if (!this.moves.length) return null;
    const g = { headers: this.headers, moves: this.moves.join(' ') };
    this.headers = {}; this.moves = [];
    return g;
  }
}

interface Node { c: number; e: number; k: Map<string, Node> | null }

/**
 * Lossy counting (Manku and Motwani): every `width` games, a line seen too rarely to matter is dropped.
 * A count is short by at most (games / width), so memory stays bounded however many games are read.
 */
export class Counter {
  private root: Node = { c: 0, e: 0, k: null };
  private games = 0;
  private width: number;
  constructor(width: number) { this.width = width; }

  add(sans: string[]) {
    const bucket = Math.floor(this.games / this.width) + 1;
    let n = this.root;
    n.c++;
    for (const s of sans) {
      n.k ??= new Map();
      let x = n.k.get(s);
      if (!x) { x = { c: 0, e: bucket - 1, k: null }; n.k.set(s, x); }
      x.c++;
      n = x;
    }
    this.games++;
    if (this.games % this.width === 0) this.prune(this.root, bucket);
  }

  private prune(n: Node, bucket: number) {
    if (!n.k) return;
    for (const [s, x] of n.k) {
      if (x.c + x.e <= bucket) n.k.delete(s);
      else this.prune(x, bucket);
    }
    if (!n.k.size) n.k = null;
  }

  /** How many lines are held now (for the build's memory report and the tests). */
  size(n: Node = this.root): number {
    let s = 1;
    if (n.k) for (const x of n.k.values()) s += this.size(x);
    return s;
  }

  /** Nodes with at least `min` games, at most `top` replies each, most played first. */
  tree(min: number, top: number, n: Node = this.root): Tree {
    const kids = n.k ? [...n.k].filter(([, x]) => x.c >= min).sort((a, b) => b[1].c - a[1].c).slice(0, top) : [];
    if (!kids.length) return [n.c];
    return [n.c, Object.fromEntries(kids.map(([s, x]) => [s, this.tree(min, top, x)]))];
  }
}
