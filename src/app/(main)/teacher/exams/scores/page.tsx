import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getUserSession } from '@/lib/aws/auth-utils';
import { UnitExamRepository } from '@/lib/aws/repositories/unit-exam.repository';
import { KEYBOARDING_EXAM_ID, KEYBOARDING_EXAM_META } from '@/domains/unit-exams/keyboarding-exam';
import {
  SCRATCH_EXAM_ID,
  SCRATCH_EXAM_META,
  computeScratchTotalGrade,
  scoreScratchExam,
} from '@/domains/unit-exams/scratch-exam';
import { computeTotalGrade, scoreKeyboardingExam } from '@/domains/unit-exams/grading';
import {
  SMART_HOME_EXAM_ID,
  SMART_HOME_EXAM_META,
  type SmartHomeAttempt,
} from '@/domains/unit-exams/smart-home-exam';
import { computeSmartHomeGrade } from '@/domains/unit-exams/smart-home-grading';
import type { UnitExamId } from '@/domains/unit-exams/types';
import type { ScratchAttempt } from '@/app/(main)/exams/actions';
import TeacherExamNav from '../TeacherExamNav';
import styles from '../teacher-exams.module.css';

interface FinalScoreRow {
  studentId: string;
  studentName: string;
  studentEmail?: string;
  status: string;
  graded: boolean;
  scoreLabel: string;
  overridden: boolean;
  note?: string;
}

function averageLabel(scores: number[], max: number): string {
  if (!scores.length) return '—';
  const avg = scores.reduce((sum, v) => sum + v, 0) / scores.length;
  return `${Math.round(avg * 10) / 10} / ${max}`;
}

function Row({ row, examId }: { row: FinalScoreRow; examId: UnitExamId }) {
  return (
    <tr>
      <td>
        <strong>{row.studentName}</strong>
        {row.studentEmail && (
          <div style={{ fontSize: '0.75rem', color: 'var(--ink-3)' }}>{row.studentEmail}</div>
        )}
      </td>
      <td>
        <span
          className={`${styles.badge} ${
            row.status === 'submitted'
              ? row.graded
                ? styles.badgeGraded
                : styles.badgeSubmitted
              : styles.badgeProgress
          }`}
        >
          {row.status === 'submitted' ? (row.graded ? 'Graded' : 'Submitted') : 'In progress'}
        </span>
      </td>
      <td>
        {row.scoreLabel}
        {row.overridden && <span className={styles.overrideBadge}>override</span>}
      </td>
      <td>{row.note || '—'}</td>
      <td>
        <Link className="btn btn-secondary" href={`/teacher/exams/${row.studentId}?exam=${examId}`}>
          {row.status === 'submitted' ? 'Review & Grade' : 'Inspect'}
        </Link>
      </td>
    </tr>
  );
}

function ExamSection({
  title,
  examId,
  rows,
  average,
}: {
  title: string;
  examId: UnitExamId;
  rows: FinalScoreRow[];
  average: string;
}) {
  return (
    <section className={styles.tableWrap}>
      <h2 className={styles.panelTitle}>
        {title} &mdash; Class Average: {average}
      </h2>
      {rows.length === 0 ? (
        <p style={{ padding: '1rem', color: 'var(--ink-2)' }}>
          No students have unlocked this exam yet.
        </p>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Student</th>
              <th>Status</th>
              <th>Final Score</th>
              <th>Override Note</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <Row key={row.studentId} row={row} examId={examId} />
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

export default async function AllFinalScoresPage() {
  const user = await getUserSession();
  if (!user) redirect('/login');
  if (user.role !== 'teacher' && user.role !== 'admin') redirect('/dashboard');

  const [keyboardingAttempts, scratchAttempts, smartHomeAttempts] = await Promise.all([
    UnitExamRepository.listExamAttempts(KEYBOARDING_EXAM_ID),
    UnitExamRepository.listExamAttempts<ScratchAttempt>(SCRATCH_EXAM_ID),
    UnitExamRepository.listExamAttempts<SmartHomeAttempt>(SMART_HOME_EXAM_ID),
  ]);

  const keyboardingRows: FinalScoreRow[] = keyboardingAttempts.map((a) => {
    const auto = a.autoScore ?? scoreKeyboardingExam(a.answers);
    const grade = computeTotalGrade(auto, a.teacherGrades);
    const overrides = a.teacherGrades?.overrides;
    return {
      studentId: a.studentId,
      studentName: a.studentName,
      studentEmail: a.studentEmail,
      status: a.status,
      graded: grade.manualComplete,
      scoreLabel: a.status === 'submitted' ? `${grade.total} / ${grade.maxTotal}` : '—',
      overridden: Boolean(overrides),
      note: overrides?.note,
    };
  });

  const scratchRows: FinalScoreRow[] = scratchAttempts.map((a) => {
    const auto = a.autoScore ?? scoreScratchExam(a.answers);
    const grade = computeScratchTotalGrade(auto, a.teacherGrades);
    const overrides = a.teacherGrades?.overrides;
    return {
      studentId: a.studentId,
      studentName: a.studentName,
      studentEmail: a.studentEmail,
      status: a.status,
      graded: grade.manualComplete,
      scoreLabel: a.status === 'submitted' ? `${grade.total} / ${grade.maxTotal}` : '—',
      overridden: Boolean(overrides),
      note: overrides?.note,
    };
  });

  const smartHomeRows: FinalScoreRow[] = smartHomeAttempts.map((a) => {
    const grade = computeSmartHomeGrade(a.teacherGrades, a.answers);
    const overrides = a.teacherGrades?.overrides;
    return {
      studentId: a.studentId,
      studentName: a.studentName,
      studentEmail: a.studentEmail,
      status: a.status,
      graded: grade.manualComplete,
      scoreLabel: a.status === 'submitted' ? `${grade.total} / ${grade.maxTotal}` : '—',
      overridden: Boolean(overrides),
      note: overrides?.note,
    };
  });

  const keyboardingScores = keyboardingAttempts
    .filter((a) => a.status === 'submitted')
    .map(
      (a) =>
        computeTotalGrade(a.autoScore ?? scoreKeyboardingExam(a.answers), a.teacherGrades).total,
    );
  const scratchScores = scratchAttempts
    .filter((a) => a.status === 'submitted')
    .map(
      (a) =>
        computeScratchTotalGrade(a.autoScore ?? scoreScratchExam(a.answers), a.teacherGrades).total,
    );
  const smartHomeScores = smartHomeAttempts
    .filter((a) => a.status === 'submitted')
    .map((a) => computeSmartHomeGrade(a.teacherGrades, a.answers).total);

  const submittedTotal = keyboardingScores.length + scratchScores.length + smartHomeScores.length;

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.kicker}>Teacher Exam Console</p>
          <h1 className={styles.title}>All Final Scores</h1>
          <p className={styles.subtitle}>
            Every student&apos;s final score across every exam, including any question or whole-exam
            overrides. Open a student to grade or change an override.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <Link className="btn btn-secondary" href="/teacher">
            &larr; Teacher Dashboard
          </Link>
        </div>
      </header>

      <TeacherExamNav active="all-scores" />

      <section className={styles.summaryRow}>
        <div className={styles.summaryCard}>
          <div className={styles.summaryLabel}>{KEYBOARDING_EXAM_META.title}</div>
          <div className={styles.summaryValue}>{averageLabel(keyboardingScores, 78)} avg</div>
        </div>
        <div className={styles.summaryCard}>
          <div className={styles.summaryLabel}>{SCRATCH_EXAM_META.title}</div>
          <div className={styles.summaryValue}>{averageLabel(scratchScores, 50)} avg</div>
        </div>
        <div className={styles.summaryCard}>
          <div className={styles.summaryLabel}>{SMART_HOME_EXAM_META.title}</div>
          <div className={styles.summaryValue}>
            {averageLabel(
              smartHomeScores,
              SMART_HOME_EXAM_META.totalMarks + SMART_HOME_EXAM_META.maxBonus,
            )}{' '}
            avg
          </div>
        </div>
        <div className={styles.summaryCard}>
          <div className={styles.summaryLabel}>Final Scores Recorded</div>
          <div className={styles.summaryValue}>{submittedTotal}</div>
        </div>
      </section>

      <ExamSection
        title={KEYBOARDING_EXAM_META.title}
        examId={KEYBOARDING_EXAM_ID}
        rows={keyboardingRows}
        average={averageLabel(keyboardingScores, 78)}
      />
      <ExamSection
        title={SCRATCH_EXAM_META.title}
        examId={SCRATCH_EXAM_ID}
        rows={scratchRows}
        average={averageLabel(scratchScores, 50)}
      />
      <ExamSection
        title={SMART_HOME_EXAM_META.title}
        examId={SMART_HOME_EXAM_ID}
        rows={smartHomeRows}
        average={averageLabel(
          smartHomeScores,
          SMART_HOME_EXAM_META.totalMarks + SMART_HOME_EXAM_META.maxBonus,
        )}
      />
    </main>
  );
}
