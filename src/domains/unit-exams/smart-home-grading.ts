import { MAX_TEXT, SMART_HOME_EXAM_META, cleanText } from './smart-home-exam';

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
    label: 'Smart feature and location named in one sentence',
    max: 3,
  },
  { id: 'b1' as const, part: 'B', label: 'Blink works in the simulator', max: 3 },
  { id: 'b2' as const, part: 'B', label: 'Delay changed, with a reason given', max: 3 },
  { id: 'b3' as const, part: 'B', label: 'Pattern created', max: 5 },
  { id: 'b4' as const, part: 'B', label: 'Two LEDs take turns', max: 5 },
  { id: 'c1' as const, part: 'C', label: 'Title and introduction', max: 2 },
  { id: 'c2' as const, part: 'C', label: 'Both screenshots included', max: 2 },
  { id: 'c3' as const, part: 'C', label: 'Two-sentence feature description', max: 2 },
  { id: 'c4' as const, part: 'C', label: 'Descriptive link wording', max: 1 },
  { id: 'c5' as const, part: 'C', label: 'Readable text with strong contrast', max: 1 },
] as const;

export type SmartHomeCriterionId = (typeof SMART_HOME_CRITERIA)[number]['id'];

export type SmartHomeTeacherGrades = Partial<Record<SmartHomeCriterionId, number>> & {
  bonus?: number;
  feedback?: string;
  gradedBy?: string;
  gradedAt?: string;
};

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
  out.feedback = cleanText(grades.feedback, MAX_TEXT).trim();
  return out;
}

function clampMark(value: unknown, max: number): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  return Math.max(0, Math.min(max, Math.round(value * 2) / 2));
}

export function computeSmartHomeGrade(grades: SmartHomeTeacherGrades | undefined): {
  core: number;
  bonus: number;
  total: number;
  coreMax: number;
  maxTotal: number;
  parts: Record<'A' | 'B' | 'C', number>;
  manualComplete: boolean;
} {
  const parts = { A: 0, B: 0, C: 0 };
  let core = 0;
  let manualComplete = true;
  for (const criterion of SMART_HOME_CRITERIA) {
    const mark = grades?.[criterion.id];
    if (mark === undefined) {
      manualComplete = false;
      continue;
    }
    core += mark;
    parts[criterion.part] += mark;
  }
  const bonus = Math.min(grades?.bonus ?? 0, SMART_HOME_EXAM_META.maxBonus);
  return {
    core,
    bonus,
    total: core + bonus,
    coreMax: SMART_HOME_EXAM_META.totalMarks,
    maxTotal: SMART_HOME_EXAM_META.totalMarks + SMART_HOME_EXAM_META.maxBonus,
    parts,
    manualComplete,
  };
}

export const SMART_HOME_SAMPLE_SOLUTION = `#define LED 2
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
