import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getUserSession } from '@/lib/aws/auth-utils';
import { UnitExamRepository } from '@/lib/aws/repositories/unit-exam.repository';
import { KEYBOARDING_EXAM_ID, KEYBOARDING_EXAM_META } from '@/domains/unit-exams/keyboarding-exam';
import { SCRATCH_EXAM_ID, SCRATCH_EXAM_META } from '@/domains/unit-exams/scratch-exam';
import {
  SMART_HOME_EXAM_ID,
  SMART_HOME_EXAM_META,
  type SmartHomeAttempt,
} from '@/domains/unit-exams/smart-home-exam';
import type { ScratchAttempt } from './actions';
import styles from './exams.module.css';

function statusBadge(status?: 'in_progress' | 'submitted') {
  if (status === 'submitted') return { label: 'Submitted', className: styles.pillSuccess };
  if (status === 'in_progress') return { label: 'In progress', className: styles.pillAccent };
  return { label: 'Password protected', className: '' };
}

export default async function ExamsPage() {
  const user = await getUserSession();
  if (!user) redirect('/login');

  const [keyboardingAttempt, scratchAttempt, smartHomeAttempt] =
    user.role === 'student'
      ? await Promise.all([
          UnitExamRepository.getAttempt(user.id, KEYBOARDING_EXAM_ID).catch(() => null),
          UnitExamRepository.getAttempt<ScratchAttempt>(user.id, SCRATCH_EXAM_ID).catch(() => null),
          UnitExamRepository.getAttempt<SmartHomeAttempt>(user.id, SMART_HOME_EXAM_ID).catch(
            () => null,
          ),
        ])
      : [null, null, null];

  const kbBadge = statusBadge(keyboardingAttempt?.status);
  const scBadge = statusBadge(scratchAttempt?.status);
  const shBadge = statusBadge(smartHomeAttempt?.status);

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

      <div style={{ display: 'grid', gap: '1.25rem' }}>
        <section className={styles.examCard} aria-labelledby="keyboarding-exam-title">
          <div>
            <span className={`${styles.pill} ${kbBadge.className}`}>{kbBadge.label}</span>
            <h2
              id="keyboarding-exam-title"
              className={styles.sectionTitle}
              style={{ marginTop: '0.75rem' }}
            >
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

          <Link href={`/exams/${KEYBOARDING_EXAM_ID}`} className={styles.primaryBtn}>
            {keyboardingAttempt?.status === 'submitted'
              ? 'View Submission Receipt'
              : keyboardingAttempt
                ? 'Resume Keyboarding Exam'
                : 'Keyboarding Exam'}
          </Link>
        </section>

        <section className={styles.examCard} aria-labelledby="scratch-exam-title">
          <div>
            <span className={`${styles.pill} ${scBadge.className}`}>{scBadge.label}</span>
            <h2
              id="scratch-exam-title"
              className={styles.sectionTitle}
              style={{ marginTop: '0.75rem' }}
            >
              {SCRATCH_EXAM_META.title}
            </h2>
            <p className={styles.subtitle}>{SCRATCH_EXAM_META.subtitle}</p>
            <div className={styles.examMeta}>
              <span>Middle School</span>
              <span>&bull;</span>
              <span>{SCRATCH_EXAM_META.timeLimitLabel}</span>
              <span>&bull;</span>
              <span>Parts A-D ({SCRATCH_EXAM_META.totalMarks} marks)</span>
              <span>&bull;</span>
              <span>Scratch Pong &amp; Wokwi ESP32 code</span>
            </div>
          </div>

          <Link href={`/exams/${SCRATCH_EXAM_ID}`} className={styles.primaryBtn}>
            {scratchAttempt?.status === 'submitted'
              ? 'View Submission Receipt'
              : scratchAttempt
                ? 'Resume Scratch & ESP32 Exam'
                : 'Scratch & ESP32 Exam'}
          </Link>
        </section>
        <section className={styles.examCard} aria-labelledby="smart-home-exam-title">
          <div>
            <span className={`${styles.pill} ${shBadge.className}`}>{shBadge.label}</span>
            <h2
              id="smart-home-exam-title"
              className={styles.sectionTitle}
              style={{ marginTop: '0.75rem' }}
            >
              {SMART_HOME_EXAM_META.title}
            </h2>
            <p className={styles.subtitle}>{SMART_HOME_EXAM_META.subtitle}</p>
            <div className={styles.examMeta}>
              <span>High School Computer Science</span>
              <span>&bull;</span>
              <span>{SMART_HOME_EXAM_META.timeLimitLabel}</span>
              <span>&bull;</span>
              <span>
                Parts A-C ({SMART_HOME_EXAM_META.totalMarks} marks + up to{' '}
                {SMART_HOME_EXAM_META.maxBonus} bonus)
              </span>
              <span>&bull;</span>
              <span>Floorplanner, Wokwi &amp; Straw.page screenshots</span>
            </div>
            {smartHomeAttempt?.status !== 'in_progress' && (
              <p className={styles.examMeta}>
                <a
                  href={SMART_HOME_EXAM_META.studyGuideUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Download the study guide (PDF)
                </a>
              </p>
            )}
          </div>

          <Link href={`/exams/${SMART_HOME_EXAM_ID}`} className={styles.primaryBtn}>
            {smartHomeAttempt?.status === 'submitted'
              ? 'View Submission Receipt'
              : smartHomeAttempt
                ? 'Resume Smart Home Exam'
                : 'Smart Home Exam'}
          </Link>
        </section>
      </div>
    </main>
  );
}
