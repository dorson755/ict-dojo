import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getUserSession } from '@/lib/aws/auth-utils';
import { UnitExamRepository } from '@/lib/aws/repositories/unit-exam.repository';
import {
  KEYBOARDING_EXAM_ID,
  KEYBOARDING_EXAM_META,
} from '@/domains/unit-exams/keyboarding-exam';
import {
  SCRATCH_EXAM_ID,
  SCRATCH_EXAM_META,
} from '@/domains/unit-exams/scratch-exam';
import { createSubmissionDownloadUrl } from '@/lib/unit-exams/storage';
import type { ScratchAttempt } from '@/app/(main)/exams/actions';
import GradingFormClient from './GradingFormClient';
import ScratchGradingFormClient from './ScratchGradingFormClient';
import styles from '../teacher-exams.module.css';

function formatElapsed(seconds?: number): string {
  if (seconds === undefined) return 'Still in progress';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}m ${secs}s`;
}

export default async function TeacherStudentExamPage({
  params,
  searchParams,
}: {
  params: Promise<{ studentId: string }>;
  searchParams: Promise<{ exam?: string }>;
}) {
  const user = await getUserSession();
  if (!user) redirect('/login');
  if (user.role !== 'teacher' && user.role !== 'admin') redirect('/dashboard');

  const [{ studentId }, resolvedSearch] = await Promise.all([params, searchParams]);
  const examId =
    resolvedSearch.exam === SCRATCH_EXAM_ID ? SCRATCH_EXAM_ID : KEYBOARDING_EXAM_ID;

  if (examId === SCRATCH_EXAM_ID) {
    const attempt = await UnitExamRepository.getAttempt<ScratchAttempt>(studentId, SCRATCH_EXAM_ID);
    if (!attempt) notFound();

    const [partCCodeDownloadUrl, partCGameDownloadUrl, partDWokwiDownloadUrl] = await Promise.all([
      attempt.uploads.partCCode
        ? createSubmissionDownloadUrl(
            attempt.uploads.partCCode.key,
            `${attempt.studentName}-PartC-Code-${attempt.uploads.partCCode.filename}`,
            attempt.uploads.partCCode.versionId,
          ).catch(() => undefined)
        : Promise.resolve(undefined),
      attempt.uploads.partCGame
        ? createSubmissionDownloadUrl(
            attempt.uploads.partCGame.key,
            `${attempt.studentName}-PartC-Game-${attempt.uploads.partCGame.filename}`,
            attempt.uploads.partCGame.versionId,
          ).catch(() => undefined)
        : Promise.resolve(undefined),
      attempt.uploads.partDWokwi
        ? createSubmissionDownloadUrl(
            attempt.uploads.partDWokwi.key,
            `${attempt.studentName}-PartD-Wokwi-${attempt.uploads.partDWokwi.filename}`,
            attempt.uploads.partDWokwi.versionId,
          ).catch(() => undefined)
        : Promise.resolve(undefined),
    ]);

    return (
      <main className={styles.page}>
        <header className={styles.header}>
          <div>
            <p className={styles.kicker}>Exam Grading &bull; {SCRATCH_EXAM_META.title}</p>
            <h1 className={styles.title}>{attempt.studentName}</h1>
            <p className={styles.subtitle}>
              Status: <strong>{attempt.status}</strong> &bull; Started:{' '}
              {new Date(attempt.startedAt).toLocaleString()} &bull; Time taken:{' '}
              {formatElapsed(attempt.elapsedSeconds)}
            </p>
          </div>
          <Link className="btn btn-secondary" href={`/teacher/exams?exam=${SCRATCH_EXAM_ID}`}>
            &larr; All Scratch &amp; ESP32 Submissions
          </Link>
        </header>

        <ScratchGradingFormClient
          attempt={attempt}
          partCCodeDownloadUrl={partCCodeDownloadUrl}
          partCGameDownloadUrl={partCGameDownloadUrl}
          partDWokwiDownloadUrl={partDWokwiDownloadUrl}
        />
      </main>
    );
  }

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
        <Link className="btn btn-secondary" href={`/teacher/exams?exam=${KEYBOARDING_EXAM_ID}`}>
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
