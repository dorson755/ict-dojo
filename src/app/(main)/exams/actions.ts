'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import {
  KEYBOARDING_EXAM_ID,
  KEYBOARDING_EXAM_META,
  emptyExamAnswers,
} from '@/domains/unit-exams/keyboarding-exam';
import {
  SCRATCH_EXAM_ID,
  emptyScratchExamAnswers,
  scoreScratchExam,
  type ScratchAutoScoreBreakdown,
  type ScratchExamAnswers,
  type ScratchTeacherGrades,
} from '@/domains/unit-exams/scratch-exam';
import {
  SMART_HOME_EXAM_ID,
  emptySmartHomeAnswers,
  sanitizeSmartHomeAnswers,
  type SmartHomeAttempt,
  type SmartHomeExamAnswers,
} from '@/domains/unit-exams/smart-home-exam';
import { scoreKeyboardingExam } from '@/domains/unit-exams/grading';
import type {
  ExamAnswers,
  TypingAssessmentResult,
  UnitExamAttempt,
  UnitExamId,
  UploadSection,
} from '@/domains/unit-exams/types';
import { TypingEvaluator } from '@/domains/typing/evaluator';
import type { TypingSessionInput } from '@/domains/typing/types';
import { UnitExamRepository } from '@/lib/aws/repositories/unit-exam.repository';
import { UserRepository } from '@/lib/aws/repositories/user.repository';
import { requireAuthenticatedUser, verifyExamAccessPassword } from '@/lib/unit-exams/auth';
import {
  canUploadForAttempt,
  createSubmissionUploadPost,
  examSubmissionsEnabled,
  isUploadSectionForExam,
  validateSubmissionFile,
  verifyUploadedSubmission,
} from '@/lib/unit-exams/storage';

export type ActionResult<T = void> = { ok: true; data: T } | { ok: false; error: string };

export async function unlockKeyboardingExam(
  password: string,
): Promise<ActionResult<UnitExamAttempt>> {
  try {
    const user = await requireAuthenticatedUser();
    if (!verifyExamAccessPassword(password || '')) {
      return {
        ok: false,
        error: 'Incorrect exam password. Ask your teacher for the class password.',
      };
    }

    const existing = await UnitExamRepository.getAttempt(user.id, KEYBOARDING_EXAM_ID);
    if (existing) {
      return { ok: true, data: existing };
    }

    const profile = await UserRepository.getProfile(user.id).catch(() => null);
    const now = new Date().toISOString();
    const attempt: UnitExamAttempt = {
      examId: KEYBOARDING_EXAM_ID,
      studentId: user.id,
      studentName: profile?.display_name || user.name || user.email || 'Student',
      studentEmail: user.email,
      status: 'in_progress',
      startedAt: now,
      lastSavedAt: now,
      answers: emptyExamAnswers(),
      uploads: {},
    };

    await UnitExamRepository.saveAttempt(attempt);
    revalidatePath('/exams');
    revalidatePath(`/exams/${KEYBOARDING_EXAM_ID}`);
    return { ok: true, data: attempt };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Unable to unlock the exam right now.',
    };
  }
}

export async function saveTypingBenchmark(
  sessionInput: TypingSessionInput,
): Promise<ActionResult<TypingAssessmentResult>> {
  try {
    const user = await requireAuthenticatedUser();
    const attempt = await UnitExamRepository.getAttempt(user.id, KEYBOARDING_EXAM_ID);
    if (!attempt) {
      return { ok: false, error: 'Unlock the exam before starting the typing benchmark.' };
    }
    if (attempt.status === 'submitted') {
      return { ok: false, error: 'This exam has already been submitted.' };
    }
    if (attempt.typingResult) {
      return { ok: true, data: attempt.typingResult };
    }

    const evaluator = new TypingEvaluator();
    const evaluated = evaluator.evaluate(sessionInput);

    const charsTyped = sessionInput.keystrokes.filter((k) => k.actual !== 'Backspace').length;
    const typingResult: TypingAssessmentResult = {
      wpm: Math.round(evaluated.wpm),
      accuracy: Math.round(evaluated.accuracy),
      charsTyped,
      correctChars: evaluated.charsCorrect,
      durationSeconds: KEYBOARDING_EXAM_META.typingDurationSeconds,
      completedAt: new Date().toISOString(),
    };

    const updated: UnitExamAttempt = {
      ...attempt,
      lastSavedAt: new Date().toISOString(),
      typingResult,
    };
    await UnitExamRepository.saveAttempt(updated);
    revalidatePath(`/exams/${KEYBOARDING_EXAM_ID}`);
    return { ok: true, data: typingResult };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Could not save typing benchmark.',
    };
  }
}

export async function saveExamDraft(
  answers: ExamAnswers,
): Promise<ActionResult<{ savedAt: string }>> {
  try {
    const user = await requireAuthenticatedUser();
    const attempt = await UnitExamRepository.getAttempt(user.id, KEYBOARDING_EXAM_ID);
    if (!attempt) {
      return { ok: false, error: 'Exam session not found.' };
    }
    if (attempt.status === 'submitted') {
      return { ok: false, error: 'This exam has already been submitted.' };
    }

    const savedAt = new Date().toISOString();
    await UnitExamRepository.saveAttempt({
      ...attempt,
      answers,
      lastSavedAt: savedAt,
    });
    return { ok: true, data: { savedAt } };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Could not save draft.',
    };
  }
}

export async function beginExamFileUpload(input: {
  examId?: UnitExamId;
  section: UploadSection;
  filename: string;
  size: number;
  contentType?: string;
}): Promise<ActionResult<{ key: string; url: string; fields: Record<string, string> }>> {
  try {
    const user = await requireAuthenticatedUser();
    if (!examSubmissionsEnabled()) {
      return { ok: false, error: 'Document upload storage is not configured.' };
    }

    const examId = input.examId ?? KEYBOARDING_EXAM_ID;
    if (!isUploadSectionForExam(examId, input.section)) {
      return { ok: false, error: 'Invalid exam section.' };
    }
    const attempt = await UnitExamRepository.getAttempt<UnitExamAttempt<unknown, unknown, unknown>>(
      user.id,
      examId,
    );
    if (!attempt) {
      return { ok: false, error: 'Unlock the exam before uploading files.' };
    }
    const access = canUploadForAttempt(attempt, input.section);
    if (!access.allowed) {
      return { ok: false, error: access.reason };
    }

    const { safeName, resolvedContentType } = validateSubmissionFile(
      input.section,
      input.filename,
      input.size,
      input.contentType,
    );

    const { key, post } = await createSubmissionUploadPost({
      examId,
      studentId: user.id,
      section: input.section,
      uploadId: randomUUID(),
      safeName,
      size: input.size,
      contentType: resolvedContentType,
    });

    return { ok: true, data: { key, url: post.url, fields: post.fields } };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Could not prepare upload.',
    };
  }
}

export async function confirmExamFileUpload(input: {
  examId?: UnitExamId;
  section: UploadSection;
  key: string;
  filename: string;
  size: number;
}): Promise<ActionResult<NonNullable<UnitExamAttempt['uploads'][UploadSection]>>> {
  try {
    const user = await requireAuthenticatedUser();
    const examId = input.examId ?? KEYBOARDING_EXAM_ID;
    if (!isUploadSectionForExam(examId, input.section)) {
      return { ok: false, error: 'Invalid exam section.' };
    }
    const attempt = await UnitExamRepository.getAttempt<UnitExamAttempt<unknown, unknown, unknown>>(
      user.id,
      examId,
    );
    if (!attempt) {
      return { ok: false, error: 'Exam session not found.' };
    }
    const access = canUploadForAttempt(attempt, input.section);
    if (!access.allowed) {
      return { ok: false, error: access.reason };
    }

    const expectedPrefix = `submissions/${examId}/${user.id}/${input.section}/`;
    if (!input.key.startsWith(expectedPrefix)) {
      return { ok: false, error: 'Invalid upload reference.' };
    }

    const verified = await verifyUploadedSubmission(input.key, input.size);
    const { safeName } = validateSubmissionFile(
      input.section,
      input.filename,
      input.size,
      verified.contentType,
    );

    const uploadedFile = {
      section: input.section,
      key: input.key,
      filename: safeName,
      size: verified.size,
      contentType: verified.contentType,
      uploadedAt: new Date().toISOString(),
      versionId: verified.versionId,
    };

    const updated = {
      ...attempt,
      lastSavedAt: new Date().toISOString(),
      uploads: {
        ...attempt.uploads,
        [input.section]: uploadedFile,
      },
    };
    await UnitExamRepository.saveAttempt(updated);
    revalidatePath('/exams');
    revalidatePath(`/exams/${examId}`);
    revalidatePath('/teacher/exams');
    revalidatePath(`/teacher/exams/${user.id}`);
    return { ok: true, data: uploadedFile };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Could not verify uploaded file.',
    };
  }
}

export async function submitKeyboardingExam(
  answers: ExamAnswers,
): Promise<ActionResult<UnitExamAttempt>> {
  try {
    const user = await requireAuthenticatedUser();
    const attempt = await UnitExamRepository.getAttempt(user.id, KEYBOARDING_EXAM_ID);
    if (!attempt) {
      return { ok: false, error: 'Exam session not found.' };
    }
    if (attempt.status === 'submitted') {
      return { ok: true, data: attempt };
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const startedMs = Date.parse(attempt.startedAt);
    const elapsedSeconds = Number.isFinite(startedMs)
      ? Math.max(0, Math.round((nowMs - startedMs) / 1000))
      : undefined;

    const autoScore = scoreKeyboardingExam(answers);

    const submitted: UnitExamAttempt = {
      ...attempt,
      status: 'submitted',
      lastSavedAt: nowIso,
      submittedAt: nowIso,
      elapsedSeconds,
      answers,
      autoScore,
    };

    await UnitExamRepository.saveAttempt(submitted);
    revalidatePath('/exams');
    revalidatePath(`/exams/${KEYBOARDING_EXAM_ID}`);
    revalidatePath('/teacher/exams');
    return { ok: true, data: submitted };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Could not submit exam. Please try again.',
    };
  }
}

export type ScratchAttempt = UnitExamAttempt<
  ScratchExamAnswers,
  ScratchAutoScoreBreakdown,
  ScratchTeacherGrades
>;

export async function unlockScratchExam(password: string): Promise<ActionResult<ScratchAttempt>> {
  try {
    const user = await requireAuthenticatedUser();
    if (!verifyExamAccessPassword(password || '', SCRATCH_EXAM_ID)) {
      return {
        ok: false,
        error: 'Incorrect exam password. Ask your teacher for the class password.',
      };
    }

    const existing = await UnitExamRepository.getAttempt<ScratchAttempt>(user.id, SCRATCH_EXAM_ID);
    if (existing) {
      return { ok: true, data: existing };
    }

    const profile = await UserRepository.getProfile(user.id).catch(() => null);
    const now = new Date().toISOString();
    const attempt: ScratchAttempt = {
      examId: SCRATCH_EXAM_ID,
      studentId: user.id,
      studentName: profile?.display_name || user.name || user.email || 'Student',
      studentEmail: user.email,
      status: 'in_progress',
      startedAt: now,
      lastSavedAt: now,
      answers: emptyScratchExamAnswers(),
      uploads: {},
    };

    await UnitExamRepository.saveAttempt(attempt);
    revalidatePath('/exams');
    revalidatePath(`/exams/${SCRATCH_EXAM_ID}`);
    return { ok: true, data: attempt };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Unable to unlock the exam right now.',
    };
  }
}

export async function saveScratchDraft(
  answers: ScratchExamAnswers,
): Promise<ActionResult<{ savedAt: string }>> {
  try {
    const user = await requireAuthenticatedUser();
    const attempt = await UnitExamRepository.getAttempt<ScratchAttempt>(user.id, SCRATCH_EXAM_ID);
    if (!attempt) {
      return { ok: false, error: 'Exam session not found.' };
    }
    if (attempt.status === 'submitted') {
      return { ok: false, error: 'This exam has already been submitted.' };
    }

    const savedAt = new Date().toISOString();
    await UnitExamRepository.saveAttempt({
      ...attempt,
      answers,
      lastSavedAt: savedAt,
    });
    return { ok: true, data: { savedAt } };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Could not save draft.',
    };
  }
}

export async function submitScratchExam(
  answers: ScratchExamAnswers,
): Promise<ActionResult<ScratchAttempt>> {
  try {
    const user = await requireAuthenticatedUser();
    const attempt = await UnitExamRepository.getAttempt<ScratchAttempt>(user.id, SCRATCH_EXAM_ID);
    if (!attempt) {
      return { ok: false, error: 'Exam session not found.' };
    }
    if (attempt.status === 'submitted') {
      return { ok: true, data: attempt };
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const startedMs = Date.parse(attempt.startedAt);
    const elapsedSeconds = Number.isFinite(startedMs)
      ? Math.max(0, Math.round((nowMs - startedMs) / 1000))
      : undefined;

    const autoScore = scoreScratchExam(answers);

    const submitted: ScratchAttempt = {
      ...attempt,
      status: 'submitted',
      lastSavedAt: nowIso,
      submittedAt: nowIso,
      elapsedSeconds,
      answers,
      autoScore,
    };

    await UnitExamRepository.saveAttempt(submitted);
    revalidatePath('/exams');
    revalidatePath(`/exams/${SCRATCH_EXAM_ID}`);
    revalidatePath('/teacher/exams');
    return { ok: true, data: submitted };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Could not submit exam. Please try again.',
    };
  }
}

export async function unlockSmartHomeExam(
  password: string,
): Promise<ActionResult<SmartHomeAttempt>> {
  try {
    const user = await requireAuthenticatedUser();
    if (!verifyExamAccessPassword(password || '', SMART_HOME_EXAM_ID)) {
      return {
        ok: false,
        error: 'Incorrect exam password. Ask your teacher for the class password.',
      };
    }

    const existing = await UnitExamRepository.getAttempt<SmartHomeAttempt>(
      user.id,
      SMART_HOME_EXAM_ID,
    );
    if (existing) {
      return { ok: true, data: existing };
    }

    const profile = await UserRepository.getProfile(user.id).catch(() => null);
    const now = new Date().toISOString();
    const attempt: SmartHomeAttempt = {
      examId: SMART_HOME_EXAM_ID,
      studentId: user.id,
      studentName: profile?.display_name || user.name || user.email || 'Student',
      studentEmail: user.email,
      status: 'in_progress',
      startedAt: now,
      lastSavedAt: now,
      answers: emptySmartHomeAnswers(),
      uploads: {},
    };

    await UnitExamRepository.saveAttempt(attempt);
    revalidatePath('/exams');
    revalidatePath(`/exams/${SMART_HOME_EXAM_ID}`);
    return { ok: true, data: attempt };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Unable to unlock the exam right now.',
    };
  }
}

export async function saveSmartHomeDraft(
  answers: SmartHomeExamAnswers,
): Promise<ActionResult<{ savedAt: string }>> {
  try {
    const user = await requireAuthenticatedUser();
    const attempt = await UnitExamRepository.getAttempt<SmartHomeAttempt>(
      user.id,
      SMART_HOME_EXAM_ID,
    );
    if (!attempt) {
      return { ok: false, error: 'Exam session not found.' };
    }
    if (attempt.status === 'submitted') {
      return { ok: false, error: 'This exam has already been submitted.' };
    }

    const savedAt = new Date().toISOString();
    await UnitExamRepository.saveAttempt({
      ...attempt,
      answers: sanitizeSmartHomeAnswers(answers),
      lastSavedAt: savedAt,
    });
    return { ok: true, data: { savedAt } };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Could not save draft.',
    };
  }
}

export async function submitSmartHomeExam(
  answers: SmartHomeExamAnswers,
): Promise<ActionResult<SmartHomeAttempt>> {
  try {
    const user = await requireAuthenticatedUser();
    const attempt = await UnitExamRepository.getAttempt<SmartHomeAttempt>(
      user.id,
      SMART_HOME_EXAM_ID,
    );
    if (!attempt) {
      return { ok: false, error: 'Exam session not found.' };
    }
    if (attempt.status === 'submitted') {
      return { ok: true, data: attempt };
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const startedMs = Date.parse(attempt.startedAt);
    const elapsedSeconds = Number.isFinite(startedMs)
      ? Math.max(0, Math.round((nowMs - startedMs) / 1000))
      : undefined;

    const submitted: SmartHomeAttempt = {
      ...attempt,
      status: 'submitted',
      lastSavedAt: nowIso,
      submittedAt: nowIso,
      elapsedSeconds,
      answers: sanitizeSmartHomeAnswers(answers),
    };

    await UnitExamRepository.saveAttempt(submitted);
    revalidatePath('/exams');
    revalidatePath(`/exams/${SMART_HOME_EXAM_ID}`);
    revalidatePath('/teacher/exams');
    return { ok: true, data: submitted };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Could not submit exam. Please try again.',
    };
  }
}
