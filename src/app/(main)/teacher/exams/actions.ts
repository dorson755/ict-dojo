'use server';

import { revalidatePath } from 'next/cache';
import { KEYBOARDING_EXAM_ID } from '@/domains/unit-exams/keyboarding-exam';
import { scoreKeyboardingExam } from '@/domains/unit-exams/grading';
import {
  SCRATCH_EXAM_ID,
  scoreScratchExam,
  type ScratchTeacherGrades,
} from '@/domains/unit-exams/scratch-exam';
import type { TeacherGrades, UnitExamAttempt, UnitExamId } from '@/domains/unit-exams/types';
import type { ScratchAttempt } from '@/app/(main)/exams/actions';
import { UnitExamRepository } from '@/lib/aws/repositories/unit-exam.repository';
import { requireTeacherOrAdmin } from '@/lib/unit-exams/auth';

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
      q1: clampScore(grades.q1, 3),
      q2: clampScore(grades.q2, 2),
      q3: clampScore(grades.q3, 2),
      q4: clampScore(grades.q4, 1),
      sectionBOverride: clampScore(grades.sectionBOverride, 15),
      sectionC: clampScore(grades.sectionC, 30),
      sectionD: clampScore(grades.sectionD, 15),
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
