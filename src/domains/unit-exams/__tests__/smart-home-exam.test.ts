import {
  PART_C_REQUIREMENTS,
  SMART_HOME_CHOICE_QUESTIONS,
  SMART_HOME_EXAM_META,
  SMART_HOME_PART_MAX,
  SMART_HOME_QUESTIONS,
  SMART_HOME_REQUIRED_EVIDENCE,
  emptySmartHomeAnswers,
  normalizeSmartHomeAnswers,
  sanitizeSmartHomeAnswers,
  smartHomeProgress,
  type SmartHomeAttempt,
} from '../smart-home-exam';
import {
  SMART_HOME_CHOICE_KEY,
  SMART_HOME_CRITERIA,
  SMART_HOME_MODEL_ANSWERS,
  computeSmartHomeGrade,
  sanitizeSmartHomeGrades,
  scoreSmartHomeChoices,
} from '../smart-home-grading';

const allCorrect = Object.fromEntries(
  SMART_HOME_CHOICE_QUESTIONS.map((q) => [q.id, SMART_HOME_CHOICE_KEY[q.id]]),
);

function allAnswered() {
  return {
    ...emptySmartHomeAnswers(),
    featureSentence: 'Porch light at the front door.',
    delayReason: 'Slow is calm.',
    choices: allCorrect,
    written: {
      qa3: 'Walls, door, labels',
      qb5: 'Missing ;',
      qb6: 'Wrong pin',
      qc3: 'Title, plan, link',
    },
  };
}

function upload(section: keyof SmartHomeAttempt['uploads']) {
  return {
    section,
    key: `submissions/hs-smart-home-showcase/s1/${section}/x.png`,
    filename: 'x.png',
    size: 10,
    contentType: 'image/png',
    uploadedAt: '2026-12-10T10:00:00Z',
  };
}

describe('Smart Home Showcase exam definition', () => {
  it('keeps the practical at A 6, B 16, C 6 = 28', () => {
    const byPart = { A: 0, B: 0, C: 0 };
    for (const c of SMART_HOME_CRITERIA) if (!('question' in c)) byPart[c.part] += c.max;
    expect(byPart).toEqual({ A: 6, B: 16, C: 6 });
    expect(SMART_HOME_EXAM_META.practicalMarks).toBe(28);
  });

  it('does not ask the showcase page to describe the smart feature', () => {
    expect(PART_C_REQUIREMENTS.map((r) => r.id)).toEqual([
      'titleIntro',
      'screenshots',
      'link',
      'contrast',
    ]);
    expect(SMART_HOME_CRITERIA.map((c) => c.id as string)).not.toContain('c3');
    // Stale ticks from a draft saved before the requirement was removed are dropped.
    const clean = sanitizeSmartHomeAnswers({ partCDone: { description: true, link: true } });
    expect(clean.partCDone).toEqual({ link: true });
  });

  it('adds 15 question marks spread across the parts', () => {
    const byPart = { A: 0, B: 0, C: 0 };
    for (const q of SMART_HOME_QUESTIONS) byPart[q.part] += q.marks;
    expect(byPart).toEqual({ A: 4, B: 7, C: 4 });
    expect(SMART_HOME_EXAM_META.questionMarks).toBe(15);
    expect(SMART_HOME_EXAM_META.totalMarks).toBe(43);
    expect(SMART_HOME_PART_MAX).toEqual({ A: 10, B: 23, C: 10 });
    // Written questions are teacher-marked criteria with matching marks and model answers.
    for (const q of SMART_HOME_QUESTIONS) {
      if (q.kind !== 'written') continue;
      const criterion = SMART_HOME_CRITERIA.find((c) => c.id === q.id);
      expect(criterion?.max).toBe(q.marks);
      expect(SMART_HOME_MODEL_ANSWERS[q.id]).toBeTruthy();
    }
  });

  it('has a valid answer key that does not follow one position', () => {
    for (const q of SMART_HOME_CHOICE_QUESTIONS) {
      expect(SMART_HOME_CHOICE_KEY[q.id]).toBeLessThan(q.options.length);
      expect(new Set(q.options).size).toBe(q.options.length);
    }
    expect(new Set(Object.values(SMART_HOME_CHOICE_KEY)).size).toBeGreaterThanOrEqual(3);
  });

  it('requires a screenshot for each Part B task plus the floor plan and website', () => {
    expect(SMART_HOME_REQUIRED_EVIDENCE).toEqual([
      'smartFloorPlan',
      'smartWokwi',
      'smartWokwiPattern',
      'smartWokwiTurns',
      'smartWebsite',
    ]);
  });

  it('auto-marks multiple choice', () => {
    expect(scoreSmartHomeChoices({ choices: allCorrect })).toMatchObject({ score: 8, max: 8 });
    const wrong = scoreSmartHomeChoices({ choices: { qa1: 3, qb2: SMART_HOME_CHOICE_KEY.qb2 } });
    expect(wrong.score).toBe(1);
    expect(wrong.parts).toEqual({ A: 0, B: 1, C: 0 });
    expect(scoreSmartHomeChoices(undefined).score).toBe(0);
  });

  it('totals 43 core marks and caps bonus at 2 (combined 45)', () => {
    const full = Object.fromEntries(SMART_HOME_CRITERIA.map((c) => [c.id, c.max]));
    const grade = computeSmartHomeGrade({ ...full, bonus: 2 }, { choices: allCorrect });
    expect(grade).toMatchObject({
      core: 43,
      practical: 28,
      questions: 15,
      bonus: 2,
      total: 45,
      coreMax: 43,
      maxTotal: 45,
    });
    expect(grade.parts).toEqual(SMART_HOME_PART_MAX);
    expect(grade.manualComplete).toBe(true);

    const partial = computeSmartHomeGrade({ a1: 2, b4: 4 }, { choices: {} });
    expect(partial).toMatchObject({ core: 6, bonus: 0, manualComplete: false });

    const noWritten = Object.fromEntries(
      SMART_HOME_CRITERIA.filter((c) => !('question' in c)).map((c) => [c.id, c.max]),
    );
    expect(computeSmartHomeGrade(noWritten, undefined).manualComplete).toBe(false);
  });

  it('applies choice overrides and a final score override', () => {
    const full = Object.fromEntries(SMART_HOME_CRITERIA.map((c) => [c.id, c.max]));

    // No choices answered (auto 0), but the teacher awards qb1 by override.
    const overridden = computeSmartHomeGrade(
      { ...full, overrides: { questions: { qa1: 0, qb1: 1 } } },
      { choices: {} },
    );
    expect(overridden.choiceScore).toBe(1);
    expect(overridden.core).toBe(28 + 7 + 1);
    expect(overridden.questions).toBe(7 + 1);
    expect(overridden.finalOverridden).toBe(false);

    // Computed would be 45; the teacher sets the whole exam to 44 with 2 bonus.
    const finalOnly = computeSmartHomeGrade(
      { ...full, bonus: 2, overrides: { finalScore: 44 } },
      { choices: allCorrect },
    );
    expect(finalOnly).toMatchObject({
      core: 42,
      bonus: 2,
      total: 44,
      finalOverridden: true,
    });
  });

  it('sanitizes overrides inside smart home grades', () => {
    const clean = sanitizeSmartHomeGrades({
      a1: 3,
      overrides: { questions: { qa1: 5, zz: 1 }, finalScore: 99, note: ' ok ' },
    });
    expect(clean.overrides).toEqual({
      questions: { qa1: 1 },
      finalScore: 45,
      note: 'ok',
    });
  });

  it('clamps teacher marks to each criterion and the bonus limit', () => {
    const clean = sanitizeSmartHomeGrades({ a1: 9, b3: -1, c4: 0.74, bonus: 5, feedback: ' ok ' });
    expect(clean).toMatchObject({ a1: 3, b3: 0, c4: 0.5, bonus: 2, feedback: 'ok' });
    expect(clean.a2).toBeUndefined();
  });

  it('sanitizes drafts from the client', () => {
    const clean = sanitizeSmartHomeAnswers({
      featureSentence: 'Porch light',
      delayReason: 42,
      wokwiCode: 'x'.repeat(30000),
      partBDone: { blink: true, pattern: 'yes', hack: true },
      partCDone: { link: true },
      choices: { qa1: 1, qa2: 9, qb1: '2', qb2: -1, qc1: 1.5, zz: 0 },
      written: { qa3: 'Walls', qb5: 7, hack: 'x', qc3: 'y'.repeat(5000) },
      extra: 'ignored',
    });
    expect(clean.choices).toEqual({ qa1: 1 });
    expect(clean.written.qa3).toBe('Walls');
    expect(clean.written.qb5).toBeUndefined();
    expect(clean.written.qc3).toHaveLength(2000);
    expect(Object.keys(clean.written)).not.toContain('hack');
    expect(clean.featureSentence).toBe('Porch light');
    expect(clean.delayReason).toBe('');
    expect(clean.wokwiCode).toHaveLength(20000);
    expect(clean.partBDone).toEqual({ blink: true });
    expect(clean.partCDone).toEqual({ link: true });
    expect(Object.keys(clean)).not.toContain('extra');
  });

  it('normalizes partial older drafts', () => {
    const answers = normalizeSmartHomeAnswers({ featureSentence: 'Hall light' });
    expect(answers).toEqual({ ...emptySmartHomeAnswers(), featureSentence: 'Hall light' });
  });

  it('reports missing required work for the review step', () => {
    const empty = smartHomeProgress(emptySmartHomeAnswers(), {});
    expect(empty.missing).toHaveLength(10);
    expect(empty.missing).toContain('Part B questions (6 not answered)');

    const uploads = {
      smartFloorPlan: upload('smartFloorPlan'),
      smartWokwi: upload('smartWokwi'),
      smartWokwiPattern: upload('smartWokwiPattern'),
      smartWokwiTurns: upload('smartWokwiTurns'),
      smartWebsite: upload('smartWebsite'),
    };
    const done = smartHomeProgress(allAnswered(), uploads);
    expect(done.missing).toEqual([]);
    expect(done.partA.done && done.partB.done && done.partC.done).toBe(true);

    const blankWritten = smartHomeProgress(
      { ...allAnswered(), written: { ...allAnswered().written, qb6: '   ' } },
      uploads,
    );
    expect(blankWritten.missing).toEqual(['Part B questions (1 not answered)']);
    expect(blankWritten.partB.done).toBe(false);
  });
});
