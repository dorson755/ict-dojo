'use client';

import { SMART_HOME_EXAM_ID } from '@/domains/unit-exams/smart-home-exam';
import { ScreenshotHelp } from './SmartHomeExamClient';
import ScreenshotCapture from './ScreenshotCapture';
import examStyles from '../exams.module.css';

export default function SmartHomePractice({ studentName }: { studentName: string }) {
  return (
    <section
      className={examStyles.section}
      style={{ maxWidth: 760, margin: '2rem auto 0' }}
      aria-labelledby="practice-title"
    >
      <div className={examStyles.sectionHeader}>
        <h2 id="practice-title" className={examStyles.sectionTitle}>
          Practice a screenshot first
        </h2>
        <span className={examStyles.marksBadge}>Not graded &bull; timer not started</span>
      </div>
      <p className={examStyles.subtitle} style={{ marginBottom: '1rem' }}>
        Try getting a screenshot into this box before you start. Nothing here is saved or sent to
        your teacher.
      </p>
      <ScreenshotHelp />
      <ScreenshotCapture
        examId={SMART_HOME_EXAM_ID}
        practice
        label="Practice screenshot"
        hint="Take a screenshot of anything, such as your floor plan tab."
        fileStem="Practice"
        studentName={studentName}
      />
    </section>
  );
}
