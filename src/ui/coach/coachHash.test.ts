import { expect, it } from 'vitest';
import { buildCard, encodeCard } from '../../core/card.ts';
import { fresh } from '../../core/srs.ts';
import { coachHash } from './coachHash.ts';

it('reads the coach addresses and nothing else', () => {
  const c = { ...buildCard(fresh(), 'Student1', 20000), act: 3 };
  expect(coachHash('#class')).toEqual({ kind: 'class' });
  expect(coachHash('#student=abcdEFGH')).toEqual({ kind: 'student', id: 'abcdEFGH' });
  expect(coachHash('#card=' + encodeCard(c))).toEqual({ kind: 'card', card: c });
  expect(coachHash('#card=junk')).toEqual({ kind: 'card', card: null });
  expect(coachHash('#home')).toBeNull();
  expect(coachHash('#board')).toBeNull();
  expect(coachHash('')).toBeNull();
});
