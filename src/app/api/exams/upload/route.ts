import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { KEYBOARDING_EXAM_ID } from '@/domains/unit-exams/keyboarding-exam';
import { SCRATCH_EXAM_ID } from '@/domains/unit-exams/scratch-exam';
import type { UnitExamAttempt, UnitExamId, UploadSection } from '@/domains/unit-exams/types';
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
    const rawExamId = formData.get('examId');
    const examId: UnitExamId =
      rawExamId === SCRATCH_EXAM_ID ? SCRATCH_EXAM_ID : KEYBOARDING_EXAM_ID;
    const section = formData.get('section');
    const file = formData.get('file');

    const validSections: Record<UnitExamId, Set<string>> = {
      'bgcse-keyboarding-u1': new Set(['sectionC', 'sectionD']),
      'ms-scratch-esp32-u1': new Set(['partCCode', 'partCGame', 'partDWokwi']),
    };

    if (typeof section !== 'string' || !validSections[examId].has(section)) {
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

    const attempt = await UnitExamRepository.getAttempt<UnitExamAttempt<unknown, unknown, unknown>>(
      user.id,
      examId,
    );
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
      examId,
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

    const updated = {
      ...attempt,
      lastSavedAt: new Date().toISOString(),
      uploads: {
        ...attempt.uploads,
        [section]: uploadedFile,
      },
    };
    await UnitExamRepository.saveAttempt(updated);

    revalidatePath('/exams');
    revalidatePath(`/exams/${examId}`);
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
