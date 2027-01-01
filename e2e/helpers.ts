import { expect, type Page } from '@playwright/test';

/** A fake voice and microphone, so tests can hear what the coach says and "speak" to it. */
export async function fakeVoice(page: Page, { refuse = false } = {}) {
  await page.addInitScript(refuse => {
    const w = window as unknown as Record<string, unknown>;
    w.said = [] as string[]; w.nextHeard = ''; w.listens = 0;
    const voices = [{ name: 'Test Hindi', lang: 'hi-IN', localService: true, default: true, voiceURI: 'hi' }, { name: 'Test English', lang: 'en-IN', localService: true, default: false, voiceURI: 'en' }];
    class U { text: string; onend?: () => void; constructor(t: string) { this.text = t; } }
    w.SpeechSynthesisUtterance = U;
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        getVoices: () => voices,
        speak(u: U) { (w.said as string[]).push(u.text); setTimeout(() => u.onend?.(), 40); },
        cancel() {}, addEventListener() {}, removeEventListener() {}
      }
    });
    class Rec {
      onresult: ((e: unknown) => void) | null = null; onend: (() => void) | null = null; onerror: ((e: { error: string }) => void) | null = null;
      start() {
        (w.listens as number)++;
        // A refused microphone: the browser reports not-allowed, then ends.
        if (refuse) { setTimeout(() => { this.onerror?.({ error: 'not-allowed' }); this.onend?.(); }, 20); return; }
        setTimeout(() => {
          const t = w.nextHeard as string;
          if (t) this.onresult?.({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: t } }] });
          setTimeout(() => this.onend?.(), 30);
        }, 60);
      }
      stop() {} abort() {}
    }
    w.SpeechRecognition = Rec;
  }, refuse);
}

/** No voice and no microphone at all: captions and a text box must take over (PRD 6.3). */
export async function noVoice(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    delete w.speechSynthesis; delete w.SpeechSynthesisUtterance; delete w.SpeechRecognition; delete w.webkitSpeechRecognition;
    Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true });
    Object.defineProperty(window, 'webkitSpeechRecognition', { value: undefined, configurable: true });
  });
}

export const said = (page: Page) => page.evaluate(() => (window as unknown as { said: string[] }).said);
export const lastSaid = async (page: Page) => (await said(page)).at(-1) ?? '';

export async function move(page: Page, from: string, to: string) {
  const a = page.locator(`#board [data-s=${from}]`);
  await expect(a).toBeEnabled();
  await expect.poll(() => page.evaluate(() => document.querySelectorAll('#board .q').length)).toBe(64);
  await page.waitForTimeout(100);
  await a.click();
  await expect(page.locator(`#board [data-s=${to}].to`)).toHaveCount(1, { timeout: 15_000 });
  await page.locator(`#board [data-s=${to}]`).click();
}

export const piece = (page: Page, sq: string, p: string) => expect(page.locator(`#board [data-s=${sq}] i.${p}`)).toHaveCount(1, { timeout: 20_000 });

/** The current profile's saved state. */
export const state = (page: Page, db = 'chess-coach') => page.evaluate(db => new Promise<Record<string, any>>((ok, no) => { // eslint-disable-line @typescript-eslint/no-explicit-any
  const r = indexedDB.open(db, 1);
  r.onsuccess = () => {
    const os = r.result.transaction('kv').objectStore('kv'), p = os.get('profiles');
    p.onsuccess = () => { const q = os.get(`state:${p.result.current}`); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); };
    p.onerror = () => no(p.error);
  };
  r.onerror = () => no(r.error);
}), db);

/** A button in the bottom tab bar. */
export const tab = (page: Page, name: string) => page.locator('nav.tabs').getByRole('button', { name, exact: true });
/** Puzzles live under Play: the Play tab, then its Puzzles tile. */
export async function openPuzzles(page: Page) {
  await tab(page, 'खेलें').click();
  await page.getByRole('button', { name: /^पहेलियाँ/ }).click();
}
export const onTab = (page: Page, name: string) => expect(tab(page, name)).toHaveAttribute('aria-current', 'page');

export async function noOverflow(page: Page) {
  const x = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(x, 'horizontal overflow in px').toBeLessThanOrEqual(0);
}

export function watchErrors(page: Page): string[] {
  const errs: string[] = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  return errs;
}

/** First open by the "I know my level" path: Start (with a server, "without an account"), "I can play", that link, a level card (0 beginner .. 3 expert), then the first lesson. */
export async function onboard(page: Page, level = 0) {
  await page.getByRole('button', { name: /^(बिना खाते के )?शुरू करें$/ }).click();
  await page.getByRole('button', { name: /^नहीं, मुझे खेलना आता है/ }).click();
  await page.getByRole('button', { name: 'मुझे अपना स्तर पता है', exact: true }).click();
  await page.locator('.opts button').nth(level).click();
  await page.getByRole('button', { name: 'पहला सबक शुरू करें', exact: true }).click();
}

/** Give the current profile a name from the Profile tab, the last tab (the welcome no longer asks for one). */
export async function rename(page: Page, name: string) {
  await page.locator('nav.tabs button').last().click();
  await page.getByRole('button', { name: /^(बदलो|Edit)$/ }).click();
  await page.getByLabel(/^(नाम|Name)$/).fill(name);
  await page.locator('form.who button.main').click();
}

/** On the Play tab: start a new coach game, whether or not a saved one is waiting. */
export const freshGame = (page: Page) => page.getByRole('button', { name: /^(गेम शुरू करें|नया गेम)$/ }).click();

/** Go on with the saved coach game, from the Play tab. */
export async function resumeGame(page: Page) {
  await tab(page, 'खेलें').click();
  await page.getByRole('button', { name: 'गेम जारी रखें', exact: true }).click();
}

/** On the Play tab: open the friend panel and start a game on one phone. */
export async function friendGame(page: Page) {
  await page.getByRole('button', { name: /^दोस्त के साथ/ }).click();
  // With a server the tile opens the page of the game by link, which has one phone as its second choice.
  await page.locator('#friend-panel').getByRole('button', { name: 'शुरू करो', exact: true }).or(page.getByRole('button', { name: 'एक ही फ़ोन पर खेलें', exact: true })).click();
}

/** On Learn: go to a stage by its number with the arrows (the page opens at the learner's own stage). */
export async function toStage(page: Page, n: number) {
  const head = page.locator('.stage > header'), at = async () => Number((await head.locator('small').textContent())!.match(/\d+/)![0]);
  for (let now = await at(); now !== n; now = await at()) await head.getByRole('button').nth(now < n ? 1 : 0).click();
}

/** Today's class: its steps, folded away on a phone. */
export const openSteps = async (page: Page) => {
  const d = page.locator('details.inside');
  if (!(await d.evaluate(e => (e as HTMLDetailsElement).open))) await d.locator('summary').click();
};

/** On Profile: open a folded row by its title, if it is not open already. */
export async function openRow(page: Page, name: string | RegExp) {
  const d = page.locator('details', { has: page.locator('summary', { hasText: name }) });
  if (!(await d.evaluate(e => (e as HTMLDetailsElement).open))) await d.locator('summary').click();
}

/** The pretend server (src/cloud/fake.ts) instead of none: login, classes and live data stay in this browser. */
export async function fakeCloud(page: Page) {
  await page.addInitScript(() => { localStorage.setItem('cloud-fake', '1'); });
}

/** This tab is another phone: its own profiles (IndexedDB), but the same pretend server and live channel as the other tabs. */
export async function secondPhone(page: Page, n = '2') {
  await page.addInitScript(n => { sessionStorage.setItem('e2e-phone', n); }, n);
}
