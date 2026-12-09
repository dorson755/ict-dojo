'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { UnitExamId, UploadSection, UploadedExamFile } from '@/domains/unit-exams/types';
import ExamUploadBox from './ExamUploadBox';
import styles from '../exams.module.css';

interface SlotConfig {
  section: UploadSection;
  title: string;
  accept: string;
  chooseLabel: string;
  replaceLabel: string;
}

const SLOTS_BY_EXAM: Record<UnitExamId, SlotConfig[]> = {
  'bgcse-keyboarding-u1': [
    {
      section: 'sectionC',
      title: 'Section C: Upload Business Letter (.docx or .pdf)',
      accept: '.docx,.doc,.pdf',
      chooseLabel: 'Choose Letter File',
      replaceLabel: 'Replace Letter File',
    },
    {
      section: 'sectionD',
      title: 'Section D: Upload Formatted Envelope (.docx, .pdf, or image)',
      accept: '.docx,.doc,.pdf,.png,.jpg,.jpeg,.webp',
      chooseLabel: 'Choose Envelope File',
      replaceLabel: 'Replace Envelope File',
    },
  ],
  'ms-scratch-esp32-u1': [
    {
      section: 'partCCode',
      title: 'Part C Screenshot 1: Modified Scratch Code',
      accept: '.png,.jpg,.jpeg,.webp,.pdf,.docx,.doc',
      chooseLabel: 'Upload Code Screenshot',
      replaceLabel: 'Replace Code Screenshot',
    },
    {
      section: 'partCGame',
      title: 'Part C Screenshot 2: Pong Game Running',
      accept: '.png,.jpg,.jpeg,.webp,.pdf,.docx,.doc',
      chooseLabel: 'Upload Game Screenshot',
      replaceLabel: 'Replace Game Screenshot',
    },
    {
      section: 'partDWokwi',
      title: 'Part D Screenshot: Wokwi Code & LED',
      accept: '.png,.jpg,.jpeg,.webp,.pdf,.docx,.doc',
      chooseLabel: 'Upload Wokwi Screenshot',
      replaceLabel: 'Replace Wokwi Screenshot',
    },
  ],
};

export default function PostSubmitAttachments({
  examId = 'bgcse-keyboarding-u1',
  initialUploads,
}: {
  examId?: UnitExamId;
  initialUploads: Partial<Record<UploadSection, UploadedExamFile>>;
}) {
  const router = useRouter();
  const [uploads, setUploads] = useState(initialUploads);

  const missingSlots = SLOTS_BY_EXAM[examId].filter((slot) => !uploads[slot.section]);

  if (missingSlots.length === 0) {
    return null;
  }

  function handleUploaded(section: UploadSection, file: UploadedExamFile) {
    setUploads((prev) => ({ ...prev, [section]: file }));
    router.refresh();
  }

  return (
    <section
      className={styles.section}
      style={{ marginTop: '1.5rem' }}
      aria-labelledby="attach-missing-title"
    >
      <div className={styles.sectionHeader}>
        <h2 id="attach-missing-title" className={styles.sectionTitle}>
          Attach Missing Uploads
        </h2>
        <span className={styles.marksBadge}>Post-submission upload</span>
      </div>
      <p className={styles.subtitle} style={{ marginBottom: '1.25rem' }}>
        Your exam answers are already submitted and locked. Upload any missing files or screenshots
        below so your teacher can grade your practical work.
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {missingSlots.map((slot) => (
          <ExamUploadBox
            key={slot.section}
            examId={examId}
            section={slot.section}
            title={slot.title}
            accept={slot.accept}
            chooseLabel={slot.chooseLabel}
            replaceLabel={slot.replaceLabel}
            existingFile={uploads[slot.section]}
            allowReplace={false}
            onUploaded={(file) => handleUploaded(slot.section, file)}
          />
        ))}
      </div>
    </section>
  );
}
