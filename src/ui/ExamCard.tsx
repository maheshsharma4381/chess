// The coach's offer of a stage's test, on Home and in the stage on Learn (spec 2027-01-01 good coach).
import { EXAM_N, EXAM_PASS } from '../core/exam.ts';
import { useApp } from './ctx.tsx';
import { useExam } from './useExam.ts';

export function ExamCard({ n }: { n: number }) {
  const { s, tr } = useApp();
  const { open, busy, missing } = useExam();
  const last = s.exams?.[n];
  return (
    <section className="hw exam" aria-label={tr('ui.exam.title', { n })}>
      <div>
        <p>{last ? tr('ui.exam.again', { n, best: last.best, need: EXAM_PASS }) : tr('ui.exam.offer', { n })}</p>
        <small>{tr('ui.exam.what', { total: EXAM_N })}</small>
      </div>
      <button onClick={() => void open(n)} aria-busy={busy} disabled={busy}>{tr(last ? 'ui.exam.retry' : 'ui.exam.go')}</button>
      {missing && <p role="alert">{tr('ui.exam.offline')}</p>}
    </section>
  );
}
