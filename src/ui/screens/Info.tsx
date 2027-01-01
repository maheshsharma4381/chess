import licences from '../../content/licences.json' with { type: 'json' };
import { raw } from '../../content/i18n/index.ts';
import { useApp } from '../ctx.tsx';
import { Page } from '../bits.tsx';
import { friendGame } from '../../cloud/load.ts';

export function Licences() {
  const { lang, tr } = useApp();
  const cols = raw<string[]>(lang, 'ui.licCols');
  return (
    <Page here="licences">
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
    </Page>
  );
}

export function Privacy() {
  const { lang, tr } = useApp();
  return (
    <Page here="privacy">
      <h1>{tr('ui.privTitle')}</h1>
      {raw<string[]>(lang, 'ui.privText').map((x, i) => <p key={i}>{x}</p>)}
      {friendGame() && <p>{tr('ui.friendLive.priv')}</p>}
    </Page>
  );
}
