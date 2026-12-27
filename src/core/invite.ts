// Class invites (spec 2026-12-27 login and coach, section 5): a WhatsApp message with a link ending in #join=CODE.
import type { Lang } from './types.ts';
import { t } from '../content/i18n/index.ts';

/** The code from '#join=CODE', or a typed code: five letters from the class-code alphabet, or null. */
export function joinCode(s: string): string | null {
  const c = s.trim().replace(/^#join=/i, '').toUpperCase();
  return /^[A-HJ-NP-Z2-9]{5}$/.test(c) ? c : null;
}

export const inviteLink = (url: string, code: string): string => `${url}#join=${code}`;
export const inviteText = (lang: Lang, url: string, code: string): string => t(lang, 'ui.klass2.inviteText', { link: inviteLink(url, code) });
export const waLink = (text: string): string => 'https://wa.me/?text=' + encodeURIComponent(text);
