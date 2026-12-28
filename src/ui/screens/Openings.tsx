// Openings (PRD 6.7; spec 2026-12-29 opening explorer): every opening by family, what real games play next by level,
// the engine's word on each reply, and practice against real replies.
import { useEffect, useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import { families, searchOpenings, type Family, type Opening } from '../../content/openings.ts';
import { gamesAt, LEVELS, levelFor, loadExplorer, replies, verdict, type Level, type Tree, type Verdict } from '../../content/explorer.ts';
import { useApp } from '../ctx.tsx';
import { MiniBoard, Page } from '../bits.tsx';
import { lessonFor } from '../openingLesson.ts';

function LevelPick({ level, set }: { level: Level; set(l: Level): void }) {
  const { tr } = useApp();
  return (
    <>
      <p className="op-note" id="op-lv">{tr('ui.opLevel')}</p>
      <div className="seg" role="group" aria-labelledby="op-lv">
        {LEVELS.map(l => <button key={l} aria-pressed={level === l} onClick={() => set(l)}>{tr('ui.opLv.' + l)}</button>)}
      </div>
    </>
  );
}

/** The replies played at this line, with their shares and the engine's word on each. */
function Replies({ tree, line, level, pick }: { tree: Tree | null; line: string[]; level: Level; pick(san: string): void }) {
  const { tr, engine } = useApp();
  const fen = useMemo(() => { const g = new Chess(); for (const m of line) g.move(m); return g.fen(); }, [line]);
  const rs = useMemo(() => tree ? replies(tree, line) : null, [tree, line]);
  const [words, setWords] = useState<Record<string, Verdict | null>>({});
  useEffect(() => {
    setWords({});
    if (!rs?.length) return;
    let live = true;
    void (async () => {
      const best = (await engine.analyse(fen, { lines: 1, ms: 300 }))[0];
      for (const r of rs) {
        if (!live) return;
        const g = new Chess(fen);
        try { g.move(r.san); } catch { continue; }
        const after = (await engine.analyse(g.fen(), { lines: 1, ms: 200 }))[0];
        if (live) setWords(w => ({ ...w, [r.san]: verdict(best, after) }));
      }
    })();
    return () => { live = false; };
  }, [engine, fen, rs]);
  if (!rs) return <p>{tr('ui.opLoading')}</p>;
  return (
    <section className="card op-next" aria-labelledby="op-next-h">
      <h2 id="op-next-h">{tr('ui.opNext')}</h2>
      {rs.length ? <>
        <p className="op-note">{tr('ui.opReached', { n: gamesAt(tree!, line).toLocaleString('en-IN'), lv: tr('ui.opLv.' + level) })}</p>
        <ul className="op-replies" aria-labelledby="op-next-h">
          {rs.map(r => {
            const w = words[r.san];
            return (
              <li key={r.san}>
                <button onClick={() => pick(r.san)}>
                  <b lang="en">{r.san}</b>
                  <span className="op-bar" aria-hidden="true"><i style={{ width: `${r.share}%` }} /></span>
                  <span className="op-pc">{r.share}%</span>
                  <small className={w ? 'op-' + w : undefined}>{w ? tr('ui.opVerdict.' + w) : ''}</small>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="op-note">{tr('ui.opVerdictN')}</p>
      </> : <p>{tr('ui.opNoData')}</p>}
    </section>
  );
}

function OpeningView({ pick, tree, level, setLevel, back }: { pick: Opening; tree: Tree | null; level: Level; setLevel(l: Level): void; back(): void }) {
  const { tr, start } = useApp();
  const [moves, setMoves] = useState(pick.moves);
  const [ply, setPly] = useState(pick.moves.length);
  const line = useMemo(() => moves.slice(0, ply), [moves, ply]);
  const fen = useMemo(() => { const g = new Chess(); for (const m of line) g.move(m); return g.fen(); }, [line]);
  const n = moves.length, lesson = lessonFor(pick.moves);
  const side = new Chess(fen).turn();
  return (
    <Page here="openings" onBack={back}>
      <h1 lang="en">{pick.name}</h1>
      <p className="tag" lang="en">{pick.eco} · {pick.moves.map((m, i) => (i % 2 ? '' : `${i / 2 + 1}. `) + m).join(' ')}</p>
      <MiniBoard fen={fen} label={line.join(' ') || tr('ui.opStart')} />
      <div className="seg" role="group" aria-label={pick.name}>
        <button onClick={() => setPly(0)} disabled={!ply}>{tr('ui.opStart')}</button>
        <button onClick={() => setPly(p => p - 1)} disabled={!ply}>{tr('ui.opPrev')}</button>
        <button onClick={() => setPly(p => p + 1)} disabled={ply >= n}>{tr('ui.opNextMove')}</button>
        <button onClick={() => setPly(n)} disabled={ply >= n}>{tr('ui.opEnd')}</button>
      </div>
      <LevelPick level={level} set={setLevel} />
      <Replies tree={tree} line={line} level={level} pick={san => { setMoves([...line, san]); setPly(ply + 1); }} />
      <section className="card" aria-labelledby="op-pr-h">
        <h2 id="op-pr-h">{tr('ui.opPractice')}</h2>
        <p>{tr('ui.opPracticeN')}</p>
        <div className="row">
          <button className="main" onClick={() => start({ mode: 'free', practice: { level, side: 'w', line: pick.moves } })}>{tr('ui.opAsWhite')}</button>
          <button className="main" onClick={() => start({ mode: 'free', practice: { level, side: 'b', line: pick.moves } })}>{tr('ui.opAsBlack')}</button>
        </div>
      </section>
      <div className="row">
        {lesson && <button onClick={() => start({ mode: 'learn', id: lesson })}>{tr('ui.opLearn')}</button>}
        <button onClick={() => start({ mode: 'free', fen, side })}>{tr('ui.opPlay')}</button>
      </div>
    </Page>
  );
}

const byGames = (tree: Tree | null) => (a: Opening, b: Opening) =>
  (tree ? gamesAt(tree, b.moves) - gamesAt(tree, a.moves) : 0) || a.moves.length - b.moves.length;

export function Openings() {
  const { tr, s } = useApp();
  const [level, setLevel] = useState<Level>(() => levelFor(s.rating.value));
  const [tree, setTree] = useState<Tree | null>(null);
  const [fams, setFams] = useState<Family[] | null>(null);
  const [q, setQ] = useState('');
  const [res, setRes] = useState<{ results: Opening[]; total: number }>({ results: [], total: 0 });
  const [fam, setFam] = useState<Family | null>(null);
  const [pick, setPick] = useState<Opening | null>(null);

  useEffect(() => { let live = true; void families().then(f => live && setFams(f)); return () => { live = false; }; }, []);
  useEffect(() => {
    let live = true;
    setTree(null);
    loadExplorer(level).then(t => live && setTree(t), () => {});
    return () => { live = false; };
  }, [level]);
  useEffect(() => {
    let live = true;
    const h = setTimeout(() => { void searchOpenings(q).then(r => live && setRes(r)); }, 150);
    return () => { live = false; clearTimeout(h); };
  }, [q]);

  const popular = useMemo(() => tree && fams ? fams.map(f => ({ f, g: gamesAt(tree, f.lines[0]!.moves) })).filter(x => x.g > 0)
    .sort((a, b) => b.g - a.g).slice(0, 8).map(x => x.f) : [], [tree, fams]);

  if (pick) return <OpeningView key={pick.eco + pick.name} pick={pick} tree={tree} level={level} setLevel={setLevel} back={() => setPick(null)} />;
  const famRow = (f: Family) => (
    <li key={f.name}><button lang="en" onClick={() => setFam(f)}>{f.name}<small>{tr('ui.opLines', { n: f.lines.length })}</small></button></li>
  );
  if (fam) {
    const lines = [...fam.lines].sort(byGames(tree));
    return (
      <Page here="openings" onBack={() => setFam(null)}>
        <h1 lang="en">{fam.name}</h1>
        <LevelPick level={level} set={setLevel} />
        <ul className="list">
          {lines.map(o => <li key={o.eco + o.name + o.moves.length}><button lang="en" onClick={() => setPick(o)}>{o.name}<small>{o.eco}</small></button></li>)}
        </ul>
      </Page>
    );
  }
  return (
    <Page here="openings">
      <h1>{tr('ui.op')}</h1>
      <p>{tr('ui.opN')}</p>
      <label htmlFor="opq">{tr('ui.opSearch')}</label>
      <input id="opq" type="search" value={q} placeholder={tr('ui.opPlaceholder')} autoComplete="off" lang="en" onChange={e => setQ(e.target.value)} />
      <div aria-live="polite">
        {q.trim() && !res.total && <p>{tr('ui.opNone')}</p>}
        {res.total > res.results.length && <p className="note">{tr('ui.opMore', { n: res.results.length })}</p>}
      </div>
      {q.trim() ? (
        <ul className="list">
          {res.results.map(o => (
            <li key={o.eco + o.name + o.moves.length}>
              <button lang="en" onClick={() => setPick(o)}>{o.name}<small>{o.eco} · {o.moves.length}</small></button>
            </li>
          ))}
        </ul>
      ) : !fams ? <p>{tr('ui.opLoading')}</p> : <>
        <LevelPick level={level} set={setLevel} />
        {!!popular.length && <>
          <h2 id="op-pop">{tr('ui.opPopular')}</h2>
          <ul className="list" aria-labelledby="op-pop">{popular.map(famRow)}</ul>
        </>}
        <h2 id="op-all">{tr('ui.opAll')}</h2>
        <ul className="list" aria-labelledby="op-all">{fams.map(famRow)}</ul>
      </>}
    </Page>
  );
}
