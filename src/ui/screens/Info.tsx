import licences from '../../content/licences.json' with { type: 'json' };
import { raw } from '../../content/i18n/index.ts';
import { useApp } from '../ctx.tsx';
import { Page } from '../bits.tsx';

export function Licences() {
  const { lang, tr, go } = useApp();
  const cols = raw<string[]>(lang, 'ui.licCols');
  return (
    <Page>
      <h1>{tr('ui.licTitle')}</h1>
      <p>{tr('ui.licIntro')}</p>
      <div style={{ overflowX: 'auto' }}>
        <table>
          <thead><tr>{cols.map(c => <th key={c} scope="col">{c}</th>)}</tr></thead>
          <tbody>{(licences as string[][]).map(([part, lic, src]) => (
            <tr key={part}><td>{part}</td><td>{lic}</td><td><a href={src} target="_blank" rel="noopener noreferrer">{src!.replace(/^https:\/\//, '')}</a></td></tr>
          ))}</tbody>
        </table>
      </div>
      <p><a href="licences.txt" target="_blank" rel="noopener">licences.txt</a></p>
      <div className="row"><button onClick={() => go('prefs')}>{tr('ui.back')}</button></div>
    </Page>
  );
}

export function Privacy() {
  const { lang, tr, go } = useApp();
  return (
    <Page>
      <h1>{tr('ui.privTitle')}</h1>
      {raw<string[]>(lang, 'ui.privText').map((x, i) => <p key={i}>{x}</p>)}
      <div className="row"><button onClick={() => go('prefs')}>{tr('ui.back')}</button></div>
    </Page>
  );
}
