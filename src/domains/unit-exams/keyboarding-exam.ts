import type { ExamAnswers, UnitExamId } from './types';

export interface ShortAnswerQuestion {
  id: 'q1' | 'q2' | 'q3' | 'q4';
  number: number;
  prompt: string;
  marks: number;
  rubricHint: string;
}

export interface MultipleChoiceQuestion {
  id: 'q5' | 'q6' | 'q7' | 'q8' | 'q9' | 'q10';
  number: number;
  prompt: string;
  marks: number;
  options: { key: 'A' | 'B' | 'C' | 'D'; label: string }[];
  correctOption: 'A' | 'B' | 'C' | 'D';
}

export interface MatchingItem {
  id: 'caret' | 'strikethrough' | 'doubleUnderline' | 'wavyUnderline';
  markLabel: string;
  acceptedKeywords: string[];
  answerSummary: string;
}

export interface ProofreadingSegment {
  text: string;
  mark?: 'caret' | 'doubleUnderline' | 'strikethrough' | 'wavyUnderline';
}

export const KEYBOARDING_EXAM_ID: UnitExamId = 'bgcse-keyboarding-u1';

export const KEYBOARDING_EXAM_META = {
  id: KEYBOARDING_EXAM_ID,
  title: 'BGCSE Keyboarding & Document Processing',
  subtitle: 'Unit Exam: Sessions 1-6 (Typing Fundamentals through Envelope Formatting)',
  instructions:
    'Read every question fully before answering. Complete the 2-minute typing benchmark first (ungraded), answer Sections A and B directly on this page, and upload your formatted Word or PDF documents for Sections C and D.',
  rawTotalMarks: 78,
  typingDurationSeconds: 120,
} as const;

// ~335 words of high-school-level prose with standard keyboard ASCII characters
// so fast typists will not reach the end before the 2-minute timer expires.
export const TYPING_SPEED_PASSAGE = [
  'Modern workplaces expect graduates to type accurate, well-structured documents without staring down at the keyboard.',
  'Whether you are drafting a formal quotation for a resort in Nassau or replying to a client before noon, steady rhythm always beats frantic speed.',
  'Good posture keeps your wrists level, your shoulders relaxed, and your fingers poised over the home row keys between every reach.',
  'When you notice yourself missing the same two letters repeatedly, slow down for thirty seconds and train that exact sequence until it feels automatic.',
  'Office administration also depends on careful proofreading before anything leaves your desk.',
  'A missing digit in a post office box, a misspelled surname, or an extra comma after a salutation can undermine an otherwise professional letter.',
  'In Microsoft Word, using built-in tab stops and paragraph spacing controls ensures that columns align cleanly on any printer or screen.',
  'Never tap the spacebar ten times to push a date or signature block across the page, because even a slight font change will shift the layout out of place.',
  'Before saving your final copy, toggle the formatting marks button to inspect stray spaces, blank lines, and page breaks.',
  'Check that a DL envelope measures 110 by 220 millimetres and places the return address neatly in the top left corner in a smaller font.',
  'If a document contains private pricing or personnel details, type CONFIDENTIAL in capital letters above the recipient address and well clear of the stamp area.',
  'Consistent daily practice builds muscle memory, strengthens reading focus, and turns routine document processing into a reliable skill you can carry into university or your first office role.',
  'Take a calm breath, keep your eyes on the passage ahead of the cursor, and let accuracy guide your pace from the first word to the final bell.',
].join(' ');

export const SECTION_A_SHORT_ANSWERS: ShortAnswerQuestion[] = [
  {
    id: 'q1',
    number: 1,
    prompt:
      'What is a muscle-memory cluster, and why does practicing your own struggle keys matter more than generic drills?',
    marks: 3,
    rubricHint:
      'A group of keys or sequence a student personally struggles with; drilling it directly builds faster, more durable improvement than generic drills aimed at mastered skills.',
  },
  {
    id: 'q2',
    number: 2,
    prompt:
      'In Word, which ribbon tab controls fonts and paragraph spacing, and which tab controls page margins?',
    marks: 2,
    rubricHint: 'Home tab = fonts and paragraph formatting; Layout tab = margins and page setup.',
  },
  {
    id: 'q3',
    number: 3,
    prompt: 'What is the exact spacing value for single spacing and for double spacing?',
    marks: 2,
    rubricHint: 'Single spacing = 1.0; double spacing = 2.0.',
  },
  {
    id: 'q4',
    number: 4,
    prompt: 'What is the standard first-line indent measurement used in this course?',
    marks: 1,
    rubricHint: 'First-line indent = 0.5 in (half an inch).',
  },
];

export const SECTION_A_MULTIPLE_CHOICE: MultipleChoiceQuestion[] = [
  {
    id: 'q5',
    number: 5,
    prompt: "The proofreader's mark that means 'leave the text exactly as it was' is:",
    marks: 1,
    options: [
      { key: 'A', label: 'A caret (^)' },
      { key: 'B', label: 'Stet' },
      { key: 'C', label: 'A strike-through' },
      { key: 'D', label: 'Transpose' },
    ],
    correctOption: 'B',
  },
  {
    id: 'q6',
    number: 6,
    prompt: 'Fully Blocked letter style means:',
    marks: 1,
    options: [
      { key: 'A', label: 'Every line starts at the left margin' },
      { key: 'B', label: 'The date is centered' },
      { key: 'C', label: 'Paragraphs are indented 0.5 in' },
      { key: 'D', label: 'Commas follow the salutation' },
    ],
    correctOption: 'A',
  },
  {
    id: 'q7',
    number: 7,
    prompt: 'Open punctuation means:',
    marks: 1,
    options: [
      { key: 'A', label: 'Commas after the salutation and close' },
      { key: 'B', label: 'No punctuation after the salutation or close' },
      { key: 'C', label: 'A comma after every address line' },
      { key: 'D', label: 'A full stop after the date only' },
    ],
    correctOption: 'B',
  },
  {
    id: 'q8',
    number: 8,
    prompt: "'Yours faithfully' is paired with which salutation?",
    marks: 1,
    options: [
      { key: 'A', label: 'Dear Mr Smith' },
      { key: 'B', label: 'Dear Ms Knowles' },
      { key: 'C', label: 'Dear Sir or Madam' },
      { key: 'D', label: 'Dear Team' },
    ],
    correctOption: 'C',
  },
  {
    id: 'q9',
    number: 9,
    prompt: 'On a business envelope, the return address belongs:',
    marks: 1,
    options: [
      { key: 'A', label: 'Centered on the envelope' },
      { key: 'B', label: 'Top left corner, in a small font' },
      { key: 'C', label: 'Bottom right corner' },
      { key: 'D', label: 'Directly behind the recipient address' },
    ],
    correctOption: 'B',
  },
  {
    id: 'q10',
    number: 10,
    prompt: 'A DL envelope measures:',
    marks: 1,
    options: [
      { key: 'A', label: '162 x 229 mm' },
      { key: 'B', label: '110 x 220 mm' },
      { key: 'C', label: '216 x 279 mm' },
      { key: 'D', label: '148 x 210 mm' },
    ],
    correctOption: 'B',
  },
];

export const SECTION_A_MATCHING: MatchingItem[] = [
  {
    id: 'caret',
    markLabel: 'Caret (^)',
    acceptedKeywords: ['insert', 'insertion', 'add'],
    answerSummary: 'Insert',
  },
  {
    id: 'strikethrough',
    markLabel: 'Strike-through',
    acceptedKeywords: ['delete', 'deletion', 'remove', 'omit', 'cross out', 'take out'],
    answerSummary: 'Delete',
  },
  {
    id: 'doubleUnderline',
    markLabel: 'Double underline under a letter',
    acceptedKeywords: ['capitalize', 'capitalise', 'capital', 'uppercase', 'upper case', 'caps'],
    answerSummary: 'Capitalize',
  },
  {
    id: 'wavyUnderline',
    markLabel: 'Wavy underline under two letters/words',
    acceptedKeywords: ['transpose', 'transposition', 'swap', 'switch', 'reverse'],
    answerSummary: 'Transpose (swap order)',
  },
];

// Each line is rendered visually with real proofreader marks (caret, double underline,
// strike-through, wavy underline) without giving away explanations.
export const SECTION_B_LINES: ProofreadingSegment[][] = [
  [
    { text: 'Thank you for you' },
    { text: 'r', mark: 'caret' },
    { text: ' letter of 3 October.' },
  ],
  [
    { text: 'The course starts on ' },
    { text: 'm', mark: 'doubleUnderline' },
    { text: 'onday.' },
  ],
  [
    { text: 'Please ' },
    { text: 'kindly', mark: 'strikethrough' },
    { text: ' confirm your attendance.' },
  ],
  [
    { text: 'We rec' },
    { text: 'ie', mark: 'wavyUnderline' },
    { text: 've many enquiries about this course.' },
  ],
];

export const SECTION_B_EXPECTED =
  'Thank you for your letter of 3 October. The course starts on Monday. Please confirm your attendance. We receive many enquiries about this course.';

export const SECTION_C_PROMPT = {
  marks: 30,
  instructions:
    'Using the raw content below, type a complete business letter in Microsoft Word using Fully Blocked style with Open Punctuation. Use a tab stop where required, not the spacebar. Include a subject line, then save and upload your finished .docx (or .pdf) file below.',
  fields: [
    {
      label: 'RETURN ADDRESS',
      value: 'Nassau Office Equipment Co., Shirley Street, P.O. Box N-7890, Nassau, The Bahamas',
    },
    { label: 'DATE', value: "(today's date)" },
    {
      label: 'RECIPIENT',
      value: 'The Manager, Coral Bay Resort, West Bay Street, Nassau, The Bahamas',
    },
    { label: 'SALUTATION', value: 'Dear Sir or Madam' },
    { label: 'SUBJECT', value: 'Quotation for office equipment' },
    {
      label: 'BODY',
      value:
        'We thank you for your enquiry of 10 November regarding office equipment for your new administration block.\nWe are pleased to enclose our current catalogue and price list, including special rates for bulk orders over $5,000.\nPlease contact us if you require a formal quotation or a site visit.',
    },
    { label: 'CLOSE', value: 'Yours faithfully' },
    { label: 'SIGNATORY', value: 'P. Adderley, Sales Representative' },
  ],
  markingFocus:
    'Left-margin alignment, open punctuation, subject line placement, paragraph spacing, tab stop usage, signature block spacing.',
};

export const SECTION_D_PROMPT = {
  marks: 15,
  instructions:
    'Using the letter you formatted in Section C, format or sketch the matching business envelope in Word (or draw and export as PDF/image) and upload it below. Make sure your upload addresses all four requirements.',
  items: [
    'Show where the return address goes, and use the appropriate small font size (9-10 pt).',
    'Show where the recipient address goes, single-spaced.',
    'Indicate the correct envelope size (DL or C5) for a standard folded business letter and its dimensions.',
    'Show where CONFIDENTIAL goes if the letter is marked confidential.',
  ],
  rubricHint:
    'Return address top left (9-10 pt); recipient address center/right of center, single-spaced; DL = 110 x 220 mm; CONFIDENTIAL typed separately above the recipient address, never overlapping the postage area.',
};

export function emptyExamAnswers(): ExamAnswers {
  return {
    shortAnswers: { q1: '', q2: '', q3: '', q4: '' },
    multipleChoice: {},
    matching: { caret: '', strikethrough: '', doubleUnderline: '', wavyUnderline: '' },
    proofreadingPassage: '',
    sectionDNotes: { q1: '', q2: '', q3: '', q4: '' },
  };
}
