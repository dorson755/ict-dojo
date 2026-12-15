import type { ExamScoreOverrides } from './types';

const MAX_NOTE_LENGTH = 500;

function clampMark(value: unknown, max: number): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  return Math.max(0, Math.min(max, Math.round(value * 100) / 100));
}

/**
 * Cleans overrides coming from the grading form. Unknown question ids are
 * dropped, marks are clamped to their per-question maximum, and the final
 * score is clamped to the exam maximum. Returns undefined when nothing is
 * set so attempts stay free of empty override records.
 */
export function sanitizeScoreOverrides(
  raw: ExamScoreOverrides | undefined,
  questionMaxes: Record<string, number>,
  finalScoreMax: number,
): ExamScoreOverrides | undefined {
  if (!raw) return undefined;

  const questions: Record<string, number> = {};
  let hasQuestion = false;
  for (const [id, max] of Object.entries(questionMaxes)) {
    const clamped = clampMark(raw.questions?.[id], max);
    if (clamped !== undefined) {
      questions[id] = clamped;
      hasQuestion = true;
    }
  }

  const finalScore = clampMark(raw.finalScore, finalScoreMax);
  const note = typeof raw.note === 'string' ? raw.note.trim().slice(0, MAX_NOTE_LENGTH) : '';

  if (!hasQuestion && finalScore === undefined && !note) return undefined;
  return {
    ...(hasQuestion ? { questions } : {}),
    ...(finalScore !== undefined ? { finalScore } : {}),
    ...(note ? { note } : {}),
  };
}

/** Reads back the effective mark for one auto-graded question. */
export function overrideOr(
  overrides: ExamScoreOverrides | undefined,
  id: string,
  max: number,
  automatic: number,
): number {
  const value = clampMark(overrides?.questions?.[id], max);
  return value !== undefined ? value : automatic;
}
