import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getUserSession } from '@/lib/aws/auth-utils';
import { UnitExamRepository } from '@/lib/aws/repositories/unit-exam.repository';
import {
  KEYBOARDING_EXAM_ID,
  KEYBOARDING_EXAM_META,
} from '@/domains/unit-exams/keyboarding-exam';
import styles from './exams.module.css';

export default async function ExamsPage() {
  const user = await getUserSession();
  if (!user) redirect('/login');

  const attempt =
    user.role === 'student'
      ? await UnitExamRepository.getAttempt(user.id, KEYBOARDING_EXAM_ID).catch(() => null)
      : null;

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.kicker}>Exam Area</p>
          <h1 className={styles.title}>Unit Exams &amp; Practical Assessments</h1>
          <p className={styles.subtitle}>
            Select an exam below and enter the class password given by your teacher to begin.
          </p>
        </div>
        {user.role === 'teacher' || user.role === 'admin' ? (
          <Link href="/teacher/exams" className={styles.primaryBtn}>
            Open Teacher Exam Grading
          </Link>
        ) : (
          <Link href="/dashboard" className={styles.backLink}>
            &larr; Back to dashboard
          </Link>
        )}
      </header>

      <section className={styles.examCard} aria-labelledby="keyboarding-exam-title">
        <div>
          <span
            className={`${styles.pill} ${
              attempt?.status === 'submitted'
                ? styles.pillSuccess
                : attempt
                  ? styles.pillAccent
                  : ''
            }`}
          >
            {attempt?.status === 'submitted'
              ? 'Submitted'
              : attempt
                ? 'In progress'
                : 'Password protected'}
          </span>
          <h2 id="keyboarding-exam-title" className={styles.sectionTitle} style={{ marginTop: '0.75rem' }}>
            {KEYBOARDING_EXAM_META.title}
          </h2>
          <p className={styles.subtitle}>{KEYBOARDING_EXAM_META.subtitle}</p>
          <div className={styles.examMeta}>
            <span>2-min typing benchmark (ungraded)</span>
            <span>&bull;</span>
            <span>Sections A-D ({KEYBOARDING_EXAM_META.rawTotalMarks} marks)</span>
            <span>&bull;</span>
            <span>Word / PDF uploads for Sections C &amp; D</span>
          </div>
        </div>

        <Link
          href={`/exams/${KEYBOARDING_EXAM_ID}`}
          className={styles.primaryBtn}
        >
          {attempt?.status === 'submitted'
            ? 'View Submission Receipt'
            : attempt
              ? 'Resume Keyboarding Exam'
              : 'Keyboarding Exam'}
        </Link>
      </section>
    </main>
  );
}
