import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getUserSession } from '@/lib/aws/auth-utils';
import { UnitExamRepository } from '@/lib/aws/repositories/unit-exam.repository';
import { UserRepository } from '@/lib/aws/repositories/user.repository';
import {
  KEYBOARDING_EXAM_ID,
  KEYBOARDING_EXAM_META,
} from '@/domains/unit-exams/keyboarding-exam';
import { computeTotalGrade } from '@/domains/unit-exams/grading';
import ExamPasswordGate from './ExamPasswordGate';
import KeyboardingExamClient from './KeyboardingExamClient';
import PostSubmitAttachments from './PostSubmitAttachments';
import styles from '../exams.module.css';

function formatElapsed(seconds?: number): string {
  if (!seconds && seconds !== 0) return 'Recorded';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}m ${secs}s`;
}

export default async function ExamDetailPage({
  params,
}: {
  params: Promise<{ examId: string }>;
}) {
  const { examId } = await params;
  if (examId !== KEYBOARDING_EXAM_ID) {
    notFound();
  }

  const user = await getUserSession();
  if (!user) redirect('/login');

  const [attempt, profile] = await Promise.all([
    UnitExamRepository.getAttempt(user.id, KEYBOARDING_EXAM_ID).catch(() => null),
    UserRepository.getProfile(user.id).catch(() => null),
  ]);

  if (!attempt) {
    return (
      <ExamPasswordGate
        title={KEYBOARDING_EXAM_META.title}
        subtitle={KEYBOARDING_EXAM_META.subtitle}
      />
    );
  }

  if (attempt.status === 'submitted') {
    const grade = computeTotalGrade(attempt.autoScore, attempt.teacherGrades);
    return (
      <main className={styles.page}>
        <header className={styles.header}>
          <div>
            <p className={styles.kicker}>Exam Receipt</p>
            <h1 className={styles.title}>Submission Confirmed</h1>
            <p className={styles.subtitle}>
              Your {KEYBOARDING_EXAM_META.title} exam has been locked and submitted for grading.
            </p>
          </div>
          <Link href="/exams" className={styles.backLink}>
            &larr; Back to exam area
          </Link>
        </header>

        <section className={styles.section}>
          <div className={styles.successBox}>
            Submitted on{' '}
            {attempt.submittedAt ? new Date(attempt.submittedAt).toLocaleString() : 'Recorded'}
          </div>

          <div className={styles.receiptGrid}>
            <div className={styles.receiptStat}>
              <div className={styles.receiptLabel}>Time Taken</div>
              <div className={styles.receiptValue}>{formatElapsed(attempt.elapsedSeconds)}</div>
            </div>
            <div className={styles.receiptStat}>
              <div className={styles.receiptLabel}>2-Min Typing Speed (Ungraded)</div>
              <div className={styles.receiptValue}>
                {attempt.typingResult
                  ? `${attempt.typingResult.wpm} WPM (${attempt.typingResult.accuracy}%)`
                  : 'Not completed'}
              </div>
            </div>
            <div className={styles.receiptStat}>
              <div className={styles.receiptLabel}>Section C Letter Upload</div>
              <div className={styles.receiptValue}>
                {attempt.uploads.sectionC?.filename ?? 'None uploaded'}
              </div>
            </div>
            <div className={styles.receiptStat}>
              <div className={styles.receiptLabel}>Section D Envelope Upload</div>
              <div className={styles.receiptValue}>
                {attempt.uploads.sectionD?.filename ?? 'None uploaded'}
              </div>
            </div>
          </div>

          {grade.manualComplete && (
            <div className={styles.receiptStat} style={{ marginTop: '1rem' }}>
              <div className={styles.receiptLabel}>Final Graded Score</div>
              <div className={styles.receiptValue}>
                {grade.total} / {grade.maxTotal}
              </div>
              {attempt.teacherGrades?.feedback && (
                <p style={{ marginTop: '0.5rem', color: 'var(--ink-2)' }}>
                  Teacher feedback: {attempt.teacherGrades.feedback}
                </p>
              )}
            </div>
          )}
        </section>

        <PostSubmitAttachments initialUploads={attempt.uploads} />
      </main>
    );
  }

  return (
    <KeyboardingExamClient
      initialAttempt={attempt}
      studentName={profile?.display_name || attempt.studentName}
    />
  );
}
