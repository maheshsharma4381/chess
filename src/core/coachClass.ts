// The coach's class (spec: coach card). Cards from WhatsApp links are merged here, on the coach's own device.
// Everything shown is computed from the cards' numbers; nothing is guessed.
import type { GamePhase, Lang } from './types.ts';
import type { FactId } from './facts.ts';
import { lessonsIn } from './lessons.ts';
import { doneSet, validCard, weakestPart, type Card } from './card.ts';

export const MAX_CARDS = 12, MAX_STUDENTS = 60, NAME_LEN = 20;
/** Cards oldest first. */
export interface Student { id: string; name: string; added: number; cards: Card[] }
export interface ClassData { lang: Lang; students: Student[] }

export const emptyClass = (lang: Lang): ClassData => ({ lang, students: [] });
export const cleanName = (x: string): string => x.trim().slice(0, NAME_LEN).trim();

/** 'future': dated after tomorrow (a wrong phone clock or a made-up link); it would make every real card look old. */
export type AddResult = 'new' | 'added' | 'replaced' | 'old' | 'full' | 'future';

/** Adds the card to the class (mutates it). An unknown student needs a name: without one, nothing is saved and 'new' comes back. */
export function addCard(c: ClassData, card: Card, name?: string, now = 0): AddResult {
  if (card.d > now + 1) return 'future';
  const st = c.students.find(x => x.id === card.id);
  if (!st) {
    const n = cleanName(name ?? '');
    if (!n) return 'new';
    if (c.students.length >= MAX_STUDENTS) return 'full';
    c.students.push({ id: card.id, name: n, added: now, cards: [card] });
    return 'added';
  }
  const last = st.cards.at(-1)!;
  if (card.d === last.d) { st.cards[st.cards.length - 1] = card; return 'replaced'; }
  if (card.d < last.d) return 'old';
  st.cards.push(card);
  if (st.cards.length > MAX_CARDS) st.cards.splice(0, st.cards.length - MAX_CARDS);
  return 'added';
}

export type Reason = { key: 'stale'; n: number } | { key: 'drop' } | { key: 'low' };

/** Why the coach should look at this student, or null. Small rating moves are normal (puzzle K is 32). */
export function attention(st: Student, now: number): Reason | null {
  const c = st.cards.at(-1)!, prev = st.cards.at(-2);
  if (now - c.d > 7) return { key: 'stale', n: now - c.d };
  if (prev && (prev.pz - c.pz >= 50 || (c.gr !== undefined && prev.gr !== undefined && prev.gr - c.gr >= 30))) return { key: 'drop' };
  if (c.act <= 1) return { key: 'low' };
  return null;
}

export function ago(d: number, now: number): { key: 'today' | 'yesterday' | 'days'; n: number } {
  const n = Math.max(0, now - d);
  return { key: n === 0 ? 'today' : n === 1 ? 'yesterday' : 'days', n };
}

const PARTS: GamePhase[] = ['opening', 'middlegame', 'endgame'];

/** The part that is weakest for most students (on their newest card), and the lesson in it that most of them have not done. */
export function classSummary(c: ClassData): { part: GamePhase; n: number; lesson: string | null } | null {
  const newest = c.students.map(s => s.cards.at(-1)!).filter(x => weakestPart(x.parts));
  if (newest.length < 2) return null;
  const count = (p: GamePhase) => newest.filter(x => weakestPart(x.parts) === p).length;
  const part = PARTS.reduce((a, b) => (count(b) > count(a) ? b : a));
  const them = newest.filter(x => weakestPart(x.parts) === part).map(doneSet);
  let lesson: string | null = null, most = 0;
  for (const id of lessonsIn(part)) {
    const need = them.filter(d => !d.has(id)).length;
    if (need > most) { most = need; lesson = id; }
  }
  return { part, n: them.length, lesson };
}

/** Lessons that teach the idea behind a weakness. A weakness with no entry gets no lesson. */
export const FACT_LESSON: Partial<Record<FactId, string>> = {
  allowsFork: 'fork', missesFork: 'fork', breaksPin: 'pin', missesPin: 'pin', backRankWeak: 'backrank', losesOpposition: 'opposition',
  kingStuckInCentre: 'castling', openFileForRook: 'openfile', givesUpCentre: 'centre', passedPawn: 'breakthrough', allowsMate: 'checkmate', missesMate: 'checkmate'
};

/** Up to three lessons for this student: two not yet done in the weakest part, then the one for the weakness. */
export function suggest(card: Card): string[] {
  const done = doneSet(card), out: string[] = [];
  const part = weakestPart(card.parts);
  if (part) out.push(...lessonsIn(part).filter(id => !done.has(id)).slice(0, 2));
  const w = card.weak && Object.hasOwn(FACT_LESSON, card.weak) ? FACT_LESSON[card.weak] : undefined;
  if (w && !done.has(w) && !out.includes(w)) out.push(w);
  return out.slice(0, 3);
}

/** A class read back from storage or a backup file; null unless every part of it checks out. */
export function parseClass(x: unknown): ClassData | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  if ((o.lang !== 'hi' && o.lang !== 'en') || !Array.isArray(o.students) || o.students.length > MAX_STUDENTS) return null;
  const students: Student[] = [];
  for (const s of o.students as unknown[]) {
    if (!s || typeof s !== 'object') return null;
    const r = s as Record<string, unknown>;
    if (typeof r.id !== 'string' || typeof r.name !== 'string' || typeof r.added !== 'number' || !Array.isArray(r.cards) || !r.cards.length) return null;
    const name = cleanName(r.name);
    if (!name || students.some(x => x.id === r.id)) return null;
    const cards = (r.cards as unknown[]).map(validCard);
    if (cards.some(c => !c || c.id !== r.id)) return null;
    const sorted = (cards as Card[]).sort((a, b) => a.d - b.d).slice(-MAX_CARDS);
    students.push({ id: r.id, name, added: r.added, cards: sorted });
  }
  return { lang: o.lang, students };
}

/** Adds the students and cards of a backup that the class does not have yet. */
export function mergeClass(into: ClassData, from: ClassData, now = 0): void {
  for (const s of from.students) {
    const known = into.students.some(x => x.id === s.id);
    if (!known) { if (into.students.length < MAX_STUDENTS) into.students.push({ ...s, cards: [...s.cards] }); continue; }
    for (const card of s.cards) addCard(into, card, undefined, now);
  }
}
