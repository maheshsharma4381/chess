// Which Lichess puzzles to keep (PRD 10.2). Pure functions, used by build-puzzles.ts.
const MIN = 600, MAX = 2600, BUCKET = 100;
/** Where the harder themes start: below this they would repeat what the first themes teach. */
export const DEEP_MIN = 1100;

export type Row = [id: string, fen: string, moves: string, rating: number];

/** Keep a row? PRD 10.2: popular, played often, rating settled, between 600 and 2600. */
export function keep(cols: string[]): boolean {
  const [, , , rating, rd, pop, plays] = cols;
  const r = Number(rating);
  return r >= MIN && r <= MAX && Number(rd) <= 90 && Number(pop) >= 90 && Number(plays) >= 1000;
}

/** Spread the chosen puzzles evenly over rating buckets. */
export function spread(rows: Row[], n: number): Row[] {
  const buckets = new Map<number, Row[]>();
  for (const r of rows) { const b = Math.floor(r[3] / BUCKET); (buckets.get(b) ?? buckets.set(b, []).get(b)!).push(r); }
  const out: Row[] = [], lists = [...buckets.values()];
  for (let i = 0; out.length < n && lists.some(l => l.length > i); i++) for (const l of lists) if (l[i] && out.length < n) out.push(l[i]!);
  return out.sort((a, b) => a[3] - b[3]);
}
