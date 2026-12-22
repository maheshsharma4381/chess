// Student ki progress. Abhi isi browser mein save hoti hai; asli app mein ye database mein jaayegi.
import { LESSONS, STAGES } from './coach.js';
const KEY = 'chess-coach-v1', GAP = [0, 1, 3, 7, 21];
export const today = (d = new Date()) => Math.floor((d.getTime() - d.getTimezoneOffset() * 6e4) / 864e5);
export const fresh = () => ({ ready: false, lang: 'hi', start: 0, level: 1, talk: 'normal', captions: false, rate: 1, wood: 'walnut', set: 'chessnut', voice: 'auto', done: {}, slips: [], log: {}, skill: {}, game: null });
export const load = () => { try { return { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return fresh(); } };
export const save = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} };

export const order = s => { const st = STAGES.map(x => x.id); return [...st.slice(s.start), ...st.slice(0, s.start)].flatMap(id => Object.keys(LESSONS).filter(k => LESSONS[k].phase === id)); };
export const nextLesson = s => order(s).find(k => !s.done[k]) || null;
const day = (s, d) => s.log[d] ||= { lessons: 0, games: 0, fixed: 0, moves: 0 };
export function finishLesson(s, id, slips, d = today()) { const stars = slips === 0 ? 3 : slips < 3 ? 2 : 1; s.done[id] = Math.max(s.done[id] || 0, stars); day(s, d).lessons++; return stars; }
export function finishGame(s, d = today()) { s.game = null; day(s, d).games++; }
export function countMove(s, phase, slip, d = today()) { const k = s.skill[phase] ||= { moves: 0, slips: 0 }; k.moves++; if (slip) k.slips++; day(s, d).moves++; }
// Galti save karo; wahi position 1, 3, 7 aur 21 din baad phir aati hai
export function addSlip(s, x, d = today()) {
  const old = s.slips.find(m => m.fen === x.fen);
  if (old) { old.box = 0; old.due = d; } else s.slips.push({ ...x, box: 0, due: d });
  if (s.slips.length > 60) s.slips.shift();
}
export const due = (s, d = today()) => s.slips.filter(m => m.due <= d);
export function grade(s, fen, ok, d = today()) {
  const m = s.slips.find(m => m.fen === fen); if (!m) return;
  m.box = ok ? m.box + 1 : 0; m.due = d + (ok ? GAP[Math.min(m.box, 4)] : 1);
  if (ok) day(s, d).fixed++; if (m.box > 4) s.slips.splice(s.slips.indexOf(m), 1);
}
export function streak(s, d = today()) { let n = 0; if (!s.log[d]) d--; while (s.log[d]) { n++; d--; } return n; }
export function week(s, d = today()) {
  const days = [...Array(7)].map((_, i) => ({ d: d - 6 + i, ...(s.log[d - 6 + i] || {}) }));
  const sum = k => days.reduce((a, x) => a + (x[k] || 0), 0);
  return { days, active: days.filter(x => s.log[x.d]).length, lessons: sum('lessons'), games: sum('games'), fixed: sum('fixed') };
}
export const strength = (s, p) => { const k = s.skill[p]; return k && k.moves >= 5 ? Math.round(100 * (1 - k.slips / k.moves)) : null; };
