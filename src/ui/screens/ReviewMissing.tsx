// Shown in place of the game review when its code could not be loaded.
import { useEffect } from 'react';
import { useApp } from '../ctx.tsx';
import { Page } from '../bits.tsx';

export function ReviewMissing() {
  const { tr, go } = useApp();
  // It arrives late, after App has looked for the heading to focus.
  useEffect(() => { const h = document.querySelector<HTMLElement>('#main h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }, []);
  return (
    <Page here="review">
      <h1>{tr('ui.review')}</h1>
      <p role="alert">{tr('review.failed')}</p>
      <div className="row"><button className="main" onClick={() => go('home')}>{tr('ui.home')}</button></div>
    </Page>
  );
}
