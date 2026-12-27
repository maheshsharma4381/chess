// Shown in place of a screen whose code could not be loaded (offline on the web).
import { useApp } from '../ctx.tsx';
import { Page } from '../bits.tsx';

export function Offline() {
  const { tr, go, route } = useApp();
  return (
    <Page here={route}>
      <h1>{tr('ui.klass2.menuTitle')}</h1>
      <p role="alert">{tr('ui.klass2.fail')}</p>
      <div className="row"><button className="main" onClick={() => go('home')}>{tr('ui.home')}</button></div>
    </Page>
  );
}
