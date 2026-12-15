import {
  SECTION_A_MATCHING,
  SECTION_A_MULTIPLE_CHOICE,
  SECTION_B_EXPECTED,
} from './keyboarding-exam';
import { overrideOr } from './overrides';
import type { AutoScoreBreakdown, ExamAnswers, TeacherGrades } from './types';

function normalizeText(value: string): string {
  return value.replace(/\r\n/g, '\n').replace(/\s+/g, ' ').trim();
}

function normalizeSentence(value: string): string {
  return normalizeText(value).replace(/\s+([.,!?;:])/g, '$1');
}

const EXPECTED_SENTENCES = [
  'Thank you for your letter of 3 October.',
  'The course starts on Monday.',
  'Please confirm your attendance.',
  'We receive many enquiries about this course.',
];

export function scoreSectionB(rawAnswer: string): { score: number; exact: boolean } {
  const cleaned = normalizeSentence(rawAnswer);
  if (!cleaned) return { score: 0, exact: false };
  if (cleaned === normalizeSentence(SECTION_B_EXPECTED)) {
    return { score: 15, exact: true };
  }

  // Partial credit: check each of the 4 corrected sentences independently (3-4 marks each -> 15 max).
  let matched = 0;
  for (const sentence of EXPECTED_SENTENCES) {
    if (cleaned.includes(sentence)) {
      matched++;
    }
  }
  const partial =
    matched === 0 ? 0 : Math.min(14, Math.round((matched / EXPECTED_SENTENCES.length) * 15));
  return { score: partial, exact: false };
}

export function scoreKeyboardingExam(answers: ExamAnswers): AutoScoreBreakdown {
  const multipleChoiceDetails: Record<string, boolean> = {};
  let multipleChoiceScore = 0;

  for (const q of SECTION_A_MULTIPLE_CHOICE) {
    const selected = answers.multipleChoice[q.id];
    const correct = selected === q.correctOption;
    multipleChoiceDetails[q.id] = correct;
    if (correct) multipleChoiceScore += q.marks;
  }

  const matchingDetails: Record<string, boolean> = {};
  let matchingScore = 0;
  for (const item of SECTION_A_MATCHING) {
    const raw = (answers.matching[item.id] ?? '').trim().toLowerCase();
    const matched = item.acceptedKeywords.some((kw) => raw.includes(kw));
    matchingDetails[item.id] = matched;
    if (matched) matchingScore += 1;
  }

  const sectionB = scoreSectionB(answers.proofreadingPassage);

  return {
    multipleChoiceScore,
    multipleChoiceMax: SECTION_A_MULTIPLE_CHOICE.length,
    multipleChoiceDetails,
    matchingScore,
    matchingMax: SECTION_A_MATCHING.length,
    matchingDetails,
    sectionBScore: sectionB.score,
    sectionBMax: 15,
    sectionBExact: sectionB.exact,
    autoSubtotal: multipleChoiceScore + matchingScore + sectionB.score,
  };
}

/**
 * Maximum marks for every teacher-graded field on the keyboarding exam.
 * Shared by the save action and AI suggestion validation.
 */
export const TEACHER_GRADE_MAXES = {
  q1: 3,
  q2: 2,
  q3: 2,
  q4: 1,
  sectionBOverride: 15,
  sectionC: 30,
  sectionD: 15,
} as const;

export function computeTotalGrade(
  autoScore: AutoScoreBreakdown | undefined,
  teacherGrades: TeacherGrades | undefined,
): {
  total: number;
  maxTotal: number;
  manualComplete: boolean;
  finalOverridden: boolean;
} {
  const overrides = teacherGrades?.overrides;
  const mc = SECTION_A_MULTIPLE_CHOICE.reduce(
    (sum, q) =>
      sum +
      overrideOr(overrides, q.id, q.marks, autoScore?.multipleChoiceDetails?.[q.id] ? q.marks : 0),
    0,
  );
  const matching = SECTION_A_MATCHING.reduce(
    (sum, item) =>
      sum + overrideOr(overrides, item.id, 1, autoScore?.matchingDetails?.[item.id] ? 1 : 0),
    0,
  );
  const secB = teacherGrades?.sectionBOverride ?? autoScore?.sectionBScore ?? 0;
  const q1 = teacherGrades?.q1 ?? 0;
  const q2 = teacherGrades?.q2 ?? 0;
  const q3 = teacherGrades?.q3 ?? 0;
  const q4 = teacherGrades?.q4 ?? 0;
  const secC = teacherGrades?.sectionC ?? 0;
  const secD = teacherGrades?.sectionD ?? 0;

  const manualComplete =
    teacherGrades?.q1 !== undefined &&
    teacherGrades?.q2 !== undefined &&
    teacherGrades?.q3 !== undefined &&
    teacherGrades?.q4 !== undefined &&
    teacherGrades?.sectionC !== undefined &&
    teacherGrades?.sectionD !== undefined;

  const maxTotal = 78;
  const computed = mc + matching + secB + q1 + q2 + q3 + q4 + secC + secD;
  const finalOverride = overrides?.finalScore;
  const total =
    finalOverride !== undefined ? Math.max(0, Math.min(maxTotal, finalOverride)) : computed;

  return {
    total,
    maxTotal,
    manualComplete,
    finalOverridden: finalOverride !== undefined,
  };
}

/**
 * Maximum mark for every auto-graded keyboarding question. Shared by the save
 * action (to clamp teacher overrides) and the grading form.
 */
export const KEYBOARDING_AUTO_QUESTION_MAXES: Record<string, number> = {
  ...Object.fromEntries(SECTION_A_MULTIPLE_CHOICE.map((q) => [q.id, q.marks])),
  ...Object.fromEntries(SECTION_A_MATCHING.map((item) => [item.id, 1])),
};

export const KEYBOARDING_TOTAL_MAX = 78;
