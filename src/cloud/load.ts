// Loads the server client lazily, so the first web load does not carry it (spec 2026-12-27 login and coach, section 2).
// No URL or key in the build (CI, forks): null, and the account card stays hidden.
import type { Cloud } from './Cloud.ts';

let once: Promise<Cloud | null> | null = null;

export function loadCloud(): Promise<Cloud | null> {
  return once ??= (async () => {
    // e2e turns the fake on, the same way it fakes the voice.
    if (globalThis.localStorage?.getItem('cloud-fake') === '1') return (await import('./fake.ts')).fakeCloud();
    const url = import.meta.env.VITE_SUPABASE_URL as string | undefined, key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
    if (url && key) return (await import('./supabase.ts')).supabaseCloud(url, key);
    return null;
  })().catch(() => null);
}
