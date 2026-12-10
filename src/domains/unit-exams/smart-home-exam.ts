import type { SmartHomeTeacherGrades } from './smart-home-grading';
import type { UnitExamAttempt, UnitExamId, UploadSection } from './types';

export const SMART_HOME_EXAM_ID: UnitExamId = 'hs-smart-home-showcase';

export const SMART_HOME_EXAM_META = {
  id: SMART_HOME_EXAM_ID,
  title: 'Smart Home Showcase Practical Exam',
  subtitle:
    'High School Computer Science. Show your floor plan, program one simple ESP32 feature, and present both on your website.',
  scenario:
    'You are a designer presenting a smart home to a client. You will show your floor plan, program one simple ESP32 feature, and present both on your website.',
  timeLimitMinutes: 50,
  timeLimitLabel: '50 minutes',
  totalMarks: 30,
  maxBonus: 2,
  floorplannerUrl: 'https://floorplanner.com/',
  strawPageUrl: 'https://straw.page/',
  servoExampleUrl: 'https://wokwi.com/projects/323706614646309460',
  ledTutorialUrl:
    'https://docs.espressif.com/projects/arduino-esp32/en/latest/tutorials/blink.html',
  studyGuideUrl: '/study/smart-home-showcase-study-guide.pdf',
} as const;

export const SMART_HOME_PART_TIMING = [
  { part: 'A', label: 'Part A: The Home', minutes: 8 },
  { part: 'B', label: 'Part B: The ESP32 Feature', minutes: 25 },
  { part: 'C', label: 'Part C: The Showcase Page', minutes: 15 },
  { part: 'Check', label: 'Check and submit', minutes: 2 },
] as const;

export type SmartHomeEvidenceSection = Extract<
  UploadSection,
  'smartFloorPlan' | 'smartWokwi' | 'smartWokwiExtra' | 'smartServo' | 'smartWebsite'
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
    label: 'Wokwi circuit and code screenshot',
    fileStem: 'PartB-Wokwi',
    required: true,
    hint: 'Show the circuit and the code together. Take it while the simulation is running.',
  },
  smartWokwiExtra: {
    label: 'Extra Wokwi screenshot (optional)',
    fileStem: 'PartB-Wokwi-Extra',
    required: false,
    hint: 'Use this if your code did not fit in the first screenshot.',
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
  { id: 'blink' as const, label: 'Make the first LED blink to represent your smart feature.' },
  {
    id: 'delay' as const,
    label: 'Change the delay() numbers so the speed fits your feature.',
  },
  {
    id: 'pattern' as const,
    label: 'Make the first LED blink in a pattern (for example: on, off, on, on, off).',
  },
  {
    id: 'takeTurns' as const,
    label: 'Make the two LEDs take turns: when one is on, the other is off.',
  },
];

export const PART_C_REQUIREMENTS = [
  { id: 'titleIntro' as const, label: 'A clear title and a short introduction.' },
  { id: 'screenshots' as const, label: 'Your floor plan screenshot and your Wokwi screenshot.' },
  {
    id: 'description' as const,
    label: 'Two sentences describing what your feature does and who it helps.',
  },
  { id: 'link' as const, label: 'One link with descriptive wording (not "click here").' },
  { id: 'contrast' as const, label: 'Readable text with strong contrast against the background.' },
];

export type PartBTaskId = (typeof PART_B_TASKS)[number]['id'];
export type PartCRequirementId = (typeof PART_C_REQUIREMENTS)[number]['id'];

export interface SmartHomeExamAnswers {
  featureSentence: string;
  delayReason: string;
  wokwiCode: string;
  bonusNote: string;
  publishedLink: string;
  partBDone: Partial<Record<PartBTaskId, boolean>>;
  partCDone: Partial<Record<PartCRequirementId, boolean>>;
}

export type SmartHomeAttempt = UnitExamAttempt<SmartHomeExamAnswers, never, SmartHomeTeacherGrades>;

export const SMART_HOME_PART_MAX = { A: 6, B: 16, C: 8 } as const;

export function emptySmartHomeAnswers(): SmartHomeExamAnswers {
  return {
    featureSentence: '',
    delayReason: '',
    wokwiCode: '',
    bonusNote: '',
    publishedLink: '',
    partBDone: {},
    partCDone: {},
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
    bonusNote: typeof value.bonusNote === 'string' ? value.bonusNote : '',
    publishedLink: typeof value.publishedLink === 'string' ? value.publishedLink : '',
    partBDone: { ...base.partBDone, ...(value.partBDone ?? {}) },
    partCDone: { ...base.partCDone, ...(value.partCDone ?? {}) },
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
  };
}

export function smartHomeProgress(
  answers: SmartHomeExamAnswers,
  uploads: SmartHomeAttempt['uploads'],
) {
  const partA = {
    screenshot: Boolean(uploads.smartFloorPlan),
    sentence: answers.featureSentence.trim().length > 0,
  };
  const partB = {
    screenshot: Boolean(uploads.smartWokwi),
    sentence: answers.delayReason.trim().length > 0,
    tasks: PART_B_TASKS.every((t) => answers.partBDone[t.id]),
  };
  const partC = {
    screenshot: Boolean(uploads.smartWebsite),
    checklist: PART_C_REQUIREMENTS.every((r) => answers.partCDone[r.id]),
  };
  const missing: string[] = [];
  if (!partA.screenshot) missing.push('Part A floor plan screenshot');
  if (!partA.sentence) missing.push('Part A sentence (feature and location)');
  if (!partB.screenshot) missing.push('Part B Wokwi screenshot');
  if (!partB.sentence) missing.push('Part B sentence (delay choice)');
  if (!partC.screenshot) missing.push('Part C website screenshot');
  return {
    partA: { ...partA, done: partA.screenshot && partA.sentence },
    partB: { ...partB, done: partB.screenshot && partB.sentence },
    partC: { ...partC, done: partC.screenshot },
    missing,
  };
}
