import type { ExamAnswers, ExamScoreOverrides, UnitExamId } from './types';
import { overrideOr } from './overrides';

export interface ScratchAutoScoreBreakdown {
  a1Score: number;
  a1Details: Record<string, boolean>;
  a2Score: number;
  a2Details: Record<string, boolean>;
  b1Score: number;
  b1Details: Record<string, boolean>;
  b3Score: number;
  b3Details: Record<string, boolean>;
  d3Score: number;
  d3Correct: boolean;
  autoSubtotal: number; // out of 18
}

export interface ScratchTeacherGrades {
  b2?: number; // 0-4
  c1?: number; // 0-6
  c2?: number; // 0-8
  c3?: number; // 0-6
  d1?: number; // 0-2
  d2?: number; // 0-3
  d4?: number; // 0-3
  overrides?: ExamScoreOverrides;
  feedback?: string;
  gradedBy?: string;
  gradedAt?: string;
}

export interface ScratchExamAnswers {
  a1: {
    q1?: string;
    q2?: string;
    q3?: string;
    q4?: string;
    q5?: string;
  };
  a2: {
    motion?: string;
    looks?: string;
    sound?: string;
    events?: string;
    sensing?: string;
  };
  b1: {
    rinse?: string;
    toothpaste?: string;
    clean?: string;
  };
  b2: {
    step1: string;
    step2: string;
    step3: string;
    step4: string;
  };
  b3: {
    i?: string;
    ii?: string;
    iii?: string;
  };
  c1: {
    q1: string;
    q2: string;
    q3: string;
  };
  c2: {
    q4: string;
    q5: string;
    q6: string;
  };
  c3: {
    q7: string;
    q8: string;
  };
  d1: string;
  d2: string;
  d3?: string;
  d4: string;
  wokwiCode: string;
}

export const SCRATCH_EXAM_ID: UnitExamId = 'ms-scratch-esp32-u1';

export const SCRATCH_EXAM_META = {
  id: SCRATCH_EXAM_ID,
  title: 'Middle School Scratch & ESP32 Practical Exam',
  subtitle:
    'Covers: Lessons 1-8 (Sequencing, Scratch Basics, Coordinates, About Me, Animate Your Name, Variables, Broadcast & Lists), the class Pong project, and the Wokwi ESP32 exercise.',
  timeLimitLabel: '50 minutes',
  totalMarks: 50,
  pongProjectUrl: 'https://scratch.mit.edu/projects/1011665724/editor/',
  wokwiProjectUrl: 'https://wokwi.com/projects/343686861529547347',
} as const;

export const SCRATCH_WORD_BANK = [
  'Stage',
  'Block Palette',
  'Script Area',
  'Green Flag (Start)',
  'Sprite Pane',
] as const;

export const PART_A1_QUESTIONS = [
  {
    id: 'q1' as const,
    number: 1,
    prompt: 'The area where you drag code blocks to build programs:',
    answer: 'Script Area',
  },
  {
    id: 'q2' as const,
    number: 2,
    prompt: 'The area where you see your project run:',
    answer: 'Stage',
  },
  {
    id: 'q3' as const,
    number: 3,
    prompt: 'The area where all the code blocks are found:',
    answer: 'Block Palette',
  },
  {
    id: 'q4' as const,
    number: 4,
    prompt: 'The button that starts your program:',
    answer: 'Green Flag (Start)',
  },
  {
    id: 'q5' as const,
    number: 5,
    prompt: 'The area where sprites are listed and managed:',
    answer: 'Sprite Pane',
  },
];

export const PART_A2_DESCRIPTIONS = [
  { key: 'a', label: 'a. Detects things like touching or distance' },
  { key: 'b', label: 'b. Controls events like when the green flag is clicked' },
  { key: 'c', label: "c. Controls a sprite's movement" },
  { key: 'd', label: 'd. Controls how a sprite looks (costume, size, speech)' },
  { key: 'e', label: 'e. Controls sounds and volume' },
] as const;

export const PART_A2_CATEGORIES = [
  { id: 'motion' as const, label: 'Motion', answer: 'c' },
  { id: 'looks' as const, label: 'Looks', answer: 'd' },
  { id: 'sound' as const, label: 'Sound', answer: 'e' },
  { id: 'events' as const, label: 'Events', answer: 'b' },
  { id: 'sensing' as const, label: 'Sensing', answer: 'a' },
];

export const PART_B1_STEPS = [
  { id: 'rinse' as const, label: 'Rinse the toothbrush', answer: '3' },
  { id: 'toothpaste' as const, label: 'Put toothpaste on the toothbrush', answer: '1' },
  { id: 'clean' as const, label: 'Use the toothbrush to clean your teeth', answer: '2' },
];

export const PART_B3_QUESTIONS = [
  {
    id: 'i' as const,
    roman: 'i',
    prompt: 'The coordinate (0, 0) is found:',
    options: [
      { key: 'a', label: 'top left' },
      { key: 'b', label: 'center of the stage' },
      { key: 'c', label: 'bottom right' },
    ],
    answer: 'b',
  },
  {
    id: 'ii' as const,
    roman: 'ii',
    prompt: 'To move a sprite UP, you must change:',
    options: [
      { key: 'a', label: 'X' },
      { key: 'b', label: 'Y' },
      { key: 'c', label: "the sprite's name" },
    ],
    answer: 'b',
  },
  {
    id: 'iii' as const,
    roman: 'iii',
    prompt: 'In Pong, the paddle stays near the BOTTOM of the stage. That means its Y position is:',
    options: [
      { key: 'a', label: 'a large positive number' },
      { key: 'b', label: 'a large negative number' },
      { key: 'c', label: 'always 0' },
    ],
    answer: 'b',
  },
];

export function emptyScratchExamAnswers(): ScratchExamAnswers {
  return {
    a1: {},
    a2: {},
    b1: {},
    b2: { step1: '', step2: '', step3: '', step4: '' },
    b3: {},
    c1: { q1: '', q2: '', q3: '' },
    c2: { q4: '', q5: '', q6: '' },
    c3: { q7: '', q8: '' },
    d1: '',
    d2: '',
    d4: '',
    wokwiCode: '',
  };
}

export function scoreScratchExam(answers: ScratchExamAnswers): ScratchAutoScoreBreakdown {
  const a1Details: Record<string, boolean> = {};
  let a1Score = 0;
  for (const q of PART_A1_QUESTIONS) {
    const ok = (answers.a1?.[q.id] ?? '').trim() === q.answer;
    a1Details[q.id] = ok;
    if (ok) a1Score += 1;
  }

  const a2Details: Record<string, boolean> = {};
  let a2Score = 0;
  for (const cat of PART_A2_CATEGORIES) {
    const ok = (answers.a2?.[cat.id] ?? '').trim().toLowerCase() === cat.answer;
    a2Details[cat.id] = ok;
    if (ok) a2Score += 1;
  }

  const b1Details: Record<string, boolean> = {};
  let b1Score = 0;
  for (const step of PART_B1_STEPS) {
    const ok = (answers.b1?.[step.id] ?? '').trim() === step.answer;
    b1Details[step.id] = ok;
    if (ok) b1Score += 1;
  }

  const b3Details: Record<string, boolean> = {};
  let b3Score = 0;
  for (const q of PART_B3_QUESTIONS) {
    const ok = (answers.b3?.[q.id] ?? '').trim().toLowerCase() === q.answer;
    b3Details[q.id] = ok;
    if (ok) b3Score += 1;
  }

  const d3Correct = (answers.d3 ?? '').trim().toLowerCase() === 'faster';
  const d3Score = d3Correct ? 2 : 0;

  return {
    a1Score,
    a1Details,
    a2Score,
    a2Details,
    b1Score,
    b1Details,
    b3Score,
    b3Details,
    d3Score,
    d3Correct,
    autoSubtotal: a1Score + a2Score + b1Score + b3Score + d3Score,
  };
}

/**
 * Maximum mark for every auto-graded scratch section. Shared by the save
 * action (to clamp teacher overrides) and the grading form.
 */
export const SCRATCH_AUTO_SECTION_MAXES = {
  a1: 5,
  a2: 5,
  b1: 3,
  b3: 3,
  d3: 2,
} as const;

export const SCRATCH_TOTAL_MAX = 50;

export function computeScratchTotalGrade(
  auto: ScratchAutoScoreBreakdown | undefined,
  teacher: ScratchTeacherGrades | undefined,
): { total: number; maxTotal: number; manualComplete: boolean; finalOverridden: boolean } {
  const overrides = teacher?.overrides;
  const autoPart =
    overrideOr(overrides, 'a1', SCRATCH_AUTO_SECTION_MAXES.a1, auto?.a1Score ?? 0) +
    overrideOr(overrides, 'a2', SCRATCH_AUTO_SECTION_MAXES.a2, auto?.a2Score ?? 0) +
    overrideOr(overrides, 'b1', SCRATCH_AUTO_SECTION_MAXES.b1, auto?.b1Score ?? 0) +
    overrideOr(overrides, 'b3', SCRATCH_AUTO_SECTION_MAXES.b3, auto?.b3Score ?? 0) +
    overrideOr(overrides, 'd3', SCRATCH_AUTO_SECTION_MAXES.d3, auto?.d3Score ?? 0);
  const b2 = teacher?.b2 ?? 0;
  const c1 = teacher?.c1 ?? 0;
  const c2 = teacher?.c2 ?? 0;
  const c3 = teacher?.c3 ?? 0;
  const d1 = teacher?.d1 ?? 0;
  const d2 = teacher?.d2 ?? 0;
  const d4 = teacher?.d4 ?? 0;

  const manualComplete =
    teacher?.b2 !== undefined &&
    teacher?.c1 !== undefined &&
    teacher?.c2 !== undefined &&
    teacher?.c3 !== undefined &&
    teacher?.d1 !== undefined &&
    teacher?.d2 !== undefined &&
    teacher?.d4 !== undefined;

  const computed = autoPart + b2 + c1 + c2 + c3 + d1 + d2 + d4;
  const finalOverride = overrides?.finalScore;
  const total =
    finalOverride !== undefined
      ? Math.max(0, Math.min(SCRATCH_TOTAL_MAX, finalOverride))
      : computed;

  return {
    total,
    maxTotal: SCRATCH_TOTAL_MAX,
    manualComplete,
    finalOverridden: finalOverride !== undefined,
  };
}

// Type guard helper for callers migrating between exam definitions
export function isExamAnswersKeyboarding(
  value: ExamAnswers | ScratchExamAnswers,
): value is ExamAnswers {
  return 'shortAnswers' in value;
}
