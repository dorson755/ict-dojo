import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { KEYBOARDING_EXAM_ID } from '@/domains/unit-exams/keyboarding-exam';
import type { UnitExamAttempt, UploadSection } from '@/domains/unit-exams/types';
import { getUserSession } from '@/lib/aws/auth-utils';
import { UnitExamRepository } from '@/lib/aws/repositories/unit-exam.repository';
import {
  canUploadForAttempt,
  examSubmissionsEnabled,
  putSubmissionObject,
  validateSubmissionFile,
} from '@/lib/unit-exams/storage';

const SERVER_PROXY_LIMIT_BYTES = 4 * 1024 * 1024;

export async function POST(request: Request) {
  try {
    const user = await getUserSession();
    if (!user) {
      return NextResponse.json({ error: 'Please sign in first.' }, { status: 401 });
    }
    if (!examSubmissionsEnabled()) {
      return NextResponse.json(
        { error: 'Document upload storage is not configured.' },
        { status: 500 },
      );
    }

    const formData = await request.formData();
    const section = formData.get('section');
    const file = formData.get('file');

    if (section !== 'sectionC' && section !== 'sectionD') {
      return NextResponse.json({ error: 'Invalid exam section.' }, { status: 400 });
    }
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Choose a file to upload.' }, { status: 400 });
    }
    if (file.size > SERVER_PROXY_LIMIT_BYTES) {
      return NextResponse.json(
        { error: 'File is larger than 4 MB; please use direct upload.' },
        { status: 413 },
      );
    }

    const attempt = await UnitExamRepository.getAttempt(user.id, KEYBOARDING_EXAM_ID);
    if (!attempt) {
      return NextResponse.json(
        { error: 'Unlock the exam before uploading files.' },
        { status: 400 },
      );
    }

    const access = canUploadForAttempt(attempt, section as UploadSection);
    if (!access.allowed) {
      return NextResponse.json({ error: access.reason }, { status: 409 });
    }

    const { safeName, resolvedContentType } = validateSubmissionFile(
      section as UploadSection,
      file.name,
      file.size,
      file.type,
    );

    const bytes = new Uint8Array(await file.arrayBuffer());
    const stored = await putSubmissionObject({
      examId: KEYBOARDING_EXAM_ID,
      studentId: user.id,
      section: section as UploadSection,
      uploadId: randomUUID(),
      safeName,
      body: bytes,
      contentType: resolvedContentType,
    });

    const uploadedFile = {
      section: section as UploadSection,
      key: stored.key,
      filename: safeName,
      size: stored.size,
      contentType: stored.contentType,
      uploadedAt: new Date().toISOString(),
      versionId: stored.versionId,
    };

    const updated: UnitExamAttempt = {
      ...attempt,
      lastSavedAt: new Date().toISOString(),
      uploads: {
        ...attempt.uploads,
        [section]: uploadedFile,
      },
    };
    await UnitExamRepository.saveAttempt(updated);

    revalidatePath('/exams');
    revalidatePath(`/exams/${KEYBOARDING_EXAM_ID}`);
    revalidatePath('/teacher/exams');
    revalidatePath(`/teacher/exams/${user.id}`);

    return NextResponse.json({ ok: true, file: uploadedFile });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Upload failed.' },
      { status: 400 },
    );
  }
}
