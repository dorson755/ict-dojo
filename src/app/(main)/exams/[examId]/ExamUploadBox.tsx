'use client';

import { useState } from 'react';
import type { UnitExamId, UploadSection, UploadedExamFile } from '@/domains/unit-exams/types';
import { uploadExamFile } from './uploadExamFile';
import styles from '../exams.module.css';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function ExamUploadBox({
  examId = 'bgcse-keyboarding-u1',
  section,
  title,
  accept,
  chooseLabel,
  replaceLabel,
  existingFile,
  disabled = false,
  allowReplace = true,
  onUploaded,
}: {
  examId?: UnitExamId;
  section: UploadSection;
  title: string;
  accept: string;
  chooseLabel: string;
  replaceLabel: string;
  existingFile?: UploadedExamFile;
  disabled?: boolean;
  allowReplace?: boolean;
  onUploaded: (file: UploadedExamFile) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  async function handleFileSelect(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError('');
    setStatus(`Uploading ${file.name}...`);

    try {
      const uploaded = await uploadExamFile(examId, section, file, setStatus);
      setStatus('');
      onUploaded(uploaded);
    } catch (err) {
      setStatus('');
      setError(err instanceof Error ? err.message : 'Upload failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const showButton = !existingFile || allowReplace;

  return (
    <div className={styles.uploadBox}>
      <div className={styles.uploadRow}>
        <div>
          <strong>{title}</strong>
          <p className={styles.saveStatus}>Maximum file size: 20 MB</p>
        </div>
        {showButton && (
          <label
            className={styles.secondaryBtn}
            style={{ cursor: busy || disabled ? 'not-allowed' : 'pointer' }}
          >
            {existingFile ? replaceLabel : chooseLabel}
            <input
              type="file"
              accept={accept}
              hidden
              disabled={busy || disabled}
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                void handleFileSelect(f);
              }}
            />
          </label>
        )}
      </div>

      {status && <div className={styles.warningBox}>{status}</div>}
      {error && <div className={styles.errorBox}>{error}</div>}
      {existingFile && (
        <div className={styles.fileMeta}>
          Uploaded: {existingFile.filename} ({formatBytes(existingFile.size)})
        </div>
      )}
    </div>
  );
}
