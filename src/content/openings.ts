// Opening names and moves from lichess-org/chess-openings (CC0), built by scripts/build-openings.ts (PRD 10.3).
// Lazy-loaded: the file is fetched the first time it is needed.
export interface Opening { eco: string; name: string; moves: string[] }
interface Data { list: [eco: string, name: string, moves: string][]; byEpd: Record<string, number> }

let data: Data | null = null;
let loading: Promise<Data> | null = null;

export function loadOpenings(): Promise<Data> {
  return (loading ??= import('./openings.json').then(m => (data = (m.default ?? m) as unknown as Data)));
}

export const epd = (fen: string) => fen.split(' ').slice(0, 4).join(' ');

/** Name of the opening for a position, if the data is loaded and knows it. Starts loading otherwise. */
export function openingName(fen: string): string | null {
  if (!data) { void loadOpenings(); return null; }
  const i = data.byEpd[epd(fen)];
  return i == null ? null : data.list[i]![1];
}

export async function searchOpenings(q: string, max = 40): Promise<{ results: Opening[]; total: number }> {
  const d = await loadOpenings();
  const words = q.toLowerCase().replace(/[^a-z0-9' ]/g, ' ').split(/\s+/).filter(Boolean);
  if (!words.length) return { results: [], total: 0 };
  const hits = d.list.filter(([, name]) => { const n = name.toLowerCase(); return words.every(w => n.includes(w)); });
  hits.sort((a, b) => a[2].length - b[2].length || a[1].localeCompare(b[1]));
  return { results: hits.slice(0, max).map(([eco, name, moves]) => ({ eco, name, moves: moves.split(' ') })), total: hits.length };
}

export interface Family { name: string; lines: Opening[] }
let fams: Promise<Family[]> | null = null;
/** Every named line by family (the name before the colon), families A to Z, each family's shortest line first. */
export function families(): Promise<Family[]> {
  return fams ??= loadOpenings().then(d => {
    const by = new Map<string, Opening[]>();
    for (const [eco, name, moves] of d.list) {
      const f = name.split(':')[0]!.trim();
      let l = by.get(f);
      if (!l) by.set(f, l = []);
      l.push({ eco, name, moves: moves.split(' ') });
    }
    return [...by].map(([name, lines]) => ({ name, lines: lines.sort((a, b) => a.moves.length - b.moves.length || a.name.localeCompare(b.name)) }))
      .sort((a, b) => a.name.localeCompare(b.name));
  });
}
