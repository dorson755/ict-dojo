jest.mock('next/cache', () => ({ revalidatePath: jest.fn() }));
jest.mock('../auth', () => ({ requireTeacherOrAdmin: jest.fn() }));
jest.mock('../storage', () => ({ getSubmissionObject: jest.fn() }));
jest.mock('../document-extract', () => ({ extractSubmissionDocument: jest.fn() }));
jest.mock('../ai-grading', () => ({ suggestKeyboardingExamGrades: jest.fn() }));
jest.mock('@/lib/aws/repositories/unit-exam.repository', () => ({
  UnitExamRepository: { getAttempt: jest.fn(), saveAttempt: jest.fn() },
}));
import { requireTeacherOrAdmin } from '../auth';
import { getSubmissionObject } from '../storage';
import { extractSubmissionDocument } from '../document-extract';
import { suggestKeyboardingExamGrades } from '../ai-grading';
import { UnitExamRepository } from '@/lib/aws/repositories/unit-exam.repository';
import { suggestKeyboardingGrades } from '@/app/(main)/teacher/exams/actions';

beforeEach(() => {
  jest.resetAllMocks();
  (requireTeacherOrAdmin as jest.Mock).mockResolvedValue({ role: 'teacher' });
});
it('rejects unauthorized requests before reading any student data', async () => {
  (requireTeacherOrAdmin as jest.Mock).mockRejectedValue(new Error('Denied'));
  expect((await suggestKeyboardingGrades('fixture')).ok).toBe(false);
  expect(UnitExamRepository.getAttempt).not.toHaveBeenCalled();
});
it('rejects invalid IDs and in-progress attempts without model calls', async () => {
  expect((await suggestKeyboardingGrades('../student')).ok).toBe(false);
  (UnitExamRepository.getAttempt as jest.Mock).mockResolvedValue({ status: 'in_progress' });
  expect((await suggestKeyboardingGrades('fixture')).ok).toBe(false);
  expect(suggestKeyboardingExamGrades).not.toHaveBeenCalled();
});
it('reads versioned stored uploads and returns suggestions without saving marks', async () => {
  const file = {
    key: 'submissions/bgcse-keyboarding-u1/fixture/sectionC/a.docx',
    versionId: 'v1',
    filename: 'a.docx',
  };
  const attempt = { status: 'submitted', uploads: { sectionC: file } };
  (UnitExamRepository.getAttempt as jest.Mock).mockResolvedValue(attempt);
  (getSubmissionObject as jest.Mock).mockResolvedValue({
    bytes: new Uint8Array(),
    contentType: 'test',
  });
  (extractSubmissionDocument as jest.Mock).mockResolvedValue({
    kind: 'text',
    text: 'Letter',
    notes: [],
  });
  (suggestKeyboardingExamGrades as jest.Mock).mockResolvedValue({
    fields: {},
    overallFeedback: '',
    warnings: [],
  });
  expect((await suggestKeyboardingGrades('fixture')).ok).toBe(true);
  expect(getSubmissionObject).toHaveBeenCalledWith(file.key, 'v1');
  expect(UnitExamRepository.saveAttempt).not.toHaveBeenCalled();
});
it('treats failed or wrong-student storage references as unreadable, not missing', async () => {
  (UnitExamRepository.getAttempt as jest.Mock).mockResolvedValue({
    status: 'submitted',
    uploads: { sectionC: { key: 'submissions/other-student/file' } },
  });
  (suggestKeyboardingExamGrades as jest.Mock).mockResolvedValue({});
  await suggestKeyboardingGrades('fixture');
  expect(getSubmissionObject).not.toHaveBeenCalled();
  expect(suggestKeyboardingExamGrades).toHaveBeenCalledWith(expect.anything(), {
    sectionC: expect.objectContaining({ kind: 'unreadable' }),
  });
});
it('sanitizes provider failures without persisting grades', async () => {
  (UnitExamRepository.getAttempt as jest.Mock).mockResolvedValue({
    status: 'submitted',
    uploads: {},
  });
  (suggestKeyboardingExamGrades as jest.Mock).mockRejectedValue(
    new Error('provider private details'),
  );
  const result = await suggestKeyboardingGrades('fixture');
  expect(JSON.stringify(result)).not.toContain('private details');
  expect(UnitExamRepository.saveAttempt).not.toHaveBeenCalled();
});
