// Text lookup for the interface and the coach. One JSON file per language (AGENTS: all text in src/content/i18n/).
import hi from './hi.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import coachHi from './coach.hi.json' with { type: 'json' };
import coachEn from './coach.en.json' with { type: 'json' };
import type { Lang } from '../../core/types.ts';

export const DICTS: Record<Lang, Record<string, unknown>> = { hi: { ...hi, ...coachHi }, en: { ...en, ...coachEn } };
type Vars = Record<string, string | number | undefined>;

/** Hindi nouns change before "को" (PRD 13 trap 5). */
const OBLIQUE: Record<string, string> = { 'प्यादा': 'प्यादे', 'घोड़ा': 'घोड़े' };
export const oblique = (n: string): string => OBLIQUE[n] ?? n;
/** Feminine piece names: adjectives and verbs agree (आपकी क्वीन, सकती). */
const FEMININE = new Set(['क्वीन', 'रानी']);
const ENDINGS: Record<string, [string, string]> = { aa: ['ा', 'ी'], e: ['े', 'ी'], ta: ['ता', 'ती'] };

function get(lang: Lang, path: string): unknown {
  let o: unknown = DICTS[lang];
  for (const k of path.split('.')) o = o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined;
  return o;
}

export function fill(s: string, v: Vars = {}): string {
  return s.replace(/\{(\w+)\}/g, (_, k: string) => {
    if (k.endsWith('_obl')) { const base = v[k.slice(0, -4)]; return base == null ? '' : oblique(String(base)); }
    const g = k.match(/^(\w+)_(aa|e|ta)$/);
    if (g) return ENDINGS[g[2]!]![FEMININE.has(String(v[g[1]!] ?? '')) ? 1 : 0]!;
    const x = v[k];
    return x == null ? '' : String(x);
  });
}

/** Look up a string; with vars.n picks the _zero / _one / _other form when present. */
export function t(lang: Lang, path: string, v?: Vars): string {
  if (v && typeof v.n === 'number') {
    const n = v.n;
    const forms = n === 0 ? ['_zero', '_other'] : n === 1 ? ['_one'] : ['_other'];
    for (const f of forms) { const s = get(lang, path + f); if (typeof s === 'string') return fill(s, v); }
  }
  const s = get(lang, path);
  if (typeof s === 'string') return fill(s, v);
  if (Array.isArray(s) && typeof s[0] === 'string') return fill(s[0], v);
  return path;
}

/** Any value (array, object) from the dictionary. */
export function raw<T = unknown>(lang: Lang, path: string): T { return get(lang, path) as T; }

const lastPick = new Map<string, number>();
/** Pick one wording of several, never the same one twice in a row (PRD 8.3). */
export function pick(lang: Lang, path: string, v?: Vars, rnd: () => number = Math.random): string {
  const s = get(lang, path);
  if (!Array.isArray(s)) return t(lang, path, v);
  return fill(pickFrom(lang + ':' + path, s as string[], rnd), v);
}
export function pickFrom(key: string, list: string[], rnd: () => number = Math.random): string {
  if (list.length === 1) return list[0]!;
  const prev = lastPick.get(key);
  let i = Math.floor(rnd() * list.length) % list.length;
  if (i === prev) i = (i + 1) % list.length;
  lastPick.set(key, i);
  return list[i]!;
}
