// The default matte pieces ship with the first screen; the six other sets (about 250 KB) load on demand:
// when the learner has chosen one, or when Settings shows them all (PRD 13 "Size").
let more: Promise<unknown> | null = null;

/** Load the other piece sets once. A failed load (offline) may be tried again later. */
export function loadMoreSets(): Promise<unknown> {
  more ??= import('./pieces-more.css').catch(() => { more = null; });
  return more;
}

export const needsMoreSets = (set: string): boolean => set !== 'matte';
