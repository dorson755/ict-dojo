import { timingSafeEqual } from 'node:crypto';
import type { UnitExamId } from '@/domains/unit-exams/types';
import { getUserSession } from '@/lib/aws/auth-utils';

export function getConfiguredExamPassword(examId: UnitExamId = 'bgcse-keyboarding-u1'): string {
  if (examId === 'hs-smart-home-showcase') {
    return (process.env.EXAM_HS_SMART_HOME_PASSWORD || 'water').trim();
  }
  if (examId === 'ms-scratch-esp32-u1') {
    return (process.env.EXAM_MS_SCRATCH_PASSWORD || 'electric').trim();
  }
  return (process.env.EXAM_ACCESS_PASSWORD || 'fish').trim();
}

export function verifyExamAccessPassword(
  input: string,
  examId: UnitExamId = 'bgcse-keyboarding-u1',
): boolean {
  const expected = Buffer.from(getConfiguredExamPassword(examId), 'utf8');
  const candidate = Buffer.from(input.trim(), 'utf8');
  if (expected.length !== candidate.length) {
    return false;
  }
  return timingSafeEqual(expected, candidate);
}

export async function requireAuthenticatedUser() {
  const user = await getUserSession();
  if (!user) {
    throw new Error('Please sign in to access the exam area.');
  }
  return user;
}

export async function requireTeacherOrAdmin() {
  const user = await requireAuthenticatedUser();
  if (user.role !== 'teacher' && user.role !== 'admin') {
    throw new Error('Only teachers can view and grade student exam submissions.');
  }
  return user;
}
