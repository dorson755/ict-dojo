import type { UnitExamId, UploadSection, UploadedExamFile } from '@/domains/unit-exams/types';
import { beginExamFileUpload, confirmExamFileUpload } from '../actions';

export const SERVER_PROXY_LIMIT_BYTES = 4 * 1024 * 1024;

async function uploadViaSameOrigin(
  examId: UnitExamId,
  section: UploadSection,
  file: File,
): Promise<UploadedExamFile> {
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

async function uploadViaPresignedPost(
  examId: UnitExamId,
  section: UploadSection,
  file: File,
  onStatus: (status: string) => void,
): Promise<UploadedExamFile> {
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

  onStatus(`Uploading ${file.name}...`);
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

  onStatus('Verifying upload...');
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

/** Small files go through the same-origin proxy; larger ones use a presigned S3 POST. */
export function uploadExamFile(
  examId: UnitExamId,
  section: UploadSection,
  file: File,
  onStatus: (status: string) => void = () => {},
): Promise<UploadedExamFile> {
  return file.size <= SERVER_PROXY_LIMIT_BYTES
    ? uploadViaSameOrigin(examId, section, file)
    : uploadViaPresignedPost(examId, section, file, onStatus);
}
