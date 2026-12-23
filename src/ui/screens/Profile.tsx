import { useState } from 'react';
import type { GamePhase } from '../../core/types.ts';
import { strength, week } from '../../core/srs.ts';
import { raw } from '../../content/i18n/index.ts';
import { useApp } from '../ctx.tsx';
import { Page } from '../bits.tsx';

const PARTS: GamePhase[] = ['opening', 'middlegame', 'endgame'];

/** The week so far, and a message for parents. */
function Report() {
  const { s, lang, tr } = useApp();
  const [copied, setCopied] = useState(false);
  const w = week(s), wd = raw<string[]>(lang, 'ui.wd'), max = Math.max(10, ...w.days.map(x => x.moves));
  const parts = PARTS.map(p => [tr('ui.stages.' + p), strength(s, p)] as const);
  const known = parts.filter(([, v]) => v != null).sort((a, b) => b[1]! - a[1]!);
  const report = tr('ui.report', { active: w.active, lessons: w.lessons, games: w.games, fixed: w.fixed }) +
    (known.length > 1 ? tr('ui.reportPart', { best: known[0]![0], worst: known.at(-1)![0] }) : '');
  const copy = async () => {
    try { await navigator.clipboard.writeText(report); setCopied(true); }
    catch { const el = document.getElementById('rep'); if (el) getSelection()?.selectAllChildren(el); }
  };
  return (
    <>
      <h2>{tr('ui.pt')}</h2>
      <dl>
        {([['act', w.active], ['les', w.lessons], ['gam', w.games], ['fx', w.fixed]] as const).map(([k, n]) => (
          <div key={k}><dt>{tr('ui.' + k)}</dt><dd>{n}</dd></div>
        ))}
      </dl>
      <div className="days" role="img" aria-label={tr('ui.chartLabel') + ': ' + w.days.map(x => x.moves).join(', ')}>
        {w.days.map(x => (
          <div key={x.d} aria-hidden="true"><b style={{ height: `${Math.round(100 * x.moves / max)}%` }} /><span>{wd[(x.d + 4) % 7]}</span></div>
        ))}
      </div>
      <h2>{tr('ui.skill')}</h2>
      <p>{tr('ui.skillN')}</p>
      {parts.map(([name, v]) => (
        <div className="bar" key={name}>
          <span>{name}</span>
          {v == null ? <em>{tr('ui.few')}</em> : <><div role="img" aria-label={`${name}: ${v}%`}><b style={{ width: `${v}%` }} /></div><strong>{v}%</strong></>}
        </div>
      ))}
      <h2>{tr('ui.rep')}</h2>
      <p>{tr('ui.repN')}</p>
      <p id="rep" className="rep">{report}</p>
      <div className="row">
        <button className="main" onClick={() => void copy()} aria-live="polite">{copied ? tr('ui.copied') : tr('ui.copy')}</button>
        <a className="btn" href={'https://wa.me/?text=' + encodeURIComponent(report)} target="_blank" rel="noopener noreferrer">{tr('ui.wa')}</a>
      </div>
    </>
  );
}

export function Profile() {
  const { tr, go } = useApp();
  return (
    <Page here="profile">
      <h1>{tr('ui.tabs.profile')}</h1>
      <Report />
      <div className="row"><button onClick={() => go('prefs')}>{tr('ui.prefs')}</button></div>
    </Page>
  );
}
