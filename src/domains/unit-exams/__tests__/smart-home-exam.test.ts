import {
  SMART_HOME_REQUIRED_EVIDENCE,
  emptySmartHomeAnswers,
  normalizeSmartHomeAnswers,
  sanitizeSmartHomeAnswers,
  smartHomeProgress,
  type SmartHomeAttempt,
} from '../smart-home-exam';
import {
  SMART_HOME_CRITERIA,
  computeSmartHomeGrade,
  sanitizeSmartHomeGrades,
} from '../smart-home-grading';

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
  it('matches the marking scheme: A 6, B 16, C 8 = 30', () => {
    const byPart = { A: 0, B: 0, C: 0 };
    for (const c of SMART_HOME_CRITERIA) byPart[c.part] += c.max;
    expect(byPart).toEqual({ A: 6, B: 16, C: 8 });
    expect(SMART_HOME_CRITERIA.map((c) => c.max)).toEqual([3, 3, 3, 3, 5, 5, 2, 2, 2, 1, 1]);
  });

  it('requires floor plan, Wokwi, and website screenshots only', () => {
    expect(SMART_HOME_REQUIRED_EVIDENCE).toEqual(['smartFloorPlan', 'smartWokwi', 'smartWebsite']);
  });

  it('totals core marks out of 30 and caps bonus at 2 (combined 32)', () => {
    const full = Object.fromEntries(SMART_HOME_CRITERIA.map((c) => [c.id, c.max]));
    const grade = computeSmartHomeGrade({ ...full, bonus: 2 });
    expect(grade).toMatchObject({ core: 30, bonus: 2, total: 32, coreMax: 30, maxTotal: 32 });
    expect(grade.parts).toEqual({ A: 6, B: 16, C: 8 });
    expect(grade.manualComplete).toBe(true);

    const partial = computeSmartHomeGrade({ a1: 2, b4: 4 });
    expect(partial).toMatchObject({ core: 6, bonus: 0, manualComplete: false });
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
      extra: 'ignored',
    });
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
    expect(empty.missing).toHaveLength(5);

    const done = smartHomeProgress(
      {
        ...emptySmartHomeAnswers(),
        featureSentence: 'Porch light at the front door.',
        delayReason: 'Slow is calm.',
      },
      {
        smartFloorPlan: upload('smartFloorPlan'),
        smartWokwi: upload('smartWokwi'),
        smartWebsite: upload('smartWebsite'),
      },
    );
    expect(done.missing).toEqual([]);
    expect(done.partA.done && done.partB.done && done.partC.done).toBe(true);
  });
});
