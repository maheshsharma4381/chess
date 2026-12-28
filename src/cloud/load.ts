// Loads the server client lazily, so the first web load does not carry it (spec 2026-12-27 login and coach, section 2).
// No URL or key in the build (CI, forks): null, and the account card stays hidden.
import type { Cloud } from './Cloud.ts';

/** Keeps the answer once there is one; a failed load (the chunk did not download) is dropped, so the next call tries again. */
export function makeLoader(pick: () => Promise<Cloud | null>): () => Promise<Cloud | null> {
  let once: Promise<Cloud | null> | null = null;
  return () => {
    if (once) return once;
    const p: Promise<Cloud | null> = pick().catch(e => { if (once === p) once = null; throw e; });
    return once = p;
  };
}

/** Login by email code needs a mailer set up on the server, so the build turns it on (VITE_EMAIL_LOGIN=1); the e2e fake has it unless told not to. */
export function emailOn(store: Pick<Storage, 'getItem'> | undefined, flag: string | undefined): boolean {
  if (store?.getItem('cloud-fake') === '1') return store.getItem('cloud-fake-noemail') !== '1';
  return flag === '1';
}

export const emailLogin = () => emailOn(globalThis.localStorage, import.meta.env.VITE_EMAIL_LOGIN as string | undefined);

export const loadCloud = makeLoader(async () => {
  // e2e turns the fake on, the same way it fakes the voice.
  if (globalThis.localStorage?.getItem('cloud-fake') === '1') return (await import('./fake.ts')).fakeCloud();
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined, key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (url && key) return (await import('./supabase.ts')).supabaseCloud(url, key);
  return null;
});
