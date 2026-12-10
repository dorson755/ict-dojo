import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getUserSession } from '@/lib/aws/auth-utils';
import { UnitExamRepository } from '@/lib/aws/repositories/unit-exam.repository';
import { KEYBOARDING_EXAM_ID, KEYBOARDING_EXAM_META } from '@/domains/unit-exams/keyboarding-exam';
import { SCRATCH_EXAM_ID, SCRATCH_EXAM_META } from '@/domains/unit-exams/scratch-exam';
import {
  SMART_HOME_EVIDENCE_SECTIONS,
  SMART_HOME_EXAM_ID,
  SMART_HOME_EXAM_META,
  type SmartHomeAttempt,
} from '@/domains/unit-exams/smart-home-exam';
import { SMART_HOME_SAMPLE_SOLUTION } from '@/domains/unit-exams/smart-home-grading';
import { createSubmissionDownloadUrl, createSubmissionViewUrl } from '@/lib/unit-exams/storage';
import SmartHomeGradingFormClient, {
  type TeacherEvidenceLinks,
} from './SmartHomeGradingFormClient';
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
    resolvedSearch.exam === SCRATCH_EXAM_ID
      ? SCRATCH_EXAM_ID
      : resolvedSearch.exam === SMART_HOME_EXAM_ID
        ? SMART_HOME_EXAM_ID
        : KEYBOARDING_EXAM_ID;

  if (examId === SMART_HOME_EXAM_ID) {
    const attempt = await UnitExamRepository.getAttempt<SmartHomeAttempt>(
      studentId,
      SMART_HOME_EXAM_ID,
    );
    if (!attempt) notFound();

    const links: TeacherEvidenceLinks = {};
    await Promise.all(
      SMART_HOME_EVIDENCE_SECTIONS.map(async (section) => {
        const file = attempt.uploads[section];
        if (!file) return;
        const [viewUrl, downloadUrl] = await Promise.all([
          createSubmissionViewUrl(file.key, file.versionId).catch(() => undefined),
          createSubmissionDownloadUrl(
            file.key,
            `${attempt.studentName}-${file.filename}`,
            file.versionId,
            3600,
          ).catch(() => undefined),
        ]);
        links[section] = { viewUrl, downloadUrl };
      }),
    );

    return (
      <main className={styles.page}>
        <header className={styles.header}>
          <div>
            <p className={styles.kicker}>Exam Grading &bull; {SMART_HOME_EXAM_META.title}</p>
            <h1 className={styles.title}>{attempt.studentName}</h1>
            <p className={styles.subtitle}>
              Status: <strong>{attempt.status}</strong> &bull; Started:{' '}
              {new Date(attempt.startedAt).toLocaleString()} &bull; Time taken:{' '}
              {formatElapsed(attempt.elapsedSeconds)}
            </p>
          </div>
          <Link className="btn btn-secondary" href={`/teacher/exams?exam=${SMART_HOME_EXAM_ID}`}>
            &larr; All Smart Home Submissions
          </Link>
        </header>

        <SmartHomeGradingFormClient
          attempt={attempt}
          links={links}
          sampleSolution={SMART_HOME_SAMPLE_SOLUTION}
        />
      </main>
    );
  }

  if (examId === SCRATCH_EXAM_ID) {
    const attempt = await UnitExamRepository.getAttempt<ScratchAttempt>(studentId, SCRATCH_EXAM_ID);
    if (!attempt) notFound();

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

        <ScratchGradingFormClient attempt={attempt} />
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
