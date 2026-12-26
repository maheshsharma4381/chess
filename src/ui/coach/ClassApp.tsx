// "मेरी कक्षा" (My class): the coach's view of the cards students sent on WhatsApp (spec: coach card).
// Saved only in this browser. It never reads or writes the student state of this browser.
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import type { GamePhase, Lang } from '../../core/types.ts';
import { weakestPart, type Card } from '../../core/card.ts';
import { addCard, ago, attention, classSummary, cleanName, emptyClass, mergeClass, parseClass, suggest, NAME_LEN, type ClassData, type Reason, type Student } from '../../core/coachClass.ts';
import { lesson } from '../../core/lessons.ts';
import { today } from '../../core/srs.ts';
import { t } from '../../content/i18n/index.ts';
import type { Store } from '../../data/store.ts';
import type { CoachHash } from './coachHash.ts';

const PARTS: GamePhase[] = ['opening', 'middlegame', 'endgame'];
const copy = (c: ClassData): ClassData => JSON.parse(JSON.stringify(c)) as ClassData;

export function ClassApp({ store, appLang, hash, onLeave }: { store: Store; appLang: Lang; hash: CoachHash; onLeave(): void }) {
  // undefined while reading; null when the saved class could not be read (then nothing is saved over it).
  const [data, setData] = useState<ClassData | null | undefined>(undefined);
  const [pending, setPending] = useState<Card | null>(null);
  const [toast, setToast] = useState('');
  const saved = useRef(false);
  const seen = useRef('');
  const now = today();
  const lang = data?.lang ?? appLang;
  const tr = useCallback((p: string, v?: Record<string, string | number | undefined>) => t(lang, p, v), [lang]);

  // Read once: the app's language may still change while the student state loads, and a second read could undo a save.
  const firstLang = useRef(appLang);
  useEffect(() => {
    let live = true;
    store.loadClass().then(
      raw => { if (live) setData(raw == null ? emptyClass(firstLang.current) : parseClass(raw)); },
      () => { if (live) setData(null); }
    );
    return () => { live = false; };
  }, [store]);

  const commit = useCallback(async (next: ClassData, msg?: string) => {
    setData(next);
    // Cleared first, so the same message twice is shown and announced again.
    setToast('');
    try {
      await store.saveClass(next);
      if (!saved.current) { saved.current = true; void navigator.storage?.persist?.().catch(() => false); }
      if (msg) setToast(msg);
    } catch { setToast(t(next.lang, 'ui.klass.saveFail')); }
  }, [store]);

  // A card from a link: read it once, take it out of the address bar, then add it.
  useEffect(() => {
    // Once the address is back to the class, the same link may be opened again and counts again.
    if (hash.kind !== 'card') { seen.current = ''; return; }
    if (data === undefined) return;
    // Always out of the address bar, even when the same link is opened again in this tab.
    const raw = location.hash;
    if (raw.startsWith('#card=')) location.replace('#class');
    if (seen.current === raw || !raw.startsWith('#card=')) return;
    seen.current = raw;
    if (!hash.card) { setToast(tr('ui.klass.bad')); return; }
    if (data === null) { setToast(tr('ui.klass.loadFail')); return; }
    const next = copy(data), r = addCard(next, hash.card, undefined, now);
    const name = next.students.find(s => s.id === hash.card!.id)?.name ?? '';
    if (r === 'new') { setPending(hash.card); setToast(''); }
    else if (r === 'old') setToast(tr('ui.klass.old'));
    else if (r === 'full') setToast(tr('ui.klass.full'));
    else if (r === 'future') setToast(tr('ui.klass.bad'));
    else void commit(next, tr('ui.klass.added', { name }));
  }, [hash, data, now, tr, commit]);

  const name = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!pending || !data) return;
    const n = cleanName(new FormData(e.currentTarget).get('name') as string);
    if (!n) return;
    const next = copy(data), r = addCard(next, pending, n, now);
    setPending(null);
    if (r === 'full') setToast(tr('ui.klass.full'));
    else if (r === 'future') setToast(tr('ui.klass.bad'));
    else void commit(next, tr('ui.klass.added', { name: n }));
  };

  const setLang = (l: Lang) => { if (data) void commit({ ...copy(data), lang: l }); };

  const backup = () => {
    if (!data) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
    a.download = `chess-coach-class-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const restore = async (f: File | undefined) => {
    if (!f || !data) return;
    let from: ClassData | null = null;
    try { from = parseClass(JSON.parse(await f.text())); } catch { from = null; }
    if (!from) { setToast(tr('ui.klass.badFile')); return; }
    const next = copy(data);
    mergeClass(next, from, now);
    void commit(next, tr('ui.klass.restored'));
  };

  const student = hash.kind === 'student' && data ? data.students.find(s => s.id === hash.id) ?? null : null;
  return (
    <main id="main" className="page klass" lang={lang}>
      <div className="klass-top">
        {hash.kind === 'student'
          ? <button className="backb" onClick={() => { location.hash = 'class'; }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>{tr('ui.klass.title')}</button>
          : <button className="link" onClick={onLeave}>{tr('ui.klass.leave')}</button>}
        <div className="seg klass-lang" role="group" aria-label={tr('ui.klass.langLabel')}>
          {(['hi', 'en'] as const).map(l => <button key={l} aria-pressed={lang === l} lang={l} onClick={() => setLang(l)} disabled={!data}>{l === 'hi' ? 'हिंदी' : 'English'}</button>)}
        </div>
      </div>
      <p className="klass-toast" role="status">{toast}</p>
      {pending && (
        <form className="card klass-name" onSubmit={name}>
          <label htmlFor="klass-name">{tr('ui.klass.nameQ')}</label>
          <input id="klass-name" name="name" type="text" maxLength={NAME_LEN} autoComplete="off" autoFocus aria-describedby="klass-name-n" />
          <p id="klass-name-n">{tr('ui.klass.nameN')}</p>
          <div className="row"><button className="main">{tr('ui.klass.save')}</button><button type="button" onClick={() => setPending(null)}>{tr('ui.klass.cancel')}</button></div>
        </form>
      )}
      {data === undefined ? <p aria-busy="true">{tr('ui.loading')}</p>
        : data === null ? <><h1>{tr('ui.klass.title')}</h1><p>{tr('ui.klass.loadFail')}</p></>
        : hash.kind === 'student' ? <StudentView st={student} data={data} now={now} tr={tr} lang={lang} commit={commit} />
        : <ClassView data={data} now={now} tr={tr} backup={backup} restore={f => void restore(f)} />}
    </main>
  );
}

type Tr = (p: string, v?: Record<string, string | number | undefined>) => string;

function reasonText(r: Reason, tr: Tr): string {
  return r.key === 'stale' ? tr('ui.klass.stale', { n: r.n }) : tr('ui.klass.' + r.key);
}
function agoText(d: number, now: number, tr: Tr): string {
  const a = ago(d, now);
  return tr('ui.klass.' + a.key, { n: a.n });
}
function trend(st: Student): { pz: number; dir: '' | 'up' | 'down' } {
  const c = st.cards.at(-1)!, p = st.cards.at(-2);
  return { pz: c.pz, dir: !p || p.pz === c.pz ? '' : c.pz > p.pz ? 'up' : 'down' };
}

function Row({ st, reason, now, tr }: { st: Student; reason: Reason | null; now: number; tr: Tr }) {
  const c = st.cards.at(-1)!, part = weakestPart(c.parts), tn = trend(st);
  return (
    <li>
      <button className="klass-row" onClick={() => { location.hash = 'student=' + st.id; }}>
        <i className={'dot' + (reason ? ' bad' : '')} aria-hidden="true" />
        <span className="n"><b>{st.name}</b><small>{reason ? reasonText(reason, tr) : agoText(c.d, now, tr)}</small></span>
        {part && <span className="chip">{tr('ui.stages.' + part)}</span>}
        <span className={'rt ' + tn.dir}>{tn.pz}{tn.dir === 'up' ? ' ↑' : tn.dir === 'down' ? ' ↓' : ''}</span>
      </button>
    </li>
  );
}

function ClassView({ data, now, tr, backup, restore }: { data: ClassData; now: number; tr: Tr; backup(): void; restore(f: File | undefined): void }) {
  const sum = classSummary(data);
  const newestFirst = [...data.students].sort((a, b) => b.cards.at(-1)!.d - a.cards.at(-1)!.d);
  const rows = newestFirst.map(st => ({ st, reason: attention(st, now) }));
  const attn = rows.filter(r => r.reason), ok = rows.filter(r => !r.reason);
  return (
    <>
      <h1>{tr('ui.klass.title')} <small>{tr('ui.klass.count', { n: data.students.length })}</small></h1>
      {!data.students.length && <p>{tr('ui.klass.empty')}</p>}
      {sum && (
        <p className="klass-sum">
          {tr('ui.klass.summary', { part: tr('ui.stages.' + sum.part), n: sum.n })}
          {sum.lesson && <><br />{tr('ui.klass.nextLesson', { lesson: lesson(sum.lesson).text[data.lang].title })}</>}
        </p>
      )}
      {!!attn.length && <section aria-labelledby="k-attn"><h2 id="k-attn">{tr('ui.klass.attn')}</h2><ul className="klass-list">{attn.map(r => <Row key={r.st.id} st={r.st} reason={r.reason} now={now} tr={tr} />)}</ul></section>}
      {!!ok.length && <section aria-labelledby="k-ok"><h2 id="k-ok">{tr('ui.klass.ok')}</h2><ul className="klass-list">{ok.map(r => <Row key={r.st.id} st={r.st} reason={null} now={now} tr={tr} />)}</ul></section>}
      <section className="klass-foot">
        <p>{tr('ui.klass.sameBrowser')}</p>
        <div className="row">
          <button onClick={backup} disabled={!data.students.length}>{tr('ui.klass.backup')}</button>
          <label className="btn file">{tr('ui.klass.restore')}<input type="file" accept="application/json,.json" onChange={e => { restore(e.target.files?.[0]); e.target.value = ''; }} /></label>
        </div>
      </section>
    </>
  );
}

function Spark({ cards }: { cards: Card[] }) {
  const pz = cards.map(c => c.pz), lo = Math.min(...pz), hi = Math.max(...pz), span = hi - lo || 1;
  const pts = pz.map((v, i) => `${5 + (i * 260) / (pz.length - 1)},${60 - ((v - lo) * 50) / span}`).join(' ');
  return <svg className="klass-spark" viewBox="0 0 270 70" role="img" aria-label={pz.join(', ')}><polyline points={pts} /></svg>;
}

function StudentView({ st, data, now, tr, lang, commit }: { st: Student | null; data: ClassData; now: number; tr: Tr; lang: Lang; commit(c: ClassData, msg?: string): Promise<void> }) {
  const [asking, setAsking] = useState(false);
  if (!st) return <p>{tr('ui.klass.notFound')}</p>;
  const c = st.cards.at(-1)!, tips = suggest(c);
  const rename = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const n = cleanName(new FormData(e.currentTarget).get('name') as string);
    if (!n) return;
    const next = copy(data);
    next.students.find(x => x.id === st.id)!.name = n;
    void commit(next);
  };
  const remove = () => {
    const next = copy(data);
    next.students = next.students.filter(x => x.id !== st.id);
    void commit(next).then(() => { location.hash = 'class'; });
  };
  return (
    <>
      <h1>{st.name}</h1>
      <p className="klass-when">{agoText(c.d, now, tr)}</p>
      {st.cards.length > 1 && <section><h2>{tr('ui.klass.puzzle', { n: st.cards.length })}</h2><Spark cards={st.cards} /></section>}
      <section>
        <h2>{tr('ui.klass.parts')}</h2>
        {PARTS.map((p, i) => {
          const v = c.parts[i] ?? null, name = tr('ui.stages.' + p);
          return (
            <div className="bar" key={p}>
              <span>{name}</span>
              {v == null ? <em>{tr('ui.few')}</em> : <><div role="img" aria-label={`${name}: ${v}%`}><b style={{ width: `${v}%` }} /></div><strong>{v}%</strong></>}
            </div>
          );
        })}
      </section>
      {c.weak && <section><h2>{tr('ui.klass.weak', { n: c.weakN })}</h2><p>{tr('review.weak.' + c.weak)}</p></section>}
      <section className="klass-sum">
        <b>{tr('ui.klass.suggest')}</b>{' '}
        {tips.length ? tips.map(id => lesson(id).text[lang].title).join(' · ') : tr('ui.klass.noSuggest')}
      </section>
      <form className="klass-rename" onSubmit={rename}>
        <label htmlFor="klass-rename">{tr('ui.klass.rename')}</label>
        <div className="row"><input id="klass-rename" name="name" type="text" defaultValue={st.name} maxLength={NAME_LEN} autoComplete="off" /><button>{tr('ui.klass.renameDo')}</button></div>
      </form>
      {asking
        ? <div className="card"><p>{tr('ui.klass.removeQ', { name: st.name })}</p><div className="row"><button className="main" onClick={remove}>{tr('ui.klass.yes')}</button><button onClick={() => setAsking(false)}>{tr('ui.klass.cancel')}</button></div></div>
        : <button onClick={() => setAsking(true)}>{tr('ui.klass.remove')}</button>}
    </>
  );
}
