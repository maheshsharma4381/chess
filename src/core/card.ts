// The weekly coach card (spec docs/superpowers/specs/2026-12-27-coach-card-design.md).
// Built only from numbers the app already computes. It never carries a name, age, phone, voice or typed text;
// the coach types the name. It travels after '#' in a link, so no server sees it.
import type { AppState, GamePhase, Lang } from './types.ts';
import { PRIORITY, type FactId } from './facts.ts';
import { strength, today, week } from './srs.ts';
import { buildReview } from './review.ts';
import { LESSON_IDS } from './lessons.ts';
import { t } from '../content/i18n/index.ts';

/** Where the web app is served; the APK runs from capacitor://localhost, so links cannot use location. */
export const PUBLIC_URL = 'https://maheshsharma4381.github.io/chess/';

/** Share of good moves in opening, middlegame and endgame, or null before 5 moves there. */
export type Parts = [number | null, number | null, number | null];
export interface Card {
  v: 1; id: string; d: number; act: number; les: number; gam: number; fix: number;
  pz: number; gr?: number; gn: number; parts: Parts; weak?: FactId; weakN?: number; done: string;
}

const PARTS: GamePhase[] = ['opening', 'middlegame', 'endgame'];
const ID = /^[A-Za-z0-9_-]{8}$/, B64 = /^[A-Za-z0-9_-]*$/;
const ID_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';

export function newCardId(): string {
  const b = new Uint8Array(8);
  crypto.getRandomValues(b);
  return Array.from(b, x => ID_CHARS[x & 63]).join('');
}

const toB64 = (bin: string) => btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64 = (s: string): string => atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - s.length % 4) % 4));

/** The most frequent weakness of this week's finished, reviewed coach games; ties go to the newest game. */
export function weekWeakness(s: AppState, d: number): { weak: FactId; weakN: number } | null {
  const count = new Map<FactId, number>();
  for (const g of s.games) { // newest first
    if (g.date < d - 6 || g.date > d || g.opp === 'friend' || !g.side || !g.evals) continue;
    const w = buildReview(g).players[g.side]?.weakness;
    if (w) count.set(w, (count.get(w) ?? 0) + 1);
  }
  let best: { weak: FactId; weakN: number } | null = null;
  for (const [weak, weakN] of count) if (!best || weakN > best.weakN) best = { weak, weakN }; // Map keeps first-seen order
  return best;
}

export function buildCard(s: AppState, id: string, d = today()): Card {
  const w = week(s, d);
  const bytes = new Uint8Array(Math.ceil(LESSON_IDS.length / 8));
  LESSON_IDS.forEach((k, i) => { if (s.done[k]) bytes[i >> 3]! |= 1 << (i & 7); });
  const c: Card = {
    v: 1, id, d, act: w.active, les: w.lessons, gam: w.games, fix: w.fixed,
    pz: Math.round(s.puzzles.rating), gn: s.rating.games,
    parts: PARTS.map(p => strength(s, p)) as Parts,
    done: toB64(String.fromCharCode(...bytes))
  };
  if (s.rating.games > 0) c.gr = Math.round(s.rating.value);
  const weak = weekWeakness(s, d);
  if (weak) Object.assign(c, weak);
  return c;
}

const int = (x: unknown, lo: number, hi: number): x is number => typeof x === 'number' && Number.isInteger(x) && x >= lo && x <= hi;

/** The card, with only the known keys, or null when anything is out of range. */
export function validCard(x: unknown): Card | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  if (o.v !== 1 || typeof o.id !== 'string' || !ID.test(o.id)) return null;
  if (!int(o.d, 0, 200000) || !int(o.act, 0, 7) || !int(o.les, 0, 9999) || !int(o.gam, 0, 9999) || !int(o.fix, 0, 9999) || !int(o.gn, 0, 99999)) return null;
  if (!int(o.pz, 100, 3500) || (o.gr !== undefined && !int(o.gr, 100, 3500))) return null;
  if (!Array.isArray(o.parts) || o.parts.length !== 3 || !o.parts.every(p => p === null || int(p, 0, 100))) return null;
  if (o.weak !== undefined && (typeof o.weak !== 'string' || !Object.hasOwn(PRIORITY, o.weak) || !int(o.weakN, 1, 99))) return null;
  if (o.weak === undefined && o.weakN !== undefined) return null;
  if (typeof o.done !== 'string' || o.done.length > 64 || !B64.test(o.done)) return null;
  try { fromB64(o.done); } catch { return null; }
  const c: Card = {
    v: 1, id: o.id, d: o.d, act: o.act, les: o.les, gam: o.gam, fix: o.fix, pz: o.pz, gn: o.gn,
    parts: [...o.parts] as Parts, done: o.done
  };
  if (o.gr !== undefined) c.gr = o.gr as number;
  if (o.weak !== undefined) { c.weak = o.weak as FactId; c.weakN = o.weakN as number; }
  return c;
}

export const encodeCard = (c: Card): string => '1.' + toB64(JSON.stringify(c));

export function decodeCard(x: string): Card | null {
  if (!x.startsWith('1.') || !B64.test(x.slice(2))) return null;
  try { return validCard(JSON.parse(fromB64(x.slice(2)))); } catch { return null; }
}

export const cardLink = (c: Card): string => PUBLIC_URL + '#card=' + encodeCard(c);

/** The weakest part, named only when at least two parts have a number (as in the parents' report). */
export function weakestPart(p: Parts): GamePhase | null {
  const known = PARTS.map((name, i) => [name, p[i]] as const).filter((x): x is readonly [GamePhase, number] => x[1] !== null);
  if (known.length < 2) return null;
  return known.reduce((a, b) => (b[1] < a[1] ? b : a))[0];
}

/** Lesson ids marked done in the card; bits past the lessons this app knows are ignored. */
export function doneSet(c: Card): Set<string> {
  const bin = fromB64(c.done), out = new Set<string>();
  LESSON_IDS.forEach((k, i) => { if ((bin.charCodeAt(i >> 3) || 0) & (1 << (i & 7))) out.add(k); });
  return out;
}

export function cardMessage(c: Card, lang: Lang): string {
  const part = weakestPart(c.parts);
  const weakLine = part ? t(lang, 'ui.card.weakLine', { part: t(lang, 'ui.stages.' + part) }) : '';
  return t(lang, 'ui.card.msg', { act: c.act, les: c.les, gam: c.gam, fix: c.fix, weakLine, pz: c.pz, link: cardLink(c) });
}
