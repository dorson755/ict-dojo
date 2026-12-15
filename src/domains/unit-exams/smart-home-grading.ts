import {
  MAX_TEXT,
  SMART_HOME_CHOICE_QUESTIONS,
  SMART_HOME_EXAM_META,
  cleanText,
  type SmartHomeChoiceId,
  type SmartHomeExamAnswers,
} from './smart-home-exam';
import { overrideOr, sanitizeScoreOverrides } from './overrides';
import type { ExamScoreOverrides } from './types';

// Teacher-only marking data. Keep this module out of student-facing client components.

export const SMART_HOME_CRITERIA = [
  {
    id: 'a1' as const,
    part: 'A',
    label: 'Floor plan or room screenshot shows door, labels, and items',
    max: 3,
  },
  {
    id: 'a2' as const,
    part: 'A',
    label: 'Smart light and location named in one sentence',
    max: 3,
  },
  { id: 'b1' as const, part: 'B', label: 'Blink works in the simulator', max: 3 },
  { id: 'b2' as const, part: 'B', label: 'Delay changed, with a reason given', max: 3 },
  { id: 'b3' as const, part: 'B', label: 'Pattern created', max: 5 },
  {
    id: 'b4' as const,
    part: 'B',
    label: "Two lights alternate on the student's own timing, with a both-off gap",
    max: 5,
  },
  { id: 'c1' as const, part: 'C', label: 'Title and introduction', max: 2 },
  { id: 'c2' as const, part: 'C', label: 'Both screenshots included', max: 2 },
  { id: 'c4' as const, part: 'C', label: 'Descriptive link wording', max: 1 },
  { id: 'c5' as const, part: 'C', label: 'Readable text with strong contrast', max: 1 },
  {
    id: 'qa3' as const,
    part: 'A',
    label: 'Question: three things a good floor plan includes',
    max: 2,
    question: true,
  },
  {
    id: 'qb5' as const,
    part: 'B',
    label: 'Question: find and fix the bug',
    max: 2,
    question: true,
  },
  {
    id: 'qb6' as const,
    part: 'B',
    label: 'Question: why LED2 never lights',
    max: 1,
    question: true,
  },
  {
    id: 'qc3' as const,
    part: 'C',
    label: 'Question: visitor journey steps',
    max: 2,
    question: true,
  },
] as const;

/** Index of the correct option for each multiple-choice question (1 mark each). */
export const SMART_HOME_CHOICE_KEY: Record<SmartHomeChoiceId, number> = {
  qa1: 0,
  qa2: 2,
  qb1: 3,
  qb2: 1,
  qb3: 2,
  qb4: 1,
  qc1: 2,
  qc2: 3,
};

export const SMART_HOME_MODEL_ANSWERS: Record<'qa3' | 'qb5' | 'qb6' | 'qc3', string> = {
  qa3: 'Any three of: walls that form clear rooms, a main entry door, doors or hallways so every room can be reached, a label on each room, suitable furniture or appliances, a clear path through each room. 2 marks for three correct, 1 mark for one or two.',
  qb5: 'The semicolon is missing after pinMode(LED, OUTPUT). Fix: add ; at the end of that line. 1 mark for the problem, 1 mark for the fix.',
  qb6: 'The pin number in the code (15) does not match the circuit (pin 4), so the code switches the wrong pin. Change it to #define LED2 4.',
  qc3: 'Steps in a sensible order that match a real page, for example: read the title and introduction, look at the floor plan screenshot, look at the Wokwi screenshot, then follow the descriptive link. 2 marks for clear ordered steps, 1 mark for steps that are vague or out of order.',
};

export function scoreSmartHomeChoices(answers: Pick<SmartHomeExamAnswers, 'choices'> | undefined) {
  const parts = { A: 0, B: 0, C: 0 };
  const correct: Partial<Record<SmartHomeChoiceId, boolean>> = {};
  let score = 0;
  for (const q of SMART_HOME_CHOICE_QUESTIONS) {
    const ok = answers?.choices?.[q.id] === SMART_HOME_CHOICE_KEY[q.id];
    correct[q.id] = ok;
    if (ok) {
      score += q.marks;
      parts[q.part] += q.marks;
    }
  }
  const max = SMART_HOME_CHOICE_QUESTIONS.reduce((sum, q) => sum + q.marks, 0);
  return { score, max, parts, correct };
}

export type SmartHomeCriterionId = (typeof SMART_HOME_CRITERIA)[number]['id'];

export type SmartHomeTeacherGrades = Partial<Record<SmartHomeCriterionId, number>> & {
  bonus?: number;
  overrides?: ExamScoreOverrides;
  feedback?: string;
  gradedBy?: string;
  gradedAt?: string;
};

/** Maximum mark for each auto-marked choice question, for teacher overrides. */
export const SMART_HOME_CHOICE_MAXES: Record<string, number> = Object.fromEntries(
  SMART_HOME_CHOICE_QUESTIONS.map((q) => [q.id, q.marks]),
);

export const SMART_HOME_FINAL_MAX = SMART_HOME_EXAM_META.totalMarks + SMART_HOME_EXAM_META.maxBonus;

export function sanitizeSmartHomeGrades(
  grades: Partial<SmartHomeTeacherGrades>,
): Omit<SmartHomeTeacherGrades, 'gradedBy' | 'gradedAt'> {
  const out: Omit<SmartHomeTeacherGrades, 'gradedBy' | 'gradedAt'> = {};
  for (const criterion of SMART_HOME_CRITERIA) {
    const clamped = clampMark(grades[criterion.id], criterion.max);
    if (clamped !== undefined) out[criterion.id] = clamped;
  }
  const bonus = clampMark(grades.bonus, SMART_HOME_EXAM_META.maxBonus);
  if (bonus !== undefined) out.bonus = bonus;
  const overrides = sanitizeScoreOverrides(
    grades.overrides,
    SMART_HOME_CHOICE_MAXES,
    SMART_HOME_FINAL_MAX,
  );
  if (overrides) out.overrides = overrides;
  out.feedback = cleanText(grades.feedback, MAX_TEXT).trim();
  return out;
}

function clampMark(value: unknown, max: number): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  return Math.max(0, Math.min(max, Math.round(value * 2) / 2));
}

export function computeSmartHomeGrade(
  grades: SmartHomeTeacherGrades | undefined,
  answers: Pick<SmartHomeExamAnswers, 'choices'> | undefined,
): {
  core: number;
  bonus: number;
  total: number;
  coreMax: number;
  maxTotal: number;
  parts: Record<'A' | 'B' | 'C', number>;
  practical: number;
  questions: number;
  choiceScore: number;
  manualComplete: boolean;
  finalOverridden: boolean;
} {
  const choices = scoreSmartHomeChoices(answers);
  const overrides = grades?.overrides;
  const parts = { A: 0, B: 0, C: 0 };
  let choiceScore = 0;
  for (const q of SMART_HOME_CHOICE_QUESTIONS) {
    const mark = overrideOr(overrides, q.id, q.marks, choices.correct[q.id] ? q.marks : 0);
    choiceScore += mark;
    parts[q.part] += mark;
  }
  let practical = 0;
  let written = 0;
  let manualComplete = true;
  for (const criterion of SMART_HOME_CRITERIA) {
    const mark = grades?.[criterion.id];
    if (mark === undefined) {
      manualComplete = false;
      continue;
    }
    if ('question' in criterion) written += mark;
    else practical += mark;
    parts[criterion.part] += mark;
  }
  const bonus = Math.min(grades?.bonus ?? 0, SMART_HOME_EXAM_META.maxBonus);
  const finalOverride = overrides?.finalScore;
  const maxTotal = SMART_HOME_EXAM_META.totalMarks + SMART_HOME_EXAM_META.maxBonus;
  // With a final-score override, keep core + bonus = total true so every
  // display stays consistent: the core absorbs the override minus the bonus.
  const core =
    finalOverride !== undefined
      ? Math.max(0, Math.min(maxTotal, finalOverride) - bonus)
      : practical + written + choiceScore;
  return {
    core,
    bonus,
    total: core + bonus,
    practical,
    questions: written + choiceScore,
    choiceScore,
    coreMax: SMART_HOME_EXAM_META.totalMarks,
    maxTotal,
    parts,
    manualComplete,
    finalOverridden: finalOverride !== undefined,
  };
}

// Example task 4 answer: porch light (pin 2) on longer than the hallway light
// (pin 4), with a short gap where both are off between turns.
export const SMART_HOME_SAMPLE_SOLUTION = `#define LED 2
#define LED2 4

void setup() {
  pinMode(LED, OUTPUT);
  pinMode(LED2, OUTPUT);
}

void loop() {
  digitalWrite(LED, HIGH);
  digitalWrite(LED2, LOW);
  delay(1200);

  digitalWrite(LED, LOW);
  delay(200);

  digitalWrite(LED2, HIGH);
  delay(500);

  digitalWrite(LED2, LOW);
  delay(200);
}`;

/** Code in the 2-LED starter project, so teachers can see whether task 4 was changed. */
export const SMART_HOME_TWO_LED_STARTER = `#define LED 2
#define LED2 4

void setup() {
  pinMode(LED, OUTPUT);
  pinMode(LED2, OUTPUT);
}

void loop() {
  digitalWrite(LED, HIGH);
  digitalWrite(LED2, LOW);
  delay(500);
  digitalWrite(LED, LOW);
  digitalWrite(LED2, HIGH);
  delay(500);
}`;
