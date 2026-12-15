import { SECTION_B_EXPECTED, TYPING_SPEED_PASSAGE, emptyExamAnswers } from '../keyboarding-exam';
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

  it('applies per-question overrides to auto-graded multiple choice and matching', () => {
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

    // q7 is already correct, so its override changes nothing; caret drops 1 -> 0.
    const down = computeTotalGrade(auto, {
      q1: 3,
      q2: 2,
      q3: 2,
      q4: 1,
      sectionC: 28,
      sectionD: 14,
      overrides: { questions: { q7: 1, caret: 0 } },
    });
    expect(down.total).toBe(74);
    expect(down.finalOverridden).toBe(false);

    // No answers at all: overrides alone award the auto-question marks.
    const up = computeTotalGrade(scoreKeyboardingExam(emptyExamAnswers()), {
      q1: 3,
      q2: 2,
      q3: 2,
      q4: 1,
      sectionC: 28,
      sectionD: 14,
      overrides: { questions: { q5: 1, caret: 1 } },
    });
    expect(up.total).toBe(3 + 2 + 2 + 1 + 28 + 14 + 2);
  });

  it('replaces the whole total with a final score override', () => {
    const auto = scoreKeyboardingExam(emptyExamAnswers());
    const total = computeTotalGrade(auto, {
      q1: 0,
      q2: 0,
      q3: 0,
      q4: 0,
      sectionC: 0,
      sectionD: 0,
      overrides: { finalScore: 70 },
    });
    expect(total.total).toBe(70);
    expect(total.maxTotal).toBe(78);
    expect(total.finalOverridden).toBe(true);
  });

  it('uses only standard keyboard ASCII characters in the 2-minute typing passage', () => {
    expect(/^[\x20-\x7e]+$/.test(TYPING_SPEED_PASSAGE)).toBe(true);
    expect(TYPING_SPEED_PASSAGE.split(/\s+/).length).toBeGreaterThan(240);
  });
});
