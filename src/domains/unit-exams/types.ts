export type UnitExamId = 'bgcse-keyboarding-u1' | 'ms-scratch-esp32-u1' | 'hs-smart-home-showcase';

export type UploadSection =
  | 'sectionC'
  | 'sectionD'
  | 'partCCode'
  | 'partCGame'
  | 'partDWokwi'
  | 'smartFloorPlan'
  | 'smartWokwi'
  | 'smartWokwiPattern'
  | 'smartWokwiTurns'
  | 'smartWokwiExtra'
  | 'smartServo'
  | 'smartWebsite';

export interface UploadedExamFile {
  section: UploadSection;
  key: string;
  filename: string;
  size: number;
  contentType: string;
  uploadedAt: string;
  versionId?: string;
}

export interface TypingAssessmentResult {
  wpm: number;
  accuracy: number;
  charsTyped: number;
  correctChars: number;
  durationSeconds: number;
  completedAt: string;
}

export interface ExamAnswers {
  shortAnswers: {
    q1: string;
    q2: string;
    q3: string;
    q4: string;
  };
  multipleChoice: {
    q5?: string;
    q6?: string;
    q7?: string;
    q8?: string;
    q9?: string;
    q10?: string;
  };
  matching: {
    caret: string;
    strikethrough: string;
    doubleUnderline: string;
    wavyUnderline: string;
  };
  proofreadingPassage: string;
  sectionDNotes: {
    q1: string;
    q2: string;
    q3: string;
    q4: string;
  };
}

export interface AutoScoreBreakdown {
  multipleChoiceScore: number;
  multipleChoiceMax: number;
  multipleChoiceDetails: Record<string, boolean>;
  matchingScore: number;
  matchingMax: number;
  matchingDetails: Record<string, boolean>;
  sectionBScore: number;
  sectionBMax: number;
  sectionBExact: boolean;
  autoSubtotal: number;
}

export interface TeacherGrades {
  q1?: number;
  q2?: number;
  q3?: number;
  q4?: number;
  sectionBOverride?: number;
  sectionC?: number;
  sectionD?: number;
  overrides?: ExamScoreOverrides;
  feedback?: string;
  gradedBy?: string;
  gradedAt?: string;
}

/**
 * Teacher overrides that sit on top of the computed marks. `questions` maps an
 * auto-graded question or section id to the mark it should earn instead of the
 * automatic mark; `finalScore` replaces the whole-exam total.
 */
export interface ExamScoreOverrides {
  questions?: Record<string, number>;
  finalScore?: number;
  note?: string;
}

export interface UnitExamAttempt<
  TAnswers = ExamAnswers,
  TAuto = AutoScoreBreakdown,
  TGrades = TeacherGrades,
> {
  examId: UnitExamId;
  studentId: string;
  studentName: string;
  studentEmail?: string;
  status: 'in_progress' | 'submitted';
  startedAt: string;
  lastSavedAt: string;
  submittedAt?: string;
  elapsedSeconds?: number;
  typingResult?: TypingAssessmentResult;
  answers: TAnswers;
  uploads: Partial<Record<UploadSection, UploadedExamFile>>;
  autoScore?: TAuto;
  teacherGrades?: TGrades;
}
