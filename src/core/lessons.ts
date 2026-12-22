// Lesson content lives in src/content/lessons.json (PRD 10.1). This module types and indexes it.
import data from '../content/lessons.json' with { type: 'json' };
import type { Lesson, Stage } from './types.ts';

export const STAGES: Stage[] = ['basics', 'opening', 'middlegame', 'endgame'];
export const STAGE_PIECE: Record<Stage, string> = { basics: 'wp', opening: 'wn', middlegame: 'wr', endgame: 'wq' };

const list = data as Lesson[];
export const LESSONS: Record<string, Lesson> = Object.fromEntries(list.map(l => [l.id, l]));
export const LESSON_IDS: string[] = list.map(l => l.id);
export const lessonsIn = (s: Stage): string[] => list.filter(l => l.stage === s).map(l => l.id);
export const lesson = (id: string): Lesson => {
  const l = LESSONS[id];
  if (!l) throw new Error('No lesson ' + id);
  return l;
};
