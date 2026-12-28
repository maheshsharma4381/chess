// Shown in place of the openings page when its code could not be loaded (offline on a first visit).
import { useApp } from '../ctx.tsx';
import { Page } from '../bits.tsx';

export function OpeningsMissing() {
  const { tr, go } = useApp();
  return (
    <Page here="openings">
      <h1>{tr('ui.op')}</h1>
      <p role="alert">{tr('ui.opFailed')}</p>
      <div className="row"><button className="main" onClick={() => go('learn')}>{tr('ui.back')}</button></div>
    </Page>
  );
}
