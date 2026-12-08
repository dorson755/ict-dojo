import { timingSafeEqual } from 'node:crypto';
import { getUserSession } from '@/lib/aws/auth-utils';

export function getConfiguredExamPassword(): string {
  return (process.env.EXAM_ACCESS_PASSWORD || 'fish').trim();
}

export function verifyExamAccessPassword(input: string): boolean {
  const expected = Buffer.from(getConfiguredExamPassword(), 'utf8');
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
