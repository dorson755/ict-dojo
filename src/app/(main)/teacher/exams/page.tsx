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
import type { UnitExamId } from '@/domains/unit-exams/types';
import type { ScratchAttempt } from '@/app/(main)/exams/actions';
import {
  SMART_HOME_EVIDENCE,
  SMART_HOME_EVIDENCE_SECTIONS,
  SMART_HOME_EXAM_ID,
  SMART_HOME_EXAM_META,
  SMART_HOME_PART_MAX,
  SMART_HOME_REQUIRED_EVIDENCE,
  type SmartHomeAttempt,
} from '@/domains/unit-exams/smart-home-exam';
import { computeSmartHomeGrade } from '@/domains/unit-exams/smart-home-grading';
import TeacherExamNav from './TeacherExamNav';
import styles from './teacher-exams.module.css';

function formatDuration(seconds?: number): string {
  if (seconds === undefined) return '—';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}m ${secs}s`;
}

export default async function TeacherExamsPage({
  searchParams,
}: {
  searchParams: Promise<{ exam?: string }>;
}) {
  const user = await getUserSession();
  if (!user) redirect('/login');
  if (user.role !== 'teacher' && user.role !== 'admin') redirect('/dashboard');

  const resolvedParams = await searchParams;
  const activeExam: UnitExamId =
    resolvedParams.exam === SCRATCH_EXAM_ID
      ? SCRATCH_EXAM_ID
      : resolvedParams.exam === SMART_HOME_EXAM_ID
        ? SMART_HOME_EXAM_ID
        : KEYBOARDING_EXAM_ID;

  if (activeExam === SMART_HOME_EXAM_ID) {
    const attempts =
      await UnitExamRepository.listExamAttempts<SmartHomeAttempt>(SMART_HOME_EXAM_ID);
    const submitted = attempts.filter((a) => a.status === 'submitted');
    const graded = submitted.filter(
      (a) => computeSmartHomeGrade(a.teacherGrades, a.answers).manualComplete,
    );

    return (
      <main className={styles.page}>
        <header className={styles.header}>
          <div>
            <p className={styles.kicker}>Teacher Exam Console</p>
            <h1 className={styles.title}>{SMART_HOME_EXAM_META.title}</h1>
            <p className={styles.subtitle}>{SMART_HOME_EXAM_META.subtitle}</p>
          </div>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <Link
              className="btn btn-primary"
              href={`/teacher/exams/export?exam=${SMART_HOME_EXAM_ID}`}
              prefetch={false}
            >
              Export Exam CSV
            </Link>
            <Link className="btn btn-secondary" href="/teacher/exams/scores">
              All Final Scores
            </Link>
            <Link className="btn btn-secondary" href="/teacher">
              &larr; Teacher Dashboard
            </Link>
          </div>
        </header>

        <TeacherExamNav active={SMART_HOME_EXAM_ID} />

        <section className={styles.summaryRow}>
          <div className={styles.summaryCard}>
            <div className={styles.summaryLabel}>Students Started</div>
            <div className={styles.summaryValue}>{attempts.length}</div>
          </div>
          <div className={styles.summaryCard}>
            <div className={styles.summaryLabel}>Submitted</div>
            <div className={styles.summaryValue}>{submitted.length}</div>
          </div>
          <div className={styles.summaryCard}>
            <div className={styles.summaryLabel}>Fully Graded</div>
            <div className={styles.summaryValue}>
              {graded.length} / {submitted.length}
            </div>
          </div>
          <div className={styles.summaryCard}>
            <div className={styles.summaryLabel}>Total Marks</div>
            <div className={styles.summaryValue}>
              {SMART_HOME_EXAM_META.totalMarks} + {SMART_HOME_EXAM_META.maxBonus} bonus
            </div>
          </div>
        </section>

        <section className={styles.tableWrap}>
          {attempts.length === 0 ? (
            <p style={{ padding: '2rem', color: 'var(--ink-2)' }}>
              No students have unlocked the Smart Home Showcase exam yet. Once students enter the
              class password, their progress and screenshots will appear here.
            </p>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Status</th>
                  <th>Time Taken</th>
                  <th>Required Screenshots</th>
                  <th>A (/{SMART_HOME_PART_MAX.A})</th>
                  <th>B (/{SMART_HOME_PART_MAX.B})</th>
                  <th>C (/{SMART_HOME_PART_MAX.C})</th>
                  <th>Bonus</th>
                  <th>Total (/{SMART_HOME_EXAM_META.totalMarks})</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {attempts.map((attempt) => {
                  const grade = computeSmartHomeGrade(attempt.teacherGrades, attempt.answers);
                  const hasGrades = Boolean(attempt.teacherGrades?.gradedAt);
                  const overridden = Boolean(attempt.teacherGrades?.overrides);
                  const requiredCount = SMART_HOME_REQUIRED_EVIDENCE.filter(
                    (s) => attempt.uploads[s],
                  ).length;
                  const optionalSaved = SMART_HOME_EVIDENCE_SECTIONS.filter(
                    (s) => !SMART_HOME_EVIDENCE[s].required && attempt.uploads[s],
                  ).length;
                  return (
                    <tr key={attempt.studentId}>
                      <td>
                        <strong>{attempt.studentName}</strong>
                        {attempt.studentEmail && (
                          <div style={{ fontSize: '0.75rem', color: 'var(--ink-3)' }}>
                            {attempt.studentEmail}
                          </div>
                        )}
                      </td>
                      <td>
                        <span
                          className={`${styles.badge} ${
                            attempt.status === 'submitted'
                              ? grade.manualComplete
                                ? styles.badgeGraded
                                : styles.badgeSubmitted
                              : styles.badgeProgress
                          }`}
                        >
                          {attempt.status === 'submitted'
                            ? grade.manualComplete
                              ? 'Graded'
                              : 'Submitted'
                            : 'In progress'}
                        </span>
                      </td>
                      <td>{formatDuration(attempt.elapsedSeconds)}</td>
                      <td>
                        {requiredCount} / {SMART_HOME_REQUIRED_EVIDENCE.length}
                        {optionalSaved > 0 ? ` (+${optionalSaved} optional)` : ''}
                      </td>
                      <td>{hasGrades ? grade.parts.A : '—'}</td>
                      <td>{hasGrades ? grade.parts.B : '—'}</td>
                      <td>{hasGrades ? grade.parts.C : '—'}</td>
                      <td>{hasGrades ? grade.bonus : '—'}</td>
                      <td>
                        {hasGrades || overridden ? (
                          <>
                            {grade.core} / {grade.coreMax}
                            {overridden && <span className={styles.overrideBadge}>override</span>}
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        <Link
                          className="btn btn-secondary"
                          href={`/teacher/exams/${attempt.studentId}?exam=${SMART_HOME_EXAM_ID}`}
                        >
                          {attempt.status === 'submitted' ? 'Review & Grade' : 'Inspect'}
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>
      </main>
    );
  }

  if (activeExam === SCRATCH_EXAM_ID) {
    const attempts = await UnitExamRepository.listExamAttempts<ScratchAttempt>(SCRATCH_EXAM_ID);
    const submitted = attempts.filter((a) => a.status === 'submitted');
    const graded = submitted.filter(
      (a) => computeScratchTotalGrade(a.autoScore, a.teacherGrades).manualComplete,
    );

    return (
      <main className={styles.page}>
        <header className={styles.header}>
          <div>
            <p className={styles.kicker}>Teacher Exam Console</p>
            <h1 className={styles.title}>{SCRATCH_EXAM_META.title}</h1>
            <p className={styles.subtitle}>{SCRATCH_EXAM_META.subtitle}</p>
          </div>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <Link
              className="btn btn-primary"
              href={`/teacher/exams/export?exam=${SCRATCH_EXAM_ID}`}
              prefetch={false}
            >
              Export Exam CSV
            </Link>
            <Link className="btn btn-secondary" href="/teacher/exams/scores">
              All Final Scores
            </Link>
            <Link className="btn btn-secondary" href="/teacher">
              &larr; Teacher Dashboard
            </Link>
          </div>
        </header>

        <TeacherExamNav active={SCRATCH_EXAM_ID} />

        <section className={styles.summaryRow}>
          <div className={styles.summaryCard}>
            <div className={styles.summaryLabel}>Students Started</div>
            <div className={styles.summaryValue}>{attempts.length}</div>
          </div>
          <div className={styles.summaryCard}>
            <div className={styles.summaryLabel}>Submitted</div>
            <div className={styles.summaryValue}>{submitted.length}</div>
          </div>
          <div className={styles.summaryCard}>
            <div className={styles.summaryLabel}>Fully Graded</div>
            <div className={styles.summaryValue}>
              {graded.length} / {submitted.length}
            </div>
          </div>
          <div className={styles.summaryCard}>
            <div className={styles.summaryLabel}>Total Marks</div>
            <div className={styles.summaryValue}>50 marks</div>
          </div>
        </section>

        <section className={styles.tableWrap}>
          {attempts.length === 0 ? (
            <p style={{ padding: '2rem', color: 'var(--ink-2)' }}>
              No students have unlocked the Middle School Scratch &amp; ESP32 Exam yet. Once
              students enter the class password (<code>electric</code>), their status and responses
              will appear here.
            </p>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Status</th>
                  <th>Time Taken</th>
                  <th>Wokwi Code</th>
                  <th>Auto Score (/18)</th>
                  <th>Total (/50)</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {attempts.map((attempt) => {
                  const auto = attempt.autoScore ?? scoreScratchExam(attempt.answers);
                  const grade = computeScratchTotalGrade(auto, attempt.teacherGrades);
                  const hasWokwiCode = Boolean(attempt.answers.wokwiCode?.trim());
                  const overridden = Boolean(attempt.teacherGrades?.overrides);

                  return (
                    <tr key={attempt.studentId}>
                      <td>
                        <strong>{attempt.studentName}</strong>
                        {attempt.studentEmail && (
                          <div style={{ fontSize: '0.75rem', color: 'var(--ink-3)' }}>
                            {attempt.studentEmail}
                          </div>
                        )}
                      </td>
                      <td>
                        <span
                          className={`${styles.badge} ${
                            attempt.status === 'submitted'
                              ? grade.manualComplete
                                ? styles.badgeGraded
                                : styles.badgeSubmitted
                              : styles.badgeProgress
                          }`}
                        >
                          {attempt.status === 'submitted'
                            ? grade.manualComplete
                              ? 'Graded'
                              : 'Submitted'
                            : 'In progress'}
                        </span>
                      </td>
                      <td>{formatDuration(attempt.elapsedSeconds)}</td>
                      <td>{hasWokwiCode ? 'Pasted' : '—'}</td>
                      <td>{attempt.status === 'submitted' ? `${auto.autoSubtotal} / 18` : '—'}</td>
                      <td>
                        {attempt.status === 'submitted' ? (
                          <>
                            {grade.total} / {grade.maxTotal}
                            {overridden && <span className={styles.overrideBadge}>override</span>}
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        <Link
                          className="btn btn-secondary"
                          href={`/teacher/exams/${attempt.studentId}?exam=${SCRATCH_EXAM_ID}`}
                        >
                          {attempt.status === 'submitted' ? 'Review & Grade' : 'Inspect'}
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>
      </main>
    );
  }

  const attempts = await UnitExamRepository.listExamAttempts(KEYBOARDING_EXAM_ID);
  const submitted = attempts.filter((a) => a.status === 'submitted');
  const graded = submitted.filter(
    (a) => computeTotalGrade(a.autoScore, a.teacherGrades).manualComplete,
  );
  const typingWpms = attempts
    .map((a) => a.typingResult?.wpm)
    .filter((w): w is number => typeof w === 'number');
  const avgWpm = typingWpms.length
    ? Math.round(typingWpms.reduce((sum, v) => sum + v, 0) / typingWpms.length)
    : 0;

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.kicker}>Teacher Exam Console</p>
          <h1 className={styles.title}>{KEYBOARDING_EXAM_META.title}</h1>
          <p className={styles.subtitle}>{KEYBOARDING_EXAM_META.subtitle}</p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <Link
            className="btn btn-primary"
            href={`/teacher/exams/export?exam=${KEYBOARDING_EXAM_ID}`}
            prefetch={false}
          >
            Export Exam CSV
          </Link>
          <Link className="btn btn-secondary" href="/teacher/exams/scores">
            All Final Scores
          </Link>
          <Link className="btn btn-secondary" href="/teacher">
            &larr; Teacher Dashboard
          </Link>
        </div>
      </header>

      <TeacherExamNav active={KEYBOARDING_EXAM_ID} />

      <section className={styles.summaryRow}>
        <div className={styles.summaryCard}>
          <div className={styles.summaryLabel}>Students Started</div>
          <div className={styles.summaryValue}>{attempts.length}</div>
        </div>
        <div className={styles.summaryCard}>
          <div className={styles.summaryLabel}>Submitted</div>
          <div className={styles.summaryValue}>{submitted.length}</div>
        </div>
        <div className={styles.summaryCard}>
          <div className={styles.summaryLabel}>Fully Graded</div>
          <div className={styles.summaryValue}>
            {graded.length} / {submitted.length}
          </div>
        </div>
        <div className={styles.summaryCard}>
          <div className={styles.summaryLabel}>Class Avg Typing Speed</div>
          <div className={styles.summaryValue}>{avgWpm ? `${avgWpm} WPM` : '—'}</div>
        </div>
      </section>

      <section className={styles.tableWrap}>
        {attempts.length === 0 ? (
          <p style={{ padding: '2rem', color: 'var(--ink-2)' }}>
            No students have unlocked the Keyboarding Exam yet. Once students enter the class
            password, their live status, 2-minute typing benchmark, and uploads will appear here.
          </p>
        ) : (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Student</th>
                <th>Status</th>
                <th>Time Taken</th>
                <th>2-Min Typing</th>
                <th>Uploads</th>
                <th>Auto Score (/25)</th>
                <th>Total (/78)</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {attempts.map((attempt) => {
                const auto = attempt.autoScore ?? scoreKeyboardingExam(attempt.answers);
                const grade = computeTotalGrade(auto, attempt.teacherGrades);
                const overridden = Boolean(attempt.teacherGrades?.overrides);
                return (
                  <tr key={attempt.studentId}>
                    <td>
                      <strong>{attempt.studentName}</strong>
                      {attempt.studentEmail && (
                        <div style={{ fontSize: '0.75rem', color: 'var(--ink-3)' }}>
                          {attempt.studentEmail}
                        </div>
                      )}
                    </td>
                    <td>
                      <span
                        className={`${styles.badge} ${
                          attempt.status === 'submitted'
                            ? grade.manualComplete
                              ? styles.badgeGraded
                              : styles.badgeSubmitted
                            : styles.badgeProgress
                        }`}
                      >
                        {attempt.status === 'submitted'
                          ? grade.manualComplete
                            ? 'Graded'
                            : 'Submitted'
                          : 'In progress'}
                      </span>
                    </td>
                    <td>{formatDuration(attempt.elapsedSeconds)}</td>
                    <td>
                      {attempt.typingResult
                        ? `${attempt.typingResult.wpm} WPM (${attempt.typingResult.accuracy}%)`
                        : 'Pending'}
                    </td>
                    <td>
                      {[
                        attempt.uploads.sectionC ? 'C' : null,
                        attempt.uploads.sectionD ? 'D' : null,
                      ]
                        .filter(Boolean)
                        .join(' + ') || 'None'}
                    </td>
                    <td>{attempt.status === 'submitted' ? `${auto.autoSubtotal} / 25` : '—'}</td>
                    <td>
                      {attempt.status === 'submitted' ? (
                        <>
                          {grade.total} / {grade.maxTotal}
                          {overridden && <span className={styles.overrideBadge}>override</span>}
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td>
                      <Link
                        className="btn btn-secondary"
                        href={`/teacher/exams/${attempt.studentId}`}
                      >
                        {attempt.status === 'submitted' ? 'Review & Grade' : 'Inspect'}
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
