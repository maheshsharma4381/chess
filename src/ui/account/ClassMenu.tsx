// "कोच या क्लास?" (spec 2026-12-27 login and coach, section 2): the only door to classes, out of the way of everyone else.
import { useApp, type Route } from '../ctx.tsx';
import { Page } from '../bits.tsx';
import { AFTER_LOGIN, JOIN, useCloud } from './useCloud.ts';

export function ClassMenu() {
  const { tr, go } = useApp();
  const { account } = useCloud();
  const need = (r: Route) => { if (account) go(r); else { sessionStorage.setItem(AFTER_LOGIN, r); go('login'); } };
  return (
    <Page here="class-menu">
      <h1>{tr('ui.klass2.menuTitle')}</h1>
      <section className="card k2-door" aria-labelledby="k2-have">
        <h2 id="k2-have">{tr('ui.klass2.haveCoach')}</h2>
        <button className="main" onClick={() => { sessionStorage.removeItem(JOIN); go('join'); }}>{tr('ui.klass2.enterCode')}</button>
      </section>
      <section className="card k2-door" aria-labelledby="k2-coach">
        <h2 id="k2-coach">{tr('ui.klass2.iAmCoach')}</h2>
        <button className="main" onClick={() => need('class-new')}>{tr('ui.klass2.makeClass')}</button>
      </section>
      <p className="k2-none">{tr('ui.klass2.noCoach')}</p>
    </Page>
  );
}
