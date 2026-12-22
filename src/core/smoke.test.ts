import { test, expect } from 'vitest';
import { Chess } from 'chess.js';
test('chess.js loads', () => { expect(new Chess().moves().length).toBe(20); });
