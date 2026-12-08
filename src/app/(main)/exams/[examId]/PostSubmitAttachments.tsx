'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { UnitExamAttempt, UploadedExamFile } from '@/domains/unit-exams/types';
import ExamUploadBox from './ExamUploadBox';
import styles from '../exams.module.css';

export default function PostSubmitAttachments({
  initialUploads,
}: {
  initialUploads: UnitExamAttempt['uploads'];
}) {
  const router = useRouter();
  const [uploads, setUploads] = useState(initialUploads);

  const missingC = !uploads.sectionC;
  const missingD = !uploads.sectionD;

  if (!missingC && !missingD) {
    return null;
  }

  function handleUploaded(section: 'sectionC' | 'sectionD', file: UploadedExamFile) {
    setUploads((prev) => ({ ...prev, [section]: file }));
    router.refresh();
  }

  return (
    <section className={styles.section} style={{ marginTop: '1.5rem' }} aria-labelledby="attach-missing-title">
      <div className={styles.sectionHeader}>
        <h2 id="attach-missing-title" className={styles.sectionTitle}>
          Attach Missing Documents (Sections C &amp; D)
        </h2>
        <span className={styles.marksBadge}>Post-submission upload</span>
      </div>
      <p className={styles.subtitle} style={{ marginBottom: '1.25rem' }}>
        Your exam answers are already submitted and locked. Upload any missing Word/PDF documents
        below so your teacher can grade Sections C and D.
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {missingC && (
          <ExamUploadBox
            section="sectionC"
            title="Section C: Upload Business Letter (.docx or .pdf)"
            accept=".docx,.doc,.pdf"
            chooseLabel="Choose Letter File"
            replaceLabel="Replace Letter File"
            existingFile={uploads.sectionC}
            allowReplace={false}
            onUploaded={(file) => handleUploaded('sectionC', file)}
          />
        )}

        {missingD && (
          <ExamUploadBox
            section="sectionD"
            title="Section D: Upload Formatted Envelope (.docx, .pdf, or image)"
            accept=".docx,.doc,.pdf,.png,.jpg,.jpeg,.webp"
            chooseLabel="Choose Envelope File"
            replaceLabel="Replace Envelope File"
            existingFile={uploads.sectionD}
            allowReplace={false}
            onUploaded={(file) => handleUploaded('sectionD', file)}
          />
        )}
      </div>
    </section>
  );
}
