import { overrideOr, sanitizeScoreOverrides } from '../overrides';

describe('score overrides', () => {
  it('drops unknown question ids and clamps marks to their maximum', () => {
    const clean = sanitizeScoreOverrides(
      { questions: { q5: 2, q6: 0.5, bogus: 5 }, finalScore: 99 },
      { q5: 1, q6: 1 },
      78,
    );
    expect(clean).toEqual({ questions: { q5: 1, q6: 0.5 }, finalScore: 78 });
  });

  it('keeps a note and returns undefined when nothing is set', () => {
    expect(sanitizeScoreOverrides(undefined, { q5: 1 }, 78)).toBeUndefined();
    expect(sanitizeScoreOverrides({ questions: {} }, { q5: 1 }, 78)).toBeUndefined();
    expect(sanitizeScoreOverrides({ finalScore: undefined }, { q5: 1 }, 78)).toBeUndefined();
    expect(sanitizeScoreOverrides({ note: '  accepted on review  ' }, { q5: 1 }, 78)).toEqual({
      note: 'accepted on review',
    });
  });

  it('caps the note length', () => {
    const clean = sanitizeScoreOverrides({ note: 'x'.repeat(600) }, {}, 78);
    expect(clean?.note).toHaveLength(500);
  });

  it('uses the override mark when present and the automatic mark otherwise', () => {
    expect(overrideOr({ questions: { q5: 0 } }, 'q5', 1, 1)).toBe(0);
    expect(overrideOr({ questions: { q5: 9 } }, 'q5', 1, 1)).toBe(1);
    expect(overrideOr(undefined, 'q5', 1, 1)).toBe(1);
    expect(overrideOr({ questions: {} }, 'q5', 1, 0)).toBe(0);
  });
});
