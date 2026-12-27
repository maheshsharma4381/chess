import { describe, expect, it } from 'vitest';
import { inviteText, joinCode, waLink } from './invite.ts';

describe('class invites', () => {
  it('reads a join code from the address, upper-cased, only from the code alphabet', () => {
    expect(joinCode('#join=kx7p2')).toBe('KX7P2');
    expect(joinCode('#join=KX7P0')).toBeNull();
    expect(joinCode('#join=KX7P')).toBeNull();
    expect(joinCode('#class')).toBeNull();
    expect(joinCode(' kx7p2 ')).toBe('KX7P2');
  });
  it('the invite message ends with the link', () => {
    const t = inviteText('hi', 'https://x.test/chess/', 'KX7P2');
    expect(t.startsWith('नमस्ते! मेरी चेस क्लास से जुड़िए।')).toBe(true);
    expect(t.endsWith('https://x.test/chess/#join=KX7P2')).toBe(true);
    expect(waLink('a b')).toBe('https://wa.me/?text=a%20b');
  });
});
