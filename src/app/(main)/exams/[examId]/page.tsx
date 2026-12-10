import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getUserSession } from '@/lib/aws/auth-utils';
import { UnitExamRepository } from '@/lib/aws/repositories/unit-exam.repository';
import { UserRepository } from '@/lib/aws/repositories/user.repository';
import { KEYBOARDING_EXAM_ID, KEYBOARDING_EXAM_META } from '@/domains/unit-exams/keyboarding-exam';
import {
  SCRATCH_EXAM_ID,
  SCRATCH_EXAM_META,
  computeScratchTotalGrade,
} from '@/domains/unit-exams/scratch-exam';
import {
  SMART_HOME_EVIDENCE,
  SMART_HOME_EVIDENCE_SECTIONS,
  SMART_HOME_EXAM_ID,
  SMART_HOME_EXAM_META,
  type SmartHomeAttempt,
} from '@/domains/unit-exams/smart-home-exam';
import { computeSmartHomeGrade } from '@/domains/unit-exams/smart-home-grading';
import { computeTotalGrade } from '@/domains/unit-exams/grading';
import { getSmartHomeWokwiUrl } from '@/lib/unit-exams/smart-home-config';
import { createSubmissionDownloadUrl, createSubmissionViewUrl } from '@/lib/unit-exams/storage';
import type { ScratchAttempt } from '../actions';
import ExamPasswordGate from './ExamPasswordGate';
import KeyboardingExamClient from './KeyboardingExamClient';
import ScratchExamClient from './ScratchExamClient';
import PostSubmitAttachments from './PostSubmitAttachments';
import SmartHomeExamClient, { type EvidenceLinks } from './SmartHomeExamClient';
import SmartHomeMissingEvidence from './SmartHomeMissingEvidence';
import SmartHomePractice from './SmartHomePractice';
import styles from '../exams.module.css';

function formatElapsed(seconds?: number): string {
  if (!seconds && seconds !== 0) return 'Recorded';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}m ${secs}s`;
}

export default async function ExamDetailPage({ params }: { params: Promise<{ examId: string }> }) {
  const { examId } = await params;
  if (
    examId !== KEYBOARDING_EXAM_ID &&
    examId !== SCRATCH_EXAM_ID &&
    examId !== SMART_HOME_EXAM_ID
  ) {
    notFound();
  }

  const user = await getUserSession();
  if (!user) redirect('/login');

  const profile = await UserRepository.getProfile(user.id).catch(() => null);

  if (examId === SMART_HOME_EXAM_ID) {
    const attempt = await UnitExamRepository.getAttempt<SmartHomeAttempt>(
      user.id,
      SMART_HOME_EXAM_ID,
    ).catch(() => null);
    const studentName = profile?.display_name || attempt?.studentName || user.name || 'Student';

    if (!attempt) {
      return (
        <ExamPasswordGate
          examId={SMART_HOME_EXAM_ID}
          title={SMART_HOME_EXAM_META.title}
          subtitle={SMART_HOME_EXAM_META.subtitle}
          buttonLabel="Start Smart Home Exam"
          helperText="Your 50-minute timer starts when you unlock the exam. Have Floorplanner, Wokwi, and Straw.page ready in other tabs."
        >
          <SmartHomePractice studentName={studentName} />
        </ExamPasswordGate>
      );
    }

    if (attempt.status === 'submitted') {
      const grade = computeSmartHomeGrade(attempt.teacherGrades);
      const evidenceCount = SMART_HOME_EVIDENCE_SECTIONS.filter((s) => attempt.uploads[s]).length;
      return (
        <main className={styles.page}>
          <header className={styles.header}>
            <div>
              <p className={styles.kicker}>Exam Receipt</p>
              <h1 className={styles.title}>Submission Confirmed</h1>
              <p className={styles.subtitle}>
                Your {SMART_HOME_EXAM_META.title} has been locked and submitted for grading.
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
                <div className={styles.receiptLabel}>Screenshots Saved</div>
                <div className={styles.receiptValue}>{evidenceCount}</div>
              </div>
              {SMART_HOME_EVIDENCE_SECTIONS.filter((s) => SMART_HOME_EVIDENCE[s].required).map(
                (section) => (
                  <div key={section} className={styles.receiptStat}>
                    <div className={styles.receiptLabel}>{SMART_HOME_EVIDENCE[section].label}</div>
                    <div className={styles.receiptValue}>
                      {attempt.uploads[section] ? 'Saved' : 'Missing'}
                    </div>
                  </div>
                ),
              )}
            </div>

            {grade.manualComplete && (
              <div className={styles.receiptStat} style={{ marginTop: '1rem' }}>
                <div className={styles.receiptLabel}>Final Graded Score</div>
                <div className={styles.receiptValue}>
                  {grade.core} / {grade.coreMax}
                  {grade.bonus > 0 ? ` + ${grade.bonus} bonus` : ''}
                </div>
                {attempt.teacherGrades?.feedback && (
                  <p style={{ marginTop: '0.5rem', color: 'var(--ink-2)' }}>
                    Teacher feedback: {attempt.teacherGrades.feedback}
                  </p>
                )}
              </div>
            )}
          </section>

          <SmartHomeMissingEvidence initialUploads={attempt.uploads} studentName={studentName} />
        </main>
      );
    }

    const evidenceLinks: EvidenceLinks = {};
    await Promise.all(
      SMART_HOME_EVIDENCE_SECTIONS.map(async (section) => {
        const file = attempt.uploads[section];
        if (!file) return;
        const [viewUrl, downloadUrl] = await Promise.all([
          createSubmissionViewUrl(file.key, file.versionId, 3 * 3600).catch(() => undefined),
          createSubmissionDownloadUrl(file.key, file.filename, file.versionId, 3 * 3600).catch(
            () => undefined,
          ),
        ]);
        evidenceLinks[section] = { viewUrl, downloadUrl };
      }),
    );

    return (
      <SmartHomeExamClient
        initialAttempt={attempt}
        studentName={studentName}
        wokwiUrl={getSmartHomeWokwiUrl()}
        evidenceLinks={evidenceLinks}
      />
    );
  }

  if (examId === SCRATCH_EXAM_ID) {
    const attempt = await UnitExamRepository.getAttempt<ScratchAttempt>(
      user.id,
      SCRATCH_EXAM_ID,
    ).catch(() => null);

    if (!attempt) {
      return (
        <ExamPasswordGate
          examId={SCRATCH_EXAM_ID}
          title={SCRATCH_EXAM_META.title}
          subtitle={SCRATCH_EXAM_META.subtitle}
          buttonLabel="Start Scratch & ESP32 Exam"
          helperText="Your 50-minute exam timer starts when you unlock the exam. Keep Scratch and Wokwi open in separate browser tabs."
        />
      );
    }

    if (attempt.status === 'submitted') {
      const grade = computeScratchTotalGrade(attempt.autoScore, attempt.teacherGrades);
      return (
        <main className={styles.page}>
          <header className={styles.header}>
            <div>
              <p className={styles.kicker}>Exam Receipt</p>
              <h1 className={styles.title}>Submission Confirmed</h1>
              <p className={styles.subtitle}>
                Your {SCRATCH_EXAM_META.title} has been locked and submitted for grading.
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
                <div className={styles.receiptLabel}>Auto-Graded Sections</div>
                <div className={styles.receiptValue}>
                  {attempt.autoScore ? `${attempt.autoScore.autoSubtotal} / 18` : 'Recorded'}
                </div>
              </div>
              <div className={styles.receiptStat}>
                <div className={styles.receiptLabel}>Modified Wokwi ESP32 Code</div>
                <div className={styles.receiptValue}>
                  {attempt.answers.wokwiCode?.trim() ? 'Pasted' : 'Not pasted'}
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
        </main>
      );
    }

    return (
      <ScratchExamClient
        initialAttempt={attempt}
        studentName={profile?.display_name || attempt.studentName}
      />
    );
  }

  const attempt = await UnitExamRepository.getAttempt(user.id, KEYBOARDING_EXAM_ID).catch(
    () => null,
  );

  if (!attempt) {
    return (
      <ExamPasswordGate
        examId={KEYBOARDING_EXAM_ID}
        title={KEYBOARDING_EXAM_META.title}
        subtitle={KEYBOARDING_EXAM_META.subtitle}
        buttonLabel="Start Keyboarding Exam"
        helperText="Your exam timer starts as soon as you unlock the exam. Keep your Word window open alongside this tab for the practical formatting tasks."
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

        <PostSubmitAttachments examId={KEYBOARDING_EXAM_ID} initialUploads={attempt.uploads} />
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
