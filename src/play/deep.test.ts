// Lines that start from a position, and a stage's test, on the real session with an engine that is never needed.
import { expect, test } from 'vitest';
import { Session, type Result } from './session.ts';
import { fresh } from '../core/srs.ts';
import { LESSONS } from '../core/lessons.ts';
import { linePositions } from '../core/klass.ts';
import type { AppState } from '../core/types.ts';

function setup(state: AppState = fresh()) {
  const said: string[] = [], results: Result[] = [];
  state.lang = 'en';
  const s = new Session({
    engine: { analyse: async () => [], stop() {} }, state, save() {}, changed() {}, speak: async x => { said.push(x); }, stopSpeech() {},
    done: r => results.push(r), leave() {}, wait: async () => {}, random: () => 0, setTimer: () => () => {}
  });
  return { s, said, results, state };
}
const settle = () => new Promise(r => setTimeout(r, 5));

test.each(['greekgift', 'philidor', 'windmill', 'nimzo'])('%s: every move has its own words, and the line ends the lesson', async id => {
  const { s, said, results } = setup(), L = LESSONS[id]!;
  void s.begin({ mode: 'learn', id });
  await settle();
  const steps = L.text.en.steps;
  for (let i = 0; i < steps.length; i++) {
    expect(said.join(' '), `step ${i}`).toContain(steps[i]!.split('. ')[0]!);
    expect(s.goalProgress).toMatchObject({ done: i, total: steps.length });
    const [from, to] = s.arrow!;
    void s.play(from!, to!);
    await settle();
  }
  expect(results).toMatchObject([{ kind: 'lesson', id, stars: 3 }]);
});

test("a stage's test: the result carries it, and a wrong move goes to My mistakes", async () => {
  const { s, results, state } = setup(), list = linePositions(LESSONS.italian!).slice(0, 2);
  void s.begin({ mode: 'test', test: list, exam: { n: 3, lessons: ['italian', 'italian'] } });
  await settle();
  void s.play('a2', 'a3'); await settle();
  s.skip(); await settle();
  expect(results).toEqual([{ kind: 'test', right: [false, false], exam: { n: 3, lessons: ['italian', 'italian'], ids: list.map(p => p.id) } }]);
  expect(state.slips).toHaveLength(1);
});

test('a habit of playing fast is what the coach reminds of as a game starts', async () => {
  const st = fresh();
  st.games = [{ id: 'g', date: 1, pgn: '', side: 'w', opp: 1, result: 'b', attempts: [], thoughts: { 0: 'hurry', 2: 'hurry', 4: 'hurry', 6: 'missed' } }];
  const { s, said } = setup(st);
  void s.begin({ mode: 'free' }); await settle();
  expect(said.join(' ')).toContain('wait two moments');
});
