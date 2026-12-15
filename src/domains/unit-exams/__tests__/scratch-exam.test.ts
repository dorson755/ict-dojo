import {
  computeScratchTotalGrade,
  emptyScratchExamAnswers,
  scoreScratchExam,
} from '../scratch-exam';

describe('middle school scratch & esp32 exam grading', () => {
  it('auto-scores Part A1, A2, B1, B3, and D3 for 18/18 marks', () => {
    const answers = emptyScratchExamAnswers();
    answers.a1 = {
      q1: 'Script Area',
      q2: 'Stage',
      q3: 'Block Palette',
      q4: 'Green Flag (Start)',
      q5: 'Sprite Pane',
    };
    answers.a2 = {
      motion: 'c',
      looks: 'd',
      sound: 'e',
      events: 'b',
      sensing: 'a',
    };
    answers.b1 = {
      toothpaste: '1',
      clean: '2',
      rinse: '3',
    };
    answers.b3 = {
      i: 'b',
      ii: 'b',
      iii: 'b',
    };
    answers.d3 = 'Faster';

    const auto = scoreScratchExam(answers);
    expect(auto.a1Score).toBe(5);
    expect(auto.a2Score).toBe(5);
    expect(auto.b1Score).toBe(3);
    expect(auto.b3Score).toBe(3);
    expect(auto.d3Score).toBe(2);
    expect(auto.autoSubtotal).toBe(18);
  });

  it('computes total score out of 50 combining auto and teacher grades', () => {
    const answers = emptyScratchExamAnswers();
    answers.a1 = {
      q1: 'Script Area',
      q2: 'Stage',
      q3: 'Block Palette',
      q4: 'Green Flag (Start)',
      q5: 'Sprite Pane',
    };
    answers.a2 = { motion: 'c', looks: 'd', sound: 'e', events: 'b', sensing: 'a' };
    answers.b1 = { toothpaste: '1', clean: '2', rinse: '3' };
    answers.b3 = { i: 'b', ii: 'b', iii: 'b' };
    answers.d3 = 'Faster';

    const auto = scoreScratchExam(answers);
    const total = computeScratchTotalGrade(auto, {
      b2: 4,
      c1: 6,
      c2: 7,
      c3: 6,
      d1: 2,
      d2: 3,
      d4: 3,
    });
    expect(total.manualComplete).toBe(true);
    expect(total.total).toBe(49);
    expect(total.maxTotal).toBe(50);
  });

  it('applies auto-section overrides and a final score override', () => {
    const answers = emptyScratchExamAnswers();
    answers.a1 = {
      q1: 'Script Area',
      q2: 'Stage',
      q3: 'Block Palette',
      q4: 'Green Flag (Start)',
      q5: 'Sprite Pane',
    };
    answers.a2 = { motion: 'c', looks: 'd', sound: 'e', events: 'b', sensing: 'a' };
    answers.b1 = { toothpaste: '1', clean: '2', rinse: '3' };
    answers.b3 = { i: 'b', ii: 'b', iii: 'b' };
    answers.d3 = 'Faster';
    const auto = scoreScratchExam(answers);

    // Auto 18 with a1 cut from 5 to 3, d3 re-awarded at 2 (no change).
    const sectionOverride = computeScratchTotalGrade(auto, {
      b2: 4,
      c1: 6,
      c2: 7,
      c3: 6,
      d1: 2,
      d2: 3,
      d4: 3,
      overrides: { questions: { a1: 3, d3: 2 } },
    });
    expect(sectionOverride.total).toBe(47);
    expect(sectionOverride.finalOverridden).toBe(false);

    const finalOnly = computeScratchTotalGrade(auto, {
      overrides: { finalScore: 41 },
    });
    expect(finalOnly.total).toBe(41);
    expect(finalOnly.maxTotal).toBe(50);
    expect(finalOnly.finalOverridden).toBe(true);
  });
});
