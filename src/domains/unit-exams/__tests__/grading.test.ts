import {
  SECTION_B_EXPECTED,
  TYPING_SPEED_PASSAGE,
  emptyExamAnswers,
} from '../keyboarding-exam';
import { computeTotalGrade, scoreKeyboardingExam, scoreSectionB } from '../grading';

describe('keyboarding unit exam grading', () => {
  it('scores full marks for exact multiple choice, matching, and section B answers', () => {
    const answers = emptyExamAnswers();
    answers.multipleChoice = {
      q5: 'B',
      q6: 'A',
      q7: 'B',
      q8: 'C',
      q9: 'B',
      q10: 'B',
    };
    answers.matching = {
      caret: 'Insert',
      strikethrough: 'Delete text',
      doubleUnderline: 'Capitalize letter',
      wavyUnderline: 'Transpose letters',
    };
    answers.proofreadingPassage = SECTION_B_EXPECTED;

    const breakdown = scoreKeyboardingExam(answers);
    expect(breakdown.multipleChoiceScore).toBe(6);
    expect(breakdown.matchingScore).toBe(4);
    expect(breakdown.sectionBScore).toBe(15);
    expect(breakdown.sectionBExact).toBe(true);
    expect(breakdown.autoSubtotal).toBe(25);
  });

  it('grants partial credit on Section B when only some sentences match', () => {
    const partial = scoreSectionB(
      'Thank you for your letter of 3 October. The course starts on Monday.',
    );
    expect(partial.exact).toBe(false);
    expect(partial.score).toBeGreaterThan(0);
    expect(partial.score).toBeLessThan(15);
  });

  it('computes total grade combining auto-graded and teacher-graded sections', () => {
    const answers = emptyExamAnswers();
    answers.multipleChoice = { q5: 'B', q6: 'A', q7: 'B', q8: 'C', q9: 'B', q10: 'B' };
    answers.matching = {
      caret: 'insert',
      strikethrough: 'delete',
      doubleUnderline: 'capitalize',
      wavyUnderline: 'transpose',
    };
    answers.proofreadingPassage = SECTION_B_EXPECTED;
    const auto = scoreKeyboardingExam(answers);

    const total = computeTotalGrade(auto, {
      q1: 3,
      q2: 2,
      q3: 2,
      q4: 1,
      sectionC: 28,
      sectionD: 14,
    });
    expect(total.manualComplete).toBe(true);
    expect(total.total).toBe(75);
    expect(total.maxTotal).toBe(78);
  });

  it('uses only standard keyboard ASCII characters in the 2-minute typing passage', () => {
    expect(/^[\x20-\x7e]+$/.test(TYPING_SPEED_PASSAGE)).toBe(true);
    expect(TYPING_SPEED_PASSAGE.split(/\s+/).length).toBeGreaterThan(240);
  });
});
