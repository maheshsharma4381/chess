// The terms, opened from the words in the tick or on their own: a sheet that can be read to the end and closed.
import { useRef } from 'react';
import { createPortal } from 'react-dom';
import { raw } from '../../content/i18n/index.ts';
import { useApp } from '../ctx.tsx';
import { friendGame } from '../../cloud/load.ts';

export function Terms() {
  const { tr, lang } = useApp();
  const box = useRef<HTMLDialogElement>(null);
  return <>
    <button type="button" className="link" onClick={e => { e.preventDefault(); box.current?.showModal(); }}>{tr('ui.account.what')}</button>
    {/* Outside the tick's label, or the whole text would be read as the name of the tick. */}
    {createPortal(<dialog ref={box} className="terms" aria-labelledby="terms-h" onClick={e => { e.stopPropagation(); if (e.target === box.current) box.current?.close(); }} onKeyDown={e => e.stopPropagation()}>
      <div>
        <h2 id="terms-h">{tr('ui.account.what')}</h2>
        <ul>{raw<string[]>(lang, 'ui.account.whatList').map((x, k) => <li key={k}>{x}</li>)}{friendGame() && <li>{tr('ui.friendLive.terms')}</li>}</ul>
        <button type="button" className="main" onClick={() => box.current?.close()}>{tr('ui.account.whatClose')}</button>
      </div>
    </dialog>, document.body)}
  </>;
}
