// The coach's homework on the student's "आज" (spec 2026-12-27 login and coach, section 7).
// Fetched when Home opens; progress is counted on the phone from the tallies, then sent for the coach.
import { useEffect, useRef, useState } from 'react';
import type { Lang } from '../../core/types.ts';
import { baseline, dueLabel, hwProgress, nudged, visibleToStudent, type CoachHw } from '../../core/homework.ts';
import { LESSONS } from '../../core/lessons.ts';
import { today } from '../../core/srs.ts';
import { t } from '../../content/i18n/index.ts';
import { useApp } from '../ctx.tsx';
import { useCloud } from './useCloud.ts';

export interface HwItem { hw: CoachHw; done: number; total: number; complete: boolean }

/** "फोर्क · 5 पहेलियाँ", a lesson's title, or "कोच से एक गेम". */
export function hwWhat(h: CoachHw, lang: Lang): string {
  // Never the raw target: it is the coach's typing as far as the student's phone knows.
  if (h.kind === 'lesson') return LESSONS[h.target]?.text[lang].title ?? '';
  if (h.kind === 'puzzles') return t(lang, 'ui.homework.puzzlesWhat', { theme: t(lang, 'ui.pzThemes.' + h.target), n: h.count });
  return t(lang, 'ui.homework.gameWhat');
}

/** "कल", "आज", a weekday; late items say how late instead. */
export function hwDue(h: CoachHw, lang: Lang, d = today()): { late: number } | { due: string } {
  const l = dueLabel(h.due, d);
  if (l.key === 'late') return { late: l.n };
  if (l.key === 'today' || l.key === 'tomorrow') return { due: t(lang, 'ui.homework.' + l.key) };
  return { due: new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'long', timeZone: 'UTC' }).format(l.day! * 864e5) };
}

// The last list per profile, so going back to Home shows it at once while it is fetched again.
const cache = new Map<string, CoachHw[]>();

export function useCoachHomework(): { items: HwItem[]; nudge: string; coach: string } {
  const { s, me, update, lang } = useApp();
  const { cloud, account, klass } = useCloud();
  const linked = !!cloud && !!account && me.owner === account.id && !!klass;
  const [list, setList] = useState<CoachHw[]>(() => linked ? cache.get(me.id) ?? [] : []);
  const [nudge, setNudge] = useState('');
  // What was last sent for each homework, so an unchanged count is not sent again.
  const sent = useRef(new Map<string, number>());

  useEffect(() => {
    if (!linked) { setList([]); return; }
    let live = true;
    const pid = me.id;
    void (async () => {
      try {
        const hws = await cloud.homeworkFor(pid);
        if (!live) return;
        // The baseline is taken the first time this phone sees a homework, and kept (plan Ruling 1).
        const fresh = hws.filter(h => !s.hwBase?.[h.id]);
        if (fresh.length) update(x => { for (const h of fresh) baseline(x, h, Date.now()); }, true);
        cache.set(pid, hws);
        setList(hws);
        for (const h of hws) {
          const p = hwProgress(s, h);
          if (sent.current.get(h.id) === p.done) continue;
          sent.current.set(h.id, p.done);
          void cloud.pushProgress(h.id, pid, p.done, p.total).catch(() => sent.current.delete(h.id));
        }
        const [n] = await cloud.nudgesFor(pid);
        const h = n && nudged(hws, n.hwId);
        if (live && n) {
          if (h) setNudge(t(lang, 'ui.homework.nudged', { coach: klass.coachName, what: hwWhat(h, lang) }));
          // Shown once: marked seen as soon as it is on screen.
          void cloud.seeNudge(n.id).catch(() => {});
        }
      } catch { /* offline: the last list stays */ }
    })();
    return () => { live = false; };
  }, [linked, me.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const d = today();
  const items = list.filter(h => visibleToStudent(h, s, d)).map(hw => ({ hw, ...hwProgress(s, hw) }));
  return { items, nudge, coach: klass?.coachName ?? '' };
}
