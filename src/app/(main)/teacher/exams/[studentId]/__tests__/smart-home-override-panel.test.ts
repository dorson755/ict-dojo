/**
 * @jest-environment jsdom
 */
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import SmartHomeGradingFormClient from '../SmartHomeGradingFormClient';
import { SMART_HOME_SAMPLE_SOLUTION } from '@/domains/unit-exams/smart-home-grading';
import { emptySmartHomeAnswers, type SmartHomeAttempt } from '@/domains/unit-exams/smart-home-exam';
import { saveSmartHomeTeacherGrades } from '../../actions';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: jest.fn(), push: jest.fn(), replace: jest.fn() }),
}));
jest.mock('../../actions', () => ({
  saveSmartHomeTeacherGrades: jest.fn().mockResolvedValue({ ok: true }),
  reopenStudentExam: jest.fn().mockResolvedValue({ ok: true }),
}));
jest.mock('../../teacher-exams.module.css', () => ({}));

// qa2 is the only answered-but-wrong choice (key is 2), so its auto mark is 0.
const attempt: SmartHomeAttempt = {
  examId: 'hs-smart-home-showcase',
  studentId: 'fixture-student',
  studentName: 'Isolated QA Student',
  status: 'submitted',
  startedAt: '2026-12-14T09:00:00.000Z',
  lastSavedAt: '2026-12-14T10:00:00.000Z',
  submittedAt: '2026-12-14T10:00:00.000Z',
  elapsedSeconds: 3600,
  answers: {
    ...emptySmartHomeAnswers(),
    choices: { qa1: 0, qa2: 1, qb1: 3, qb2: 1, qc2: 3 },
    written: { qa3: 'Walls, a door, and labels.', qb5: 'Add the missing semicolon.' },
  },
  uploads: {},
  teacherGrades: { a1: 3, feedback: 'Existing feedback' },
};

function setInput(id: string, value: string) {
  const input = document.getElementById(id) as HTMLInputElement;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

describe('SmartHomeGradingFormClient score overrides', () => {
  let container: HTMLElement;
  let root: Root;

  beforeEach(async () => {
    jest.clearAllMocks();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(
        createElement(SmartHomeGradingFormClient, {
          attempt,
          links: {},
          sampleSolution: SMART_HOME_SAMPLE_SOLUTION,
        }),
      );
    });
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('renders an override input for every auto-marked question plus the final score', () => {
    expect(document.getElementById('override-qa2')).not.toBeNull();
    expect(document.getElementById('override-final')).not.toBeNull();
    expect(document.getElementById('override-note')).not.toBeNull();
    expect(document.body.textContent).toContain('Automatic mark: 0 / 1');
    expect(document.body.textContent).toContain('Automatic mark: 1 / 1');
  });

  it('updates the live total from question and final overrides', async () => {
    // Base: criterion a1 = 3 plus 4 auto-marked choices = 7.
    expect(document.body.textContent).toContain('Total: 7 / 43');

    setInput('override-qa2', '1');
    expect(document.body.textContent).toContain('Total: 8 / 43');

    setInput('override-final', '40');
    expect(document.body.textContent).toContain('Total: 40 / 43');
    expect(document.body.textContent).toContain('override');
  });

  it('saves the overrides with the grades', async () => {
    setInput('override-qa2', '1');
    setInput('override-final', '40');
    setInput('override-note', 'Answer accepted on review.');
    const save = document.querySelector('form button[type="submit"]') as HTMLButtonElement;
    await act(async () => {
      save.click();
    });
    expect(saveSmartHomeTeacherGrades).toHaveBeenCalledWith(
      'fixture-student',
      expect.objectContaining({
        a1: 3,
        feedback: 'Existing feedback',
        overrides: {
          questions: { qa2: 1 },
          finalScore: 40,
          note: 'Answer accepted on review.',
        },
      }),
    );
  });

  it('omits overrides from the saved payload when every box is blank', async () => {
    const save = document.querySelector('form button[type="submit"]') as HTMLButtonElement;
    await act(async () => {
      save.click();
    });
    const payload = (saveSmartHomeTeacherGrades as jest.Mock).mock.calls[0][1];
    expect(payload.overrides).toBeUndefined();
  });
});
