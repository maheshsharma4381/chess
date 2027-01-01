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

/** A way in that needs the server set up first, so the build turns it on with its flag ('1'); the e2e fake has it unless
 * told not to (`cloud-fake-no<way>`). */
const PROTO = import.meta.env?.VITE_PROTO === '1';
function wayOn(way: 'email' | 'google' | 'reset' | 'friend', store: Pick<Storage, 'getItem'> | undefined, flag: string | undefined): boolean {
  if (PROTO) return way !== 'email';
  if (store?.getItem('cloud-fake') === '1') return store.getItem('cloud-fake-no' + way) !== '1';
  return flag === '1';
}
/** Login by email code needs a mailer on the server (owner setup step 4): VITE_EMAIL_LOGIN=1. */
export const emailOn = (store: Pick<Storage, 'getItem'> | undefined, flag: string | undefined) => wayOn('email', store, flag);
/** Google login needs the Google provider on the server (owner setup step 1): VITE_GOOGLE_LOGIN=1. */
export const googleOn = (store: Pick<Storage, 'getItem'> | undefined, flag: string | undefined) => wayOn('google', store, flag);
/** A new password by email needs the mailer and its template (owner setup step 4): VITE_PASSWORD_RESET=1. */
export const resetOn = (store: Pick<Storage, 'getItem'> | undefined, flag: string | undefined) => wayOn('reset', store, flag);
/** A live game with a friend needs supabase/migrations/0005_friend_games.sql on the server first: VITE_FRIEND_GAME=1. */
export const friendOn = (store: Pick<Storage, 'getItem'> | undefined, flag: string | undefined) => wayOn('friend', store, flag);

export const friendGame = () => friendOn(globalThis.localStorage, import.meta.env.VITE_FRIEND_GAME as string | undefined) && hasServer();
export const passwordReset = () => resetOn(globalThis.localStorage, import.meta.env.VITE_PASSWORD_RESET as string | undefined);
export const emailLogin = () => emailOn(globalThis.localStorage, import.meta.env.VITE_EMAIL_LOGIN as string | undefined);
export const googleLogin = () => googleOn(globalThis.localStorage, import.meta.env.VITE_GOOGLE_LOGIN as string | undefined);

const server = () => ({ url: import.meta.env.VITE_SUPABASE_URL as string | undefined, key: import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined });
/** Known at once, before the client has loaded: whether this build has a server (or the e2e fake) to load. */
export const hasServer = (): boolean => PROTO || globalThis.localStorage?.getItem('cloud-fake') === '1' || !!(server().url && server().key);

export const loadCloud = makeLoader(async () => {
  if (PROTO) return (await import('./fake.ts')).fakeCloud((await import('../proto/store.ts')).protoStore);
  // e2e turns the fake on, the same way it fakes the voice.
  if (globalThis.localStorage?.getItem('cloud-fake') === '1') return (await import('./fake.ts')).fakeCloud();
  const { url, key } = server();
  if (url && key) return (await import('./supabase.ts')).supabaseCloud(url, key);
  return null;
});
