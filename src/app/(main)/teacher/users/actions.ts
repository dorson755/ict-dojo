'use server';

import { revalidatePath } from 'next/cache';
import {
  createManagedUser,
  resetManagedUserPassword,
  type ManagedUserSummary,
} from '@/lib/aws/cognito-admin';
import { requireTeacherOrAdmin } from '@/lib/unit-exams/auth';

export async function adminCreateUser(input: {
  name: string;
  email: string;
  password: string;
  role: string;
  gradeLevel?: number;
}): Promise<{ ok: true; user: ManagedUserSummary } | { ok: false; error: string }> {
  try {
    await requireTeacherOrAdmin();
    const user = await createManagedUser(input);
    revalidatePath('/teacher/users');
    revalidatePath('/teacher');
    return { ok: true, user };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Could not create user.',
    };
  }
}

export async function adminResetUserPassword(input: {
  username: string;
  password: string;
  status?: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    await requireTeacherOrAdmin();
    await resetManagedUserPassword(input);
    revalidatePath('/teacher/users');
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Could not update password.',
    };
  }
}
