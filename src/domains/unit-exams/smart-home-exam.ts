import type { SmartHomeTeacherGrades } from './smart-home-grading';
import type { UnitExamAttempt, UnitExamId, UploadSection } from './types';

export const SMART_HOME_EXAM_ID: UnitExamId = 'hs-smart-home-showcase';

export const SMART_HOME_EXAM_META = {
  id: SMART_HOME_EXAM_ID,
  title: 'Smart Home Showcase Practical Exam',
  subtitle:
    'High School Computer Science. Show your floor plan, program one simple ESP32 feature, present both on your website, and answer short questions on the key ideas.',
  scenario:
    'You are a designer presenting a smart home to a client. You will show your floor plan, program one simple ESP32 feature, and present both on your website.',
  timeLimitMinutes: 60,
  timeLimitLabel: '60 minutes',
  totalMarks: 43,
  practicalMarks: 28,
  questionMarks: 15,
  maxBonus: 2,
  floorplannerUrl: 'https://floorplanner.com/',
  wokwiSingleLedUrl: 'https://wokwi.com/projects/305566932847821378',
  wokwiTwoLedUrl: 'https://wokwi.com/projects/343686861529547347',
  strawPageUrl: 'https://straw.page/',
  servoExampleUrl: 'https://wokwi.com/projects/323706614646309460',
  ledTutorialUrl:
    'https://docs.espressif.com/projects/arduino-esp32/en/latest/tutorials/blink.html',
  studyGuideUrl: '/study/smart-home-showcase-study-guide.pdf',
} as const;

export const SMART_HOME_PART_TIMING = [
  { part: 'A', label: 'Part A: The Home', minutes: 10 },
  { part: 'B', label: 'Part B: The ESP32 Feature', minutes: 30 },
  { part: 'C', label: 'Part C: The Showcase Page', minutes: 17 },
  { part: 'Check', label: 'Check and submit', minutes: 3 },
] as const;

export type SmartHomeEvidenceSection = Extract<
  UploadSection,
  | 'smartFloorPlan'
  | 'smartWokwi'
  | 'smartWokwiPattern'
  | 'smartWokwiTurns'
  | 'smartWokwiExtra'
  | 'smartServo'
  | 'smartWebsite'
>;

export const SMART_HOME_EVIDENCE: Record<
  SmartHomeEvidenceSection,
  { label: string; fileStem: string; required: boolean; hint: string }
> = {
  smartFloorPlan: {
    label: 'Floor plan or room screenshot',
    fileStem: 'PartA-FloorPlan',
    required: true,
    hint: 'Use 2D view so the labels and items are easy to see.',
  },
  smartWokwi: {
    label: 'Single-LED screenshot: your blink speed (task 2)',
    fileStem: 'PartB-Wokwi-Speed',
    required: true,
    hint: 'Take this after you change the delay() numbers, before you build your pattern. Show the circuit and the code together while the simulation is running.',
  },
  smartWokwiPattern: {
    label: 'Single-LED screenshot: your pattern (task 3)',
    fileStem: 'PartB-Wokwi-Pattern',
    required: true,
    hint: 'Take this once your pattern works. Show the circuit and the code together while the simulation is running.',
  },
  smartWokwiTurns: {
    label: '2-LED screenshot: your two lights (task 4)',
    fileStem: 'PartB-Wokwi-TwoLEDs',
    required: true,
    hint: 'Show both LEDs and your changed code together. Take it while the simulation is running.',
  },
  smartWokwiExtra: {
    label: 'Extra Wokwi screenshot (optional)',
    fileStem: 'PartB-Wokwi-Extra',
    required: false,
    hint: 'Use this if your code did not fit in one of the screenshots above.',
  },
  smartServo: {
    label: 'Bonus servo screenshot (optional)',
    fileStem: 'Bonus-Servo',
    required: false,
    hint: 'Show the servo example with your changed angle or speed.',
  },
  smartWebsite: {
    label: 'Finished website page screenshot',
    fileStem: 'PartC-Website',
    required: true,
    hint: 'Show your whole showcase page. Scroll and take a second screenshot later if needed.',
  },
};

export const SMART_HOME_EVIDENCE_SECTIONS = Object.keys(
  SMART_HOME_EVIDENCE,
) as SmartHomeEvidenceSection[];

export const SMART_HOME_REQUIRED_EVIDENCE = SMART_HOME_EVIDENCE_SECTIONS.filter(
  (section) => SMART_HOME_EVIDENCE[section].required,
);

export const PART_B_TASKS = [
  {
    id: 'blink' as const,
    project: 'single' as const,
    label:
      'Single-LED project: open it, press Start, and check that the LED blinks before you change anything.',
  },
  {
    id: 'delay' as const,
    project: 'single' as const,
    label:
      'Single-LED project: change the delay() numbers so the blink speed fits your light, then take your speed screenshot.',
  },
  {
    id: 'pattern' as const,
    project: 'single' as const,
    label:
      'Single-LED project: make the LED repeat a pattern that suits your light, such as three quick flashes then a longer pause.',
  },
  {
    id: 'takeTurns' as const,
    project: 'two' as const,
    label:
      '2-LED project: make your two lights work like a real pair. Your main light stays on longer than the second light, and there is a short moment where both are off between turns.',
  },
];

export const PART_C_REQUIREMENTS = [
  { id: 'titleIntro' as const, label: 'A clear title and a short introduction.' },
  { id: 'screenshots' as const, label: 'Your floor plan screenshot and your Wokwi screenshot.' },
  { id: 'link' as const, label: 'One link with descriptive wording (not "click here").' },
  { id: 'contrast' as const, label: 'Readable text with strong contrast against the background.' },
];

export type PartBTaskId = (typeof PART_B_TASKS)[number]['id'];
export type PartCRequirementId = (typeof PART_C_REQUIREMENTS)[number]['id'];

// Answer keys and model answers live in smart-home-grading.ts so they never reach the student bundle.
export const SMART_HOME_QUESTIONS = [
  {
    id: 'qa1' as const,
    part: 'A' as const,
    kind: 'choice' as const,
    marks: 1,
    prompt: 'In Floorplanner, which view shows your rooms flat, as if looking down from above?',
    options: ['2D view', '3D view', 'Side view', 'Street view'],
  },
  {
    id: 'qa2' as const,
    part: 'A' as const,
    kind: 'choice' as const,
    marks: 1,
    prompt: 'In a floor plan, what does "circulation" mean?',
    options: [
      'How air moves through the vents',
      'How many rooms the home has',
      'How people move from one room to another',
      'How bright each room is',
    ],
  },
  {
    id: 'qa3' as const,
    part: 'A' as const,
    kind: 'written' as const,
    marks: 2,
    prompt:
      'A friend is drawing their first floor plan. List three things they should include so it is a good floor plan.',
  },
  {
    id: 'qb1' as const,
    part: 'B' as const,
    kind: 'choice' as const,
    marks: 1,
    prompt: 'What does this line of code do?',
    code: 'delay(2000);',
    options: [
      'Waits 2000 seconds',
      'Blinks the LED 2000 times',
      'Turns the LED on at 2000 brightness',
      'Waits 2 seconds',
    ],
  },
  {
    id: 'qb2' as const,
    part: 'B' as const,
    kind: 'choice' as const,
    marks: 1,
    prompt: 'Which part of an ESP32 program runs only once, when the board starts?',
    options: ['loop()', 'setup()', 'delay()', 'digitalWrite()'],
  },
  {
    id: 'qb3' as const,
    part: 'B' as const,
    kind: 'choice' as const,
    marks: 1,
    prompt:
      'A smart doorbell notices a visitor, decides to alert the family, and then flashes a light. In "sense, think, act", which step is flashing the light?',
    options: ['Sense', 'Think', 'Act', 'Loop'],
  },
  {
    id: 'qb4' as const,
    part: 'B' as const,
    kind: 'choice' as const,
    marks: 1,
    prompt: 'Read this loop. How long is the LED on, and how long is it off, each time?',
    code: `void loop() {
  digitalWrite(LED, HIGH);
  delay(400);
  digitalWrite(LED, LOW);
  delay(1600);
}`,
    options: [
      'On for 1.6 seconds, off for 0.4 seconds',
      'On for 0.4 seconds, off for 1.6 seconds',
      'On for 4 seconds, off for 16 seconds',
      'On and off for 2 seconds each',
    ],
  },
  {
    id: 'qb5' as const,
    part: 'B' as const,
    kind: 'written' as const,
    marks: 2,
    prompt: 'This code shows a red error message. What is wrong, and how do you fix it?',
    code: `#define LED 2

void setup() {
  pinMode(LED, OUTPUT)
}`,
  },
  {
    id: 'qb6' as const,
    part: 'B' as const,
    kind: 'written' as const,
    marks: 1,
    prompt:
      'In the circuit, the second LED is wired to pin 4. A student writes #define LED2 15 in the code, and the second LED never lights. Why?',
  },
  {
    id: 'qc1' as const,
    part: 'C' as const,
    kind: 'choice' as const,
    marks: 1,
    prompt: 'Which link wording is best for visitors to your showcase page?',
    options: ['Click here', 'Link', 'Watch the porch light blink in Wokwi', 'More'],
  },
  {
    id: 'qc2' as const,
    part: 'C' as const,
    kind: 'choice' as const,
    marks: 1,
    prompt: 'Which colour choice gives the strongest contrast, so text is easiest to read?',
    options: [
      'Light grey text on a white background',
      'Yellow text on a pale cream background',
      'Red text on a dark red background',
      'Dark navy text on a white background',
    ],
  },
  {
    id: 'qc3' as const,
    part: 'C' as const,
    kind: 'written' as const,
    marks: 2,
    prompt:
      'A visitor opens your showcase page and wants to understand the home you designed. Describe the steps they take on your page, in order.',
  },
] as const;

export type SmartHomeQuestion = (typeof SMART_HOME_QUESTIONS)[number];
export type SmartHomeChoiceQuestion = Extract<SmartHomeQuestion, { kind: 'choice' }>;
export type SmartHomeWrittenQuestion = Extract<SmartHomeQuestion, { kind: 'written' }>;
export type SmartHomeChoiceId = SmartHomeChoiceQuestion['id'];
export type SmartHomeWrittenId = SmartHomeWrittenQuestion['id'];

export const SMART_HOME_CHOICE_QUESTIONS = SMART_HOME_QUESTIONS.filter(
  (q): q is SmartHomeChoiceQuestion => q.kind === 'choice',
);
export const SMART_HOME_WRITTEN_QUESTIONS = SMART_HOME_QUESTIONS.filter(
  (q): q is SmartHomeWrittenQuestion => q.kind === 'written',
);

export function questionsForPart(part: 'A' | 'B' | 'C'): SmartHomeQuestion[] {
  return SMART_HOME_QUESTIONS.filter((q) => q.part === part);
}

export interface SmartHomeExamAnswers {
  featureSentence: string;
  delayReason: string;
  wokwiCode: string;
  wokwiCodeTurns: string;
  bonusNote: string;
  publishedLink: string;
  partBDone: Partial<Record<PartBTaskId, boolean>>;
  partCDone: Partial<Record<PartCRequirementId, boolean>>;
  /** Index of the chosen option for each multiple-choice question. */
  choices: Partial<Record<SmartHomeChoiceId, number>>;
  written: Partial<Record<SmartHomeWrittenId, string>>;
}

export type SmartHomeAttempt = UnitExamAttempt<SmartHomeExamAnswers, never, SmartHomeTeacherGrades>;

/** Practical marks plus the questions in each part. */
export const SMART_HOME_PART_MAX = { A: 10, B: 23, C: 10 } as const;

export function emptySmartHomeAnswers(): SmartHomeExamAnswers {
  return {
    featureSentence: '',
    delayReason: '',
    wokwiCode: '',
    wokwiCodeTurns: '',
    bonusNote: '',
    publishedLink: '',
    partBDone: {},
    partCDone: {},
    choices: {},
    written: {},
  };
}

/** Fills in any fields missing from older or partial drafts. */
export function normalizeSmartHomeAnswers(
  value: Partial<SmartHomeExamAnswers> | undefined,
): SmartHomeExamAnswers {
  const base = emptySmartHomeAnswers();
  if (!value) return base;
  return {
    featureSentence: typeof value.featureSentence === 'string' ? value.featureSentence : '',
    delayReason: typeof value.delayReason === 'string' ? value.delayReason : '',
    wokwiCode: typeof value.wokwiCode === 'string' ? value.wokwiCode : '',
    wokwiCodeTurns: typeof value.wokwiCodeTurns === 'string' ? value.wokwiCodeTurns : '',
    bonusNote: typeof value.bonusNote === 'string' ? value.bonusNote : '',
    publishedLink: typeof value.publishedLink === 'string' ? value.publishedLink : '',
    partBDone: { ...base.partBDone, ...(value.partBDone ?? {}) },
    partCDone: { ...base.partCDone, ...(value.partCDone ?? {}) },
    choices: { ...base.choices, ...(value.choices ?? {}) },
    written: { ...base.written, ...(value.written ?? {}) },
  };
}

export const MAX_TEXT = 2000;
const MAX_CODE = 20000;

export function cleanText(value: unknown, max: number): string {
  return typeof value === 'string' ? value.slice(0, max) : '';
}

function cleanFlags<K extends string>(
  value: unknown,
  ids: readonly K[],
): Partial<Record<K, boolean>> {
  const out: Partial<Record<K, boolean>> = {};
  if (!value || typeof value !== 'object') return out;
  for (const id of ids) {
    if ((value as Record<string, unknown>)[id] === true) out[id] = true;
  }
  return out;
}

/** Server-side guard so drafts cannot store unexpected shapes or oversized text. */
export function sanitizeSmartHomeAnswers(value: unknown): SmartHomeExamAnswers {
  const v = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  return {
    featureSentence: cleanText(v.featureSentence, MAX_TEXT),
    delayReason: cleanText(v.delayReason, MAX_TEXT),
    wokwiCode: cleanText(v.wokwiCode, MAX_CODE),
    wokwiCodeTurns: cleanText(v.wokwiCodeTurns, MAX_CODE),
    bonusNote: cleanText(v.bonusNote, MAX_TEXT),
    publishedLink: cleanText(v.publishedLink, 500).trim(),
    partBDone: cleanFlags(
      v.partBDone,
      PART_B_TASKS.map((t) => t.id),
    ),
    partCDone: cleanFlags(
      v.partCDone,
      PART_C_REQUIREMENTS.map((r) => r.id),
    ),
    choices: cleanChoices(v.choices),
    written: cleanWritten(v.written),
  };
}

function cleanChoices(value: unknown): SmartHomeExamAnswers['choices'] {
  const out: SmartHomeExamAnswers['choices'] = {};
  if (!value || typeof value !== 'object') return out;
  for (const q of SMART_HOME_CHOICE_QUESTIONS) {
    const picked = (value as Record<string, unknown>)[q.id];
    if (
      Number.isInteger(picked) &&
      (picked as number) >= 0 &&
      (picked as number) < q.options.length
    ) {
      out[q.id] = picked as number;
    }
  }
  return out;
}

function cleanWritten(value: unknown): SmartHomeExamAnswers['written'] {
  const out: SmartHomeExamAnswers['written'] = {};
  if (!value || typeof value !== 'object') return out;
  for (const q of SMART_HOME_WRITTEN_QUESTIONS) {
    const text = cleanText((value as Record<string, unknown>)[q.id], MAX_TEXT);
    if (text) out[q.id] = text;
  }
  return out;
}

export function isQuestionAnswered(answers: SmartHomeExamAnswers, question: SmartHomeQuestion) {
  return question.kind === 'choice'
    ? answers.choices[question.id] !== undefined
    : Boolean(answers.written[question.id]?.trim());
}

export function smartHomeProgress(
  answers: SmartHomeExamAnswers,
  uploads: SmartHomeAttempt['uploads'],
) {
  const unanswered = (part: 'A' | 'B' | 'C') =>
    questionsForPart(part).filter((q) => !isQuestionAnswered(answers, q)).length;
  const partA = {
    screenshot: Boolean(uploads.smartFloorPlan),
    sentence: answers.featureSentence.trim().length > 0,
    unanswered: unanswered('A'),
  };
  const partB = {
    screenshot: Boolean(uploads.smartWokwi),
    patternScreenshot: Boolean(uploads.smartWokwiPattern),
    turnsScreenshot: Boolean(uploads.smartWokwiTurns),
    sentence: answers.delayReason.trim().length > 0,
    tasks: PART_B_TASKS.every((t) => answers.partBDone[t.id]),
    unanswered: unanswered('B'),
  };
  const partC = {
    screenshot: Boolean(uploads.smartWebsite),
    checklist: PART_C_REQUIREMENTS.every((r) => answers.partCDone[r.id]),
    unanswered: unanswered('C'),
  };
  const questionsLeft = (part: string, count: number) =>
    `Part ${part} questions (${count} not answered)`;
  const missing: string[] = [];
  if (!partA.screenshot) missing.push('Part A floor plan screenshot');
  if (!partA.sentence) missing.push('Part A sentence (light and location)');
  if (partA.unanswered) missing.push(questionsLeft('A', partA.unanswered));
  if (!partB.screenshot) missing.push('Part B speed screenshot (task 2)');
  if (!partB.patternScreenshot) missing.push('Part B pattern screenshot (task 3)');
  if (!partB.turnsScreenshot) missing.push('Part B 2-LED screenshot (task 4)');
  if (!partB.sentence) missing.push('Part B sentence (delay choice)');
  if (partB.unanswered) missing.push(questionsLeft('B', partB.unanswered));
  if (!partC.screenshot) missing.push('Part C website screenshot');
  if (partC.unanswered) missing.push(questionsLeft('C', partC.unanswered));
  return {
    partA: { ...partA, done: partA.screenshot && partA.sentence && !partA.unanswered },
    partB: {
      ...partB,
      done:
        partB.screenshot &&
        partB.patternScreenshot &&
        partB.turnsScreenshot &&
        partB.sentence &&
        !partB.unanswered,
    },
    partC: { ...partC, done: partC.screenshot && !partC.unanswered },
    missing,
  };
}
