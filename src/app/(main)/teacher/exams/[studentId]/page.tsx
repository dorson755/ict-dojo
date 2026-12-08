import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getUserSession } from '@/lib/aws/auth-utils';
import { UnitExamRepository } from '@/lib/aws/repositories/unit-exam.repository';
import {
  KEYBOARDING_EXAM_ID,
  KEYBOARDING_EXAM_META,
} from '@/domains/unit-exams/keyboarding-exam';
import { createSubmissionDownloadUrl } from '@/lib/unit-exams/storage';
import GradingFormClient from './GradingFormClient';
import styles from '../teacher-exams.module.css';

function formatElapsed(seconds?: number): string {
  if (seconds === undefined) return 'Still in progress';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}m ${secs}s`;
}

export default async function TeacherStudentExamPage({
  params,
}: {
  params: Promise<{ studentId: string }>;
}) {
  const user = await getUserSession();
  if (!user) redirect('/login');
  if (user.role !== 'teacher' && user.role !== 'admin') redirect('/dashboard');

  const { studentId } = await params;
  const attempt = await UnitExamRepository.getAttempt(studentId, KEYBOARDING_EXAM_ID);
  if (!attempt) notFound();

  const [sectionCDownloadUrl, sectionDDownloadUrl] = await Promise.all([
    attempt.uploads.sectionC
      ? createSubmissionDownloadUrl(
          attempt.uploads.sectionC.key,
          `${attempt.studentName}-SectionC-${attempt.uploads.sectionC.filename}`,
          attempt.uploads.sectionC.versionId,
        ).catch(() => undefined)
      : Promise.resolve(undefined),
    attempt.uploads.sectionD
      ? createSubmissionDownloadUrl(
          attempt.uploads.sectionD.key,
          `${attempt.studentName}-SectionD-${attempt.uploads.sectionD.filename}`,
          attempt.uploads.sectionD.versionId,
        ).catch(() => undefined)
      : Promise.resolve(undefined),
  ]);

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.kicker}>Exam Grading &bull; {KEYBOARDING_EXAM_META.title}</p>
          <h1 className={styles.title}>{attempt.studentName}</h1>
          <p className={styles.subtitle}>
            Status: <strong>{attempt.status}</strong> &bull; Started:{' '}
            {new Date(attempt.startedAt).toLocaleString()} &bull; Time taken:{' '}
            {formatElapsed(attempt.elapsedSeconds)}
          </p>
        </div>
        <Link className="btn btn-secondary" href="/teacher/exams">
          &larr; All Exam Submissions
        </Link>
      </header>

      <GradingFormClient
        attempt={attempt}
        sectionCDownloadUrl={sectionCDownloadUrl}
        sectionDDownloadUrl={sectionDDownloadUrl}
      />
    </main>
  );
}
