'use server';

import { revalidatePath } from 'next/cache';
import { KEYBOARDING_EXAM_ID } from '@/domains/unit-exams/keyboarding-exam';
import {
  KEYBOARDING_AUTO_QUESTION_MAXES,
  KEYBOARDING_TOTAL_MAX,
  scoreKeyboardingExam,
  TEACHER_GRADE_MAXES,
} from '@/domains/unit-exams/grading';
import {
  SCRATCH_AUTO_SECTION_MAXES,
  SCRATCH_EXAM_ID,
  SCRATCH_TOTAL_MAX,
  scoreScratchExam,
  type ScratchTeacherGrades,
} from '@/domains/unit-exams/scratch-exam';
import { sanitizeScoreOverrides } from '@/domains/unit-exams/overrides';
import { SMART_HOME_EXAM_ID, type SmartHomeAttempt } from '@/domains/unit-exams/smart-home-exam';
import {
  sanitizeSmartHomeGrades,
  type SmartHomeTeacherGrades,
} from '@/domains/unit-exams/smart-home-grading';
import type { TeacherGrades, UnitExamAttempt, UnitExamId } from '@/domains/unit-exams/types';
import type { ScratchAttempt } from '@/app/(main)/exams/actions';
import { UnitExamRepository } from '@/lib/aws/repositories/unit-exam.repository';
import { requireTeacherOrAdmin } from '@/lib/unit-exams/auth';
import { getSubmissionObject } from '@/lib/unit-exams/storage';
import {
  extractSubmissionDocument,
  type ExtractedDocument,
} from '@/lib/unit-exams/document-extract';
import { suggestKeyboardingExamGrades, type AiGradeSuggestion } from '@/lib/unit-exams/ai-grading';

export async function suggestKeyboardingGrades(
  studentId: string,
): Promise<{ ok: true; data: AiGradeSuggestion } | { ok: false; error: string }> {
  try {
    await requireTeacherOrAdmin();
  } catch {
    return { ok: false, error: 'Only signed-in teachers and admins can request AI suggestions.' };
  }
  if (typeof studentId !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(studentId)) {
    return { ok: false, error: 'Invalid student identifier.' };
  }
  try {
    const attempt = await UnitExamRepository.getAttempt(studentId, KEYBOARDING_EXAM_ID);
    if (!attempt) return { ok: false, error: 'Student attempt not found.' };
    if (attempt.status !== 'submitted') {
      return { ok: false, error: 'Submit the exam before requesting grading suggestions.' };
    }
    const docs: { sectionC?: ExtractedDocument; sectionD?: ExtractedDocument } = {};
    for (const section of ['sectionC', 'sectionD'] as const) {
      const file = attempt.uploads[section];
      if (!file) continue;
      try {
        if (!file.key.startsWith(`submissions/${KEYBOARDING_EXAM_ID}/${studentId}/${section}/`)) {
          throw new Error('Invalid storage reference.');
        }
        const stored = await getSubmissionObject(file.key, file.versionId);
        docs[section] = await extractSubmissionDocument(
          file.filename,
          stored.contentType,
          stored.bytes,
        );
      } catch {
        docs[section] = {
          kind: 'unreadable',
          notes: ['The stored file could not be read. Download it for manual grading.'],
        };
      }
    }
    return { ok: true, data: await suggestKeyboardingExamGrades(attempt, docs) };
  } catch {
    return {
      ok: false,
      error:
        'AI suggestions could not be generated. Try again later or grade manually. No marks were saved.',
    };
  }
}

function clampScore(value: number | undefined, max: number): number | undefined {
  if (value === undefined || !Number.isFinite(value)) return undefined;
  return Math.max(0, Math.min(max, Math.round(value * 10) / 10));
}

export async function saveTeacherGrades(
  studentId: string,
  grades: Omit<TeacherGrades, 'gradedBy' | 'gradedAt'>,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const teacher = await requireTeacherOrAdmin();
    const attempt = await UnitExamRepository.getAttempt(studentId, KEYBOARDING_EXAM_ID);
    if (!attempt) {
      return { ok: false, error: 'Student attempt not found.' };
    }

    const autoScore = attempt.autoScore ?? scoreKeyboardingExam(attempt.answers);
    const sanitized: TeacherGrades = {
      q1: clampScore(grades.q1, TEACHER_GRADE_MAXES.q1),
      q2: clampScore(grades.q2, TEACHER_GRADE_MAXES.q2),
      q3: clampScore(grades.q3, TEACHER_GRADE_MAXES.q3),
      q4: clampScore(grades.q4, TEACHER_GRADE_MAXES.q4),
      sectionBOverride: clampScore(grades.sectionBOverride, TEACHER_GRADE_MAXES.sectionBOverride),
      sectionC: clampScore(grades.sectionC, TEACHER_GRADE_MAXES.sectionC),
      sectionD: clampScore(grades.sectionD, TEACHER_GRADE_MAXES.sectionD),
      overrides: sanitizeScoreOverrides(
        grades.overrides,
        KEYBOARDING_AUTO_QUESTION_MAXES,
        KEYBOARDING_TOTAL_MAX,
      ),
      feedback: (grades.feedback || '').trim(),
      gradedBy: teacher.name || teacher.email || teacher.id,
      gradedAt: new Date().toISOString(),
    };

    await UnitExamRepository.saveAttempt({
      ...attempt,
      autoScore,
      teacherGrades: sanitized,
    });

    revalidatePath('/teacher/exams');
    revalidatePath(`/teacher/exams/${studentId}`);
    revalidatePath(`/exams/${KEYBOARDING_EXAM_ID}`);
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Unable to save grades.',
    };
  }
}

export async function saveScratchTeacherGrades(
  studentId: string,
  grades: Omit<ScratchTeacherGrades, 'gradedBy' | 'gradedAt'>,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const teacher = await requireTeacherOrAdmin();
    const attempt = await UnitExamRepository.getAttempt<ScratchAttempt>(studentId, SCRATCH_EXAM_ID);
    if (!attempt) {
      return { ok: false, error: 'Student attempt not found.' };
    }

    const autoScore = attempt.autoScore ?? scoreScratchExam(attempt.answers);
    const sanitized: ScratchTeacherGrades = {
      b2: clampScore(grades.b2, 4),
      c1: clampScore(grades.c1, 6),
      c2: clampScore(grades.c2, 8),
      c3: clampScore(grades.c3, 6),
      d1: clampScore(grades.d1, 2),
      d2: clampScore(grades.d2, 3),
      d4: clampScore(grades.d4, 3),
      overrides: sanitizeScoreOverrides(
        grades.overrides,
        SCRATCH_AUTO_SECTION_MAXES,
        SCRATCH_TOTAL_MAX,
      ),
      feedback: (grades.feedback || '').trim(),
      gradedBy: teacher.name || teacher.email || teacher.id,
      gradedAt: new Date().toISOString(),
    };

    await UnitExamRepository.saveAttempt({
      ...attempt,
      autoScore,
      teacherGrades: sanitized,
    });

    revalidatePath('/teacher/exams');
    revalidatePath(`/teacher/exams/${studentId}`);
    revalidatePath(`/exams/${SCRATCH_EXAM_ID}`);
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Unable to save grades.',
    };
  }
}

export async function saveSmartHomeTeacherGrades(
  studentId: string,
  grades: Omit<SmartHomeTeacherGrades, 'gradedBy' | 'gradedAt'>,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const teacher = await requireTeacherOrAdmin();
    const attempt = await UnitExamRepository.getAttempt<SmartHomeAttempt>(
      studentId,
      SMART_HOME_EXAM_ID,
    );
    if (!attempt) {
      return { ok: false, error: 'Student attempt not found.' };
    }

    await UnitExamRepository.saveAttempt({
      ...attempt,
      teacherGrades: {
        ...sanitizeSmartHomeGrades(grades ?? {}),
        gradedBy: teacher.name || teacher.email || teacher.id,
        gradedAt: new Date().toISOString(),
      },
    });

    revalidatePath('/teacher/exams');
    revalidatePath(`/teacher/exams/${studentId}`);
    revalidatePath(`/exams/${SMART_HOME_EXAM_ID}`);
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Unable to save grades.',
    };
  }
}

export async function reopenStudentExam(
  studentId: string,
  examId: UnitExamId = KEYBOARDING_EXAM_ID,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    await requireTeacherOrAdmin();
    const attempt = await UnitExamRepository.getAttempt<UnitExamAttempt<unknown, unknown, unknown>>(
      studentId,
      examId,
    );
    if (!attempt) {
      return { ok: false, error: 'Student attempt not found.' };
    }

    await UnitExamRepository.saveAttempt({
      ...attempt,
      status: 'in_progress',
      lastSavedAt: new Date().toISOString(),
    });

    revalidatePath('/teacher/exams');
    revalidatePath(`/teacher/exams/${studentId}`);
    revalidatePath(`/exams/${examId}`);
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Unable to reopen exam.',
    };
  }
}
