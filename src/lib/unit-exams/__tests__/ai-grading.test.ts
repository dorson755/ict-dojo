jest.mock('@/lib/groq/client', () => ({
  GROQ_MODELS: { QUALITY: 'quality-model' },
  getGroqClient: jest.fn(),
}));
import { getGroqClient } from '@/lib/groq/client';
import { emptyExamAnswers } from '@/domains/unit-exams/keyboarding-exam';
import type { UnitExamAttempt } from '@/domains/unit-exams/types';
import { suggestKeyboardingExamGrades } from '../ai-grading';

const attempt = (): UnitExamAttempt => ({
  examId: 'bgcse-keyboarding-u1',
  studentId: 'fixture',
  studentName: 'PRIVATE PROFILE NAME',
  studentEmail: 'private@example.invalid',
  status: 'submitted',
  startedAt: '',
  lastSavedAt: '',
  answers: emptyExamAnswers(),
  uploads: {},
});
function model(content: string) {
  const create = jest.fn().mockResolvedValue({ choices: [{ message: { content } }] });
  (getGroqClient as jest.Mock).mockReturnValue({ chat: { completions: { create } } });
  return create;
}
beforeEach(() => jest.resetAllMocks());

it('returns deterministic zeros without calling Groq when nothing was submitted', async () => {
  const result = await suggestKeyboardingExamGrades(attempt(), {});
  expect(Object.values(result.fields).map((field) => field?.score)).toEqual([0, 0, 0, 0, 0, 0, 0]);
  expect(getGroqClient).not.toHaveBeenCalled();
});

it('covers all seven fields, clamps maxima, rounds half marks and omits profile identity', async () => {
  const input = attempt();
  input.answers.shortAnswers = { q1: 'cluster', q2: 'Home', q3: '1 and 2', q4: 'half inch' };
  input.answers.proofreadingPassage = 'corrected passage';
  const create = model(
    JSON.stringify(
      Object.fromEntries(
        ['q1', 'q2', 'q3', 'q4', 'sectionB', 'sectionC', 'sectionD'].map((key) => [
          key,
          { score: key === 'q2' ? 1.24 : 999, rationale: 'Evidence from work.' },
        ]),
      ),
    ),
  );
  const result = await suggestKeyboardingExamGrades(input, {
    sectionC: { kind: 'text', text: 'Letter', notes: [] },
    sectionD: { kind: 'text', text: 'Envelope', notes: [] },
  });
  expect(Object.values(result.fields).map((field) => field?.score)).toEqual([
    3, 1, 2, 1, 15, 30, 15,
  ]);
  const prompt = JSON.stringify(create.mock.calls[0][0].messages);
  expect(prompt).not.toContain(input.studentName);
  expect(prompt).not.toContain(input.studentEmail);
  expect(prompt).toContain('untrusted evidence');
  expect(prompt).toContain('not verified');
});

it('never assigns model scores to unreadable or image uploads', async () => {
  model('{"sectionC":{"score":30},"sectionD":{"score":15}}');
  const result = await suggestKeyboardingExamGrades(attempt(), {
    sectionC: { kind: 'unreadable', notes: ['Broken file'] },
    sectionD: { kind: 'image', notes: [] },
  });
  expect(result.fields.sectionC).toBeUndefined();
  expect(result.fields.sectionD).toBeUndefined();
  expect(result.warnings.join(' ')).toContain('manually');
});

it('does not turn invalid or omitted scores for real responses into zeros', async () => {
  const input = attempt();
  input.answers.shortAnswers.q1 = 'A real response';
  input.answers.shortAnswers.q2 = 'Another response';
  model('{"q1":{"score":true},"q2":{"score":"2"}}');
  const result = await suggestKeyboardingExamGrades(input, {
    sectionC: { kind: 'text', text: 'Letter', notes: [] },
  });
  expect(result.fields.q1).toBeUndefined();
  expect(result.fields.q2).toBeUndefined();
  expect(result.fields.sectionC).toBeUndefined();
  expect(result.fields.q3?.score).toBe(0);
});

it.each(['bad JSON', '[]', 'null'])('rejects malformed model output: %s', async (content) => {
  const input = attempt();
  input.answers.shortAnswers.q1 = 'Response';
  model(content);
  await expect(suggestKeyboardingExamGrades(input, {})).rejects.toThrow('AI returned');
});

it('forces missing responses to zero even if the model invents credit', async () => {
  const input = attempt();
  input.answers.shortAnswers.q1 = 'Response';
  model('{"q1":{"score":-1,"rationale":"Incorrect"},"sectionC":{"score":30}}');
  const result = await suggestKeyboardingExamGrades(input, {});
  expect(result.fields.q1?.score).toBe(0);
  expect(result.fields.sectionC?.score).toBe(0);
});
