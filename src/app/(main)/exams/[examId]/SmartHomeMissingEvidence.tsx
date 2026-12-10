'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  SMART_HOME_EVIDENCE,
  SMART_HOME_EXAM_ID,
  SMART_HOME_REQUIRED_EVIDENCE,
  type SmartHomeAttempt,
} from '@/domains/unit-exams/smart-home-exam';
import ScreenshotCapture from './ScreenshotCapture';
import examStyles from '../exams.module.css';
import styles from './smart-home.module.css';

export default function SmartHomeMissingEvidence({
  initialUploads,
  studentName,
}: {
  initialUploads: SmartHomeAttempt['uploads'];
  studentName: string;
}) {
  const router = useRouter();
  // Fixed at first render so a slot stays visible (showing its saved state) after upload.
  const [missing] = useState(() =>
    SMART_HOME_REQUIRED_EVIDENCE.filter((section) => !initialUploads[section]),
  );

  if (missing.length === 0) return null;

  return (
    <section
      className={examStyles.section}
      style={{ marginTop: '1.5rem' }}
      aria-labelledby="attach-missing-title"
    >
      <div className={examStyles.sectionHeader}>
        <h2 id="attach-missing-title" className={examStyles.sectionTitle}>
          Add Missing Screenshots
        </h2>
        <span className={examStyles.marksBadge}>After submitting</span>
      </div>
      <p className={examStyles.subtitle} style={{ marginBottom: '1.25rem' }}>
        Your answers are submitted and locked. You can still add each missing screenshot once so
        your teacher can mark your practical work.
      </p>
      <div className={styles.evidenceStack}>
        {missing.map((section) => {
          const config = SMART_HOME_EVIDENCE[section];
          return (
            <ScreenshotCapture
              key={section}
              examId={SMART_HOME_EXAM_ID}
              section={section}
              label={config.label}
              hint={config.hint}
              fileStem={config.fileStem}
              studentName={studentName}
              required
              allowReplace={false}
              onUploaded={() => router.refresh()}
            />
          );
        })}
      </div>
    </section>
  );
}
