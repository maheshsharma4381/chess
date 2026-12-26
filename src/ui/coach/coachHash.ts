// The coach's addresses: '#card=…' (a card from WhatsApp), '#class' and '#student=<id>'. Anything else is the student app.
import { decodeCard, type Card } from '../../core/card.ts';

export type CoachHash = { kind: 'card'; card: Card | null } | { kind: 'class' } | { kind: 'student'; id: string };

export function coachHash(hash: string): CoachHash | null {
  if (hash === '#class') return { kind: 'class' };
  if (hash.startsWith('#student=')) return { kind: 'student', id: hash.slice('#student='.length) };
  if (hash.startsWith('#card=')) return { kind: 'card', card: decodeCard(hash.slice('#card='.length)) };
  return null;
}
