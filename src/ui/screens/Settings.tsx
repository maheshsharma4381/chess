import { Capacitor } from '@capacitor/core';
import { useEffect, useState, type ReactNode } from 'react';
import type { AppState, PieceSet, Wood } from '../../core/types.ts';
import { raw } from '../../content/i18n/index.ts';
import { useApp } from '../ctx.tsx';
import { Page, Seg } from '../bits.tsx';
import { LangButtons, useTestVoice } from './Welcome.tsx';
import { loadMoreSets } from '../pieceSets.ts';

const WOODS: Wood[] = ['walnut', 'blue', 'green', 'dark', 'marble', 'purple', 'pink', 'night'];
const SETS: PieceSet[] = ['matte', 'chessnut', 'fantasy', 'celtic', 'spatial', 'rhosgfx', 'cburnett'];

function Row({ title, id, note, children }: { title: string; id: string; note?: string; children: ReactNode }) {
  return <section className="set" aria-labelledby={id}><h2 id={id}>{title}</h2>{children}{note && <p>{note}</p>}</section>;
}

export function Settings() {
  const { s, lang, tr, update, voice, voiceOk, go, erase } = useApp();
  const [asking, setAsking] = useState(false);
  const [names, setNames] = useState<string[]>([]);
  const test = useTestVoice();
  // The swatches show every piece set.
  useEffect(() => { void loadMoreSets(); }, []);
  useEffect(() => { let live = true; void voice.voices(lang).then(v => live && setNames(v)); return () => { live = false; }; }, [voice, lang]);

  // A plain function, not a component: a component made inside render would remount and lose focus on every click.
  const seg = <K extends keyof AppState>(k: K, vals: AppState[K][], labels: string[], label: string) =>
    <Seg value={s[k]} values={vals} labels={labels} label={label} onPick={v => update(x => { x[k] = v; })} />;
  const swatch = <K extends 'wood' | 'set'>(k: K, vals: AppState[K][], label: (v: AppState[K]) => string) => (
    <div className="look" role="group" aria-label={tr(k === 'wood' ? 'ui.wood' : 'ui.sets')}>
      {vals.map(v => (
        <button key={v} aria-pressed={s[k] === v} onClick={() => update(x => { x[k] = v; })}>
          <span className="sw" data-wood={k === 'wood' ? v : undefined} data-set={k === 'set' ? v : undefined} aria-hidden="true">
            <b><i className="wk" /></b><b className="d"><i className="wn" /></b><b className="d"><i className="bn" /></b><b><i className="bk" /></b>
          </span>
          {label(v)}
        </button>
      ))}
    </div>
  );
  const yes = raw<string[]>(lang, 'ui.yes');

  return (
    <Page here="prefs">
      <h1>{tr('ui.prefs')}</h1>
      <Row title={tr('ui.lang')} id="s-lang"><LangButtons /></Row>
      <Row title={tr('ui.str')} id="s-str">{seg("level", [0, 1, 2, 3], raw(lang, 'ui.strs'), tr('ui.str'))}</Row>
      <Row title={tr('ui.amt')} id="s-amt">{seg("talk", ['less', 'normal'], raw(lang, 'ui.amts'), tr('ui.amt'))}</Row>
      <Row title={tr('ui.vc')} id="s-vc" note={voiceOk ? tr('ui.vcHelp') : tr('ui.vcNone') + ' ' + tr('ui.vcHelp')}>
        <label className="sr" htmlFor="voice">{tr('ui.vc')}</label>
        <select id="voice" value={s.voiceName} onChange={e => { const v = e.target.value; update(x => { x.voiceName = v; }); if (v) voice.choose(v); }} disabled={!names.length}>
          <option value="">{tr('ui.vcAuto')}</option>
          {names.map(n => <option key={n} value={n}>{n}</option>)}
        </select>
      </Row>
      <Row title={tr('ui.rate')} id="s-rate">
        {seg("rate", [0.8, 1, 1.2], raw(lang, 'ui.rates'), tr('ui.rate'))}
        <button onClick={test}>{tr('ui.hear')}</button>
      </Row>
      <Row title={tr('ui.adapt')} id="s-adapt" note={tr('ui.adaptN')}>{seg("adapt", [false, true], yes, tr('ui.adapt'))}</Row>
      <Row title={tr('ui.theme.t')} id="s-theme"><Seg value={s.theme ?? 'dark'} values={['dark', 'light'] as const} labels={raw(lang, 'ui.theme.opts')} label={tr('ui.theme.t')} onPick={v => update(x => { x.theme = v; })} /></Row>
      <Row title={tr('ui.wood')} id="s-wood">{swatch('wood', WOODS, v => tr('ui.woods.' + v))}</Row>
      <Row title={tr('ui.sets')} id="s-sets">{swatch('set', SETS, v => tr('ui.setn.' + v))}</Row>
      <Row title={tr('ui.boardView')} id="s-board">{seg("board3d", [true, false], raw(lang, 'ui.boardViews'), tr('ui.boardView'))}</Row>
      <Row title={tr('ui.sounds')} id="s-sounds">{seg("sounds", [false, true], yes, tr('ui.sounds'))}</Row>
      <Row title={tr('ui.lic')} id="s-lic" note={tr('ui.licN')}><button onClick={() => go('licences')}>{tr('ui.open')}</button></Row>
      <Row title={tr('ui.priv')} id="s-priv" note={tr('ui.privN')}><button onClick={() => go('privacy')}>{tr('ui.open')}</button></Row>
      {/* The APK cannot receive card links, so the class lives only on the web. */}
      {!Capacitor.isNativePlatform() && <Row title={tr('ui.klass.forCoach')} id="s-class" note={tr('ui.klass.forCoachN')}><button onClick={() => { location.hash = 'class'; }}>{tr('ui.open')}</button></Row>}
      <Row title={tr('ui.reset')} id="s-reset">
        <p role={asking ? 'alert' : undefined}>{asking ? tr('ui.resetQ') : tr('ui.local')}</p>
        <div className="row">
          {asking ? <><button className="red" onClick={() => void erase()}>{tr('ui.resetY')}</button><button onClick={() => setAsking(false)}>{tr('ui.no')}</button></>
            : <button onClick={() => setAsking(true)}>{tr('ui.reset')}</button>}
        </div>
      </Row>
    </Page>
  );
}
