'use client';

import { useState } from 'react';
import type { UnitExamId, UploadSection, UploadedExamFile } from '@/domains/unit-exams/types';
import { beginExamFileUpload, confirmExamFileUpload } from '../actions';
import styles from '../exams.module.css';

const SERVER_PROXY_LIMIT_BYTES = 4 * 1024 * 1024;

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

  async function uploadViaSameOrigin(file: File): Promise<UploadedExamFile> {
    const formData = new FormData();
    formData.append('examId', examId);
    formData.append('section', section);
    formData.append('file', file);

    const res = await fetch('/api/exams/upload', {
      method: 'POST',
      body: formData,
    });
    const payload = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      file?: UploadedExamFile;
      error?: string;
    };
    if (!res.ok || !payload.ok || !payload.file) {
      throw new Error(payload.error || `Upload failed (${res.status}).`);
    }
    return payload.file;
  }

  async function uploadViaPresignedPost(file: File): Promise<UploadedExamFile> {
    const prep = await beginExamFileUpload({
      examId,
      section,
      filename: file.name,
      size: file.size,
      contentType: file.type,
    });
    if (!prep.ok) {
      throw new Error(prep.error);
    }

    setStatus(`Uploading ${file.name}...`);
    const formData = new FormData();
    for (const [k, v] of Object.entries(prep.data.fields)) {
      formData.append(k, v);
    }
    formData.append('file', file);

    const uploadResponse = await fetch(prep.data.url, {
      method: 'POST',
      body: formData,
    });
    if (!uploadResponse.ok) {
      throw new Error(`Upload rejected by storage (${uploadResponse.status}).`);
    }

    setStatus('Verifying upload...');
    const confirmed = await confirmExamFileUpload({
      examId,
      section,
      key: prep.data.key,
      filename: file.name,
      size: file.size,
    });
    if (!confirmed.ok) {
      throw new Error(confirmed.error);
    }
    return confirmed.data;
  }

  async function handleFileSelect(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError('');
    setStatus(`Uploading ${file.name}...`);

    try {
      const uploaded =
        file.size <= SERVER_PROXY_LIMIT_BYTES
          ? await uploadViaSameOrigin(file)
          : await uploadViaPresignedPost(file);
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
          <label className={styles.secondaryBtn} style={{ cursor: busy || disabled ? 'not-allowed' : 'pointer' }}>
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
