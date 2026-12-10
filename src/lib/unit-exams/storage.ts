import {
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { createPresignedPost } from '@aws-sdk/s3-presigned-post';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { UnitExamAttempt, UnitExamId, UploadSection } from '@/domains/unit-exams/types';

export const MAX_SUBMISSION_BYTES = 20 * 1024 * 1024;

const ALLOWED_EXTENSION_MIME: Record<string, string[]> = {
  '.docx': [
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/octet-stream',
  ],
  '.doc': ['application/msword', 'application/octet-stream'],
  '.pdf': ['application/pdf', 'application/octet-stream'],
  '.png': ['image/png'],
  '.jpg': ['image/jpeg'],
  '.jpeg': ['image/jpeg'],
  '.webp': ['image/webp'],
};

const SCREENSHOT_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp', '.pdf'];

const SECTION_ALLOWED_EXTENSIONS: Record<UploadSection, Set<string>> = {
  sectionC: new Set(['.docx', '.doc', '.pdf']),
  sectionD: new Set(['.docx', '.doc', '.pdf', '.png', '.jpg', '.jpeg', '.webp']),
  partCCode: new Set(['.png', '.jpg', '.jpeg', '.webp', '.pdf', '.docx', '.doc']),
  partCGame: new Set(['.png', '.jpg', '.jpeg', '.webp', '.pdf', '.docx', '.doc']),
  partDWokwi: new Set(['.png', '.jpg', '.jpeg', '.webp', '.pdf', '.docx', '.doc']),
  smartFloorPlan: new Set(SCREENSHOT_EXTENSIONS),
  smartWokwi: new Set(SCREENSHOT_EXTENSIONS),
  smartWokwiPattern: new Set(SCREENSHOT_EXTENSIONS),
  smartWokwiTurns: new Set(SCREENSHOT_EXTENSIONS),
  smartWokwiExtra: new Set(SCREENSHOT_EXTENSIONS),
  smartServo: new Set(SCREENSHOT_EXTENSIONS),
  smartWebsite: new Set(SCREENSHOT_EXTENSIONS),
};

const EXAM_UPLOAD_SECTIONS: Record<UnitExamId, ReadonlySet<UploadSection>> = {
  'bgcse-keyboarding-u1': new Set(['sectionC', 'sectionD']),
  'ms-scratch-esp32-u1': new Set(['partCCode', 'partCGame', 'partDWokwi']),
  'hs-smart-home-showcase': new Set([
    'smartFloorPlan',
    'smartWokwi',
    'smartWokwiPattern',
    'smartWokwiTurns',
    'smartWokwiExtra',
    'smartServo',
    'smartWebsite',
  ]),
};

export function isUploadSectionForExam(
  examId: UnitExamId,
  section: unknown,
): section is UploadSection {
  return typeof section === 'string' && EXAM_UPLOAD_SECTIONS[examId].has(section as UploadSection);
}

const s3 = new S3Client({
  region: process.env.APP_REGION || process.env.AWS_REGION || 'us-east-2',
  ...(process.env.RUNTIME_AWS_ACCESS_KEY_ID && process.env.RUNTIME_AWS_SECRET_ACCESS_KEY
    ? {
        credentials: {
          accessKeyId: process.env.RUNTIME_AWS_ACCESS_KEY_ID,
          secretAccessKey: process.env.RUNTIME_AWS_SECRET_ACCESS_KEY,
        },
      }
    : {}),
});

export function examSubmissionsEnabled(): boolean {
  return Boolean(process.env.EXAM_SUBMISSIONS_BUCKET?.trim());
}

function getBucket(): string {
  const bucket = process.env.EXAM_SUBMISSIONS_BUCKET?.trim();
  if (!bucket) {
    throw new Error('Exam upload storage is not configured yet.');
  }
  return bucket;
}

export function sanitizeFilename(raw: string): string {
  const base = raw.split(/[/\\]/).pop() ?? 'submission';
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
  return cleaned || 'submission';
}

export function validateSubmissionFile(
  section: UploadSection,
  filename: string,
  size: number,
  contentType?: string,
): { ext: string; resolvedContentType: string; safeName: string } {
  const safeName = sanitizeFilename(filename);
  const dotIndex = safeName.lastIndexOf('.');
  const ext = dotIndex >= 0 ? safeName.slice(dotIndex).toLowerCase() : '';

  if (!SECTION_ALLOWED_EXTENSIONS[section].has(ext)) {
    const expected =
      section === 'sectionC'
        ? '.docx, .doc, or .pdf'
        : section.startsWith('smart')
          ? 'screenshot (.png, .jpg, .webp) or .pdf'
          : '.docx, .doc, .pdf, or image (.png/.jpg)';
    throw new Error(`Please upload a valid ${expected} file.`);
  }
  if (!Number.isInteger(size) || size < 1 || size > MAX_SUBMISSION_BYTES) {
    throw new Error('File must be between 1 byte and 20 MB.');
  }

  const allowedTypes = ALLOWED_EXTENSION_MIME[ext] ?? ['application/octet-stream'];
  const normalizedType = (contentType || '').trim().toLowerCase();
  const resolvedContentType =
    normalizedType && allowedTypes.includes(normalizedType) ? normalizedType : allowedTypes[0];

  return { ext, resolvedContentType, safeName };
}

export function canUploadForAttempt<TAnswers, TAuto, TGrades>(
  attempt: UnitExamAttempt<TAnswers, TAuto, TGrades>,
  section: UploadSection,
): { allowed: true } | { allowed: false; reason: string } {
  if (attempt.status === 'in_progress') {
    return { allowed: true };
  }
  if (!attempt.uploads[section]) {
    return { allowed: true };
  }
  return {
    allowed: false,
    reason: 'This section file has already been attached to your submitted exam.',
  };
}

export async function putSubmissionObject(params: {
  examId: UnitExamId;
  studentId: string;
  section: UploadSection;
  uploadId: string;
  safeName: string;
  body: Uint8Array;
  contentType: string;
}): Promise<{ key: string; versionId?: string; size: number; contentType: string }> {
  const key = `submissions/${params.examId}/${params.studentId}/${params.section}/${params.uploadId}-${params.safeName}`;
  const put = await s3.send(
    new PutObjectCommand({
      Bucket: getBucket(),
      Key: key,
      Body: params.body,
      ContentType: params.contentType,
      ServerSideEncryption: 'AES256',
    }),
  );
  return {
    key,
    versionId: put.VersionId && put.VersionId !== 'null' ? put.VersionId : undefined,
    size: params.body.byteLength,
    contentType: params.contentType,
  };
}

export async function createSubmissionUploadPost(params: {
  examId: UnitExamId;
  studentId: string;
  section: UploadSection;
  uploadId: string;
  safeName: string;
  size: number;
  contentType: string;
}) {
  const key = `submissions/${params.examId}/${params.studentId}/${params.section}/${params.uploadId}-${params.safeName}`;
  const post = await createPresignedPost(s3, {
    Bucket: getBucket(),
    Key: key,
    Expires: 300,
    Fields: {
      'Content-Type': params.contentType,
      'x-amz-server-side-encryption': 'AES256',
      success_action_status: '204',
    },
    Conditions: [
      ['content-length-range', params.size, params.size],
      ['eq', '$Content-Type', params.contentType],
      ['eq', '$x-amz-server-side-encryption', 'AES256'],
    ],
  });

  return { key, post };
}

export async function verifyUploadedSubmission(
  key: string,
  expectedSize: number,
): Promise<{ versionId?: string; contentType: string; size: number }> {
  const head = await s3.send(new HeadObjectCommand({ Bucket: getBucket(), Key: key }));
  if (head.ContentLength !== expectedSize || head.ContentLength > MAX_SUBMISSION_BYTES) {
    throw new Error('Uploaded file size did not match. Please try uploading again.');
  }
  return {
    versionId: head.VersionId && head.VersionId !== 'null' ? head.VersionId : undefined,
    contentType: head.ContentType || 'application/octet-stream',
    size: head.ContentLength,
  };
}

export async function getSubmissionObject(
  key: string,
  versionId?: string,
): Promise<{ bytes: Uint8Array; contentType: string }> {
  const res = await s3.send(
    new GetObjectCommand({
      Bucket: getBucket(),
      Key: key,
      ...(versionId ? { VersionId: versionId } : {}),
    }),
  );
  if (!res.Body) {
    throw new Error('Stored submission object is empty.');
  }
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of res.Body as AsyncIterable<Uint8Array>) {
    size += chunk.byteLength;
    if (size > MAX_SUBMISSION_BYTES) throw new Error('Stored file exceeds the review size limit.');
    chunks.push(chunk);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { bytes, contentType: res.ContentType || 'application/octet-stream' };
}

/** Signed URL that opens inline (for image previews) instead of downloading. */
export async function createSubmissionViewUrl(
  key: string,
  versionId?: string,
  expiresIn = 3600,
): Promise<string> {
  return getSignedUrl(
    s3,
    new GetObjectCommand({
      Bucket: getBucket(),
      Key: key,
      ...(versionId ? { VersionId: versionId } : {}),
      ResponseContentDisposition: 'inline',
    }),
    { expiresIn },
  );
}

export async function createSubmissionDownloadUrl(
  key: string,
  downloadFilename: string,
  versionId?: string,
  expiresIn = 300,
): Promise<string> {
  const safeDownload = sanitizeFilename(downloadFilename);
  return getSignedUrl(
    s3,
    new GetObjectCommand({
      Bucket: getBucket(),
      Key: key,
      ...(versionId ? { VersionId: versionId } : {}),
      ResponseContentDisposition: `attachment; filename="${safeDownload}"`,
    }),
    { expiresIn },
  );
}
