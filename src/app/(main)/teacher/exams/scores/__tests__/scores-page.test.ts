import AllFinalScoresPage from '../page';
import { UnitExamRepository } from '@/lib/aws/repositories/unit-exam.repository';
import { getUserSession } from '@/lib/aws/auth-utils';
import { SMART_HOME_CRITERIA } from '@/domains/unit-exams/smart-home-grading';
import { emptySmartHomeAnswers, type SmartHomeAttempt } from '@/domains/unit-exams/smart-home-exam';
import { emptyExamAnswers } from '@/domains/unit-exams/keyboarding-exam';
import type { UnitExamAttempt } from '@/domains/unit-exams/types';

jest.mock('next/navigation', () => ({ redirect: jest.fn() }));
jest.mock('next/link', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('@/lib/aws/auth-utils', () => ({ getUserSession: jest.fn() }));
jest.mock('@/lib/aws/repositories/unit-exam.repository', () => ({
  UnitExamRepository: { listExamAttempts: jest.fn() },
}));
jest.mock('../../teacher-exams.module.css', () => ({}));

/** Minimal server-side renderer: walks JSX and resolves sync function components. */
function collectText(node: unknown, out: string[] = []): string[] {
  if (node === null || node === undefined || typeof node === 'boolean') return out;
  if (typeof node === 'string' || typeof node === 'number') {
    out.push(String(node));
    return out;
  }
  if (Array.isArray(node)) {
    for (const child of node) collectText(child, out);
    return out;
  }
  if (typeof node === 'object' && 'type' in (node as Record<string, unknown>)) {
    const element = node as { type: unknown; props: Record<string, unknown> };
    if (typeof element.type === 'function') {
      collectText(
        (element.type as (props: Record<string, unknown>) => unknown)(element.props),
        out,
      );
      return out;
    }
    collectText(element.props.children, out);
    return out;
  }
  return out;
}

const fullCriteria = Object.fromEntries(SMART_HOME_CRITERIA.map((c) => [c.id, c.max]));

const smartHomeGraded: SmartHomeAttempt = {
  examId: 'hs-smart-home-showcase',
  studentId: 's1',
  studentName: 'Ada Override',
  status: 'submitted',
  startedAt: '2026-12-14T09:00:00.000Z',
  lastSavedAt: '2026-12-14T10:00:00.000Z',
  submittedAt: '2026-12-14T10:00:00.000Z',
  elapsedSeconds: 3600,
  answers: { ...emptySmartHomeAnswers(), choices: {} },
  uploads: {},
  teacherGrades: {
    ...fullCriteria,
    bonus: 2,
    overrides: { finalScore: 44, note: 'Accepted on review' },
  },
};

const smartHomeInProgress: SmartHomeAttempt = {
  ...smartHomeGraded,
  studentId: 's2',
  studentName: 'Bo Progress',
  status: 'in_progress',
  submittedAt: undefined,
  teacherGrades: undefined,
};

const keyboardingSubmitted: UnitExamAttempt = {
  examId: 'bgcse-keyboarding-u1',
  studentId: 's3',
  studentName: 'Cee Keys',
  status: 'submitted',
  startedAt: '2026-12-14T09:00:00.000Z',
  lastSavedAt: '2026-12-14T10:00:00.000Z',
  submittedAt: '2026-12-14T10:00:00.000Z',
  elapsedSeconds: 3600,
  answers: emptyExamAnswers(),
  uploads: {},
  teacherGrades: { q1: 3, q2: 2, q3: 2, q4: 1, sectionC: 30, sectionD: 15 },
};

describe('AllFinalScoresPage', () => {
  it('lists final scores, overrides, and notes for every exam', async () => {
    (getUserSession as jest.Mock).mockResolvedValue({
      role: 'teacher',
      id: 'teacher-1',
      name: 'Teacher',
      email: 'teacher@example.com',
    });
    (UnitExamRepository.listExamAttempts as jest.Mock).mockImplementation(
      async (examId: string) => {
        if (examId === 'hs-smart-home-showcase') return [smartHomeGraded, smartHomeInProgress];
        if (examId === 'bgcse-keyboarding-u1') return [keyboardingSubmitted];
        return [];
      },
    );

    const page = await AllFinalScoresPage();
    const text = collectText(page).join(' ');

    expect(text).toContain('All Final Scores');
    expect(text).toContain('Ada Override');
    expect(text).toContain('44 / 45');
    expect(text).toContain('override');
    expect(text).toContain('Accepted on review');
    expect(text).toContain('Bo Progress');
    expect(text).toContain('In progress');
    expect(text).toContain('Cee Keys');
    // Keyboarding: 8 short-answer marks + 30 + 15, no auto marks, no section B answer.
    expect(text).toContain('53 / 78');
  });

  it('keeps the page out of reach for students', async () => {
    const { redirect } = jest.requireMock('next/navigation') as { redirect: jest.Mock };
    redirect.mockClear();
    (getUserSession as jest.Mock).mockResolvedValue({ role: 'student', id: 's1' });
    await AllFinalScoresPage();
    expect(redirect).toHaveBeenCalledWith('/dashboard');
  });
});
