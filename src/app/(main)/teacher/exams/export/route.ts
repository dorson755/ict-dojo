import { NextResponse } from 'next/server';
import { getUserSession } from '@/lib/aws/auth-utils';
import { UnitExamRepository } from '@/lib/aws/repositories/unit-exam.repository';
import { KEYBOARDING_EXAM_ID } from '@/domains/unit-exams/keyboarding-exam';
import {
  SCRATCH_EXAM_ID,
  computeScratchTotalGrade,
  scoreScratchExam,
} from '@/domains/unit-exams/scratch-exam';
import { computeTotalGrade, scoreKeyboardingExam } from '@/domains/unit-exams/grading';
import type { ScratchAttempt } from '@/app/(main)/exams/actions';
import {
  SMART_HOME_EVIDENCE,
  SMART_HOME_EVIDENCE_SECTIONS,
  SMART_HOME_CHOICE_QUESTIONS,
  SMART_HOME_EXAM_ID,
  SMART_HOME_EXAM_META,
  SMART_HOME_PART_MAX,
  SMART_HOME_WRITTEN_QUESTIONS,
  normalizeSmartHomeAnswers,
  type SmartHomeAttempt,
} from '@/domains/unit-exams/smart-home-exam';
import {
  SMART_HOME_CRITERIA,
  computeSmartHomeGrade,
  scoreSmartHomeChoices,
} from '@/domains/unit-exams/smart-home-grading';

function csvCell(value: unknown): string {
  let str = String(value ?? '');
  // Stop spreadsheet apps from running student-typed text as a formula.
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(request: Request) {
  const user = await getUserSession();
  if (!user || (user.role !== 'teacher' && user.role !== 'admin')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const examParam = searchParams.get('exam');
  const examId =
    examParam === SCRATCH_EXAM_ID
      ? SCRATCH_EXAM_ID
      : examParam === SMART_HOME_EXAM_ID
        ? SMART_HOME_EXAM_ID
        : KEYBOARDING_EXAM_ID;

  if (examId === SMART_HOME_EXAM_ID) {
    const attempts =
      await UnitExamRepository.listExamAttempts<SmartHomeAttempt>(SMART_HOME_EXAM_ID);
    const headers = [
      'Student Name',
      'Email',
      'Status',
      'Started At',
      'Submitted At',
      'Elapsed Seconds',
      ...SMART_HOME_CRITERIA.map((c) => `${c.id.toUpperCase()} ${c.label} (/${c.max})`),
      ...SMART_HOME_CHOICE_QUESTIONS.map((q) => `${q.id.toUpperCase()} choice (/${q.marks})`),
      `Multiple Choice (/${SMART_HOME_CHOICE_QUESTIONS.length})`,
      `Part A (/${SMART_HOME_PART_MAX.A})`,
      `Part B (/${SMART_HOME_PART_MAX.B})`,
      `Part C (/${SMART_HOME_PART_MAX.C})`,
      `Practical (/${SMART_HOME_EXAM_META.practicalMarks})`,
      `Questions (/${SMART_HOME_EXAM_META.questionMarks})`,
      `Core Total (/${SMART_HOME_EXAM_META.totalMarks})`,
      `Bonus (/${SMART_HOME_EXAM_META.maxBonus})`,
      `Total incl. Bonus (/${SMART_HOME_EXAM_META.totalMarks + SMART_HOME_EXAM_META.maxBonus})`,
      'Final Score Override',
      'Override Note',
      'Feature Sentence',
      'Delay Reason',
      ...SMART_HOME_WRITTEN_QUESTIONS.map((q) => `${q.id.toUpperCase()} written answer`),
      'Bonus Note',
      'Published Link',
      ...SMART_HOME_EVIDENCE_SECTIONS.map((s) => SMART_HOME_EVIDENCE[s].label),
      'Feedback',
      'Graded By',
    ];

    const rows = attempts.map((a) => {
      const answers = normalizeSmartHomeAnswers(a.answers);
      const grade = computeSmartHomeGrade(a.teacherGrades, answers);
      const choices = scoreSmartHomeChoices(answers);
      const graded = Boolean(a.teacherGrades?.gradedAt);
      return [
        a.studentName,
        a.studentEmail ?? '',
        a.status,
        a.startedAt,
        a.submittedAt ?? '',
        a.elapsedSeconds ?? '',
        ...SMART_HOME_CRITERIA.map((c) => a.teacherGrades?.[c.id] ?? ''),
        ...SMART_HOME_CHOICE_QUESTIONS.map((q) => {
          const picked = answers.choices[q.id];
          if (picked === undefined) return '';
          const override = a.teacherGrades?.overrides?.questions?.[q.id];
          const mark =
            override !== undefined ? `${override} (override)` : choices.correct[q.id] ? 1 : 0;
          return `${q.options[picked]} (${mark})`;
        }),
        grade.choiceScore,
        graded ? grade.parts.A : '',
        graded ? grade.parts.B : '',
        graded ? grade.parts.C : '',
        graded ? grade.practical : '',
        graded ? grade.questions : '',
        graded ? grade.core : '',
        a.teacherGrades?.bonus ?? '',
        graded ? grade.total : '',
        a.teacherGrades?.overrides?.finalScore ?? '',
        a.teacherGrades?.overrides?.note ?? '',
        answers.featureSentence,
        answers.delayReason,
        ...SMART_HOME_WRITTEN_QUESTIONS.map((q) => answers.written[q.id] ?? ''),
        answers.bonusNote,
        answers.publishedLink,
        ...SMART_HOME_EVIDENCE_SECTIONS.map((s) => a.uploads[s]?.filename ?? ''),
        a.teacherGrades?.feedback ?? '',
        a.teacherGrades?.gradedBy ?? '',
      ]
        .map(csvCell)
        .join(',');
    });

    const csv = [headers.map(csvCell).join(','), ...rows].join('\r\n');
    return new NextResponse(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="smart-home-showcase-exam-grades.csv"`,
      },
    });
  }

  if (examId === SCRATCH_EXAM_ID) {
    const attempts = await UnitExamRepository.listExamAttempts<ScratchAttempt>(SCRATCH_EXAM_ID);
    const headers = [
      'Student Name',
      'Email',
      'Status',
      'Started At',
      'Submitted At',
      'Elapsed Seconds',
      'A1 (/5)',
      'A2 (/5)',
      'B1 (/3)',
      'B2 (/4)',
      'B3 (/3)',
      'C1 (/6)',
      'C2 (/8)',
      'C3 (/6)',
      'D1 (/2)',
      'D2 (/3)',
      'D3 (/2)',
      'D4 (/3)',
      'Total (/50)',
      'Score Override',
      'Override Note',
      'Wokwi Code',
      'Feedback',
    ];

    const rows = attempts.map((a) => {
      const auto = a.autoScore ?? scoreScratchExam(a.answers);
      const grade = computeScratchTotalGrade(auto, a.teacherGrades);
      return [
        a.studentName,
        a.studentEmail ?? '',
        a.status,
        a.startedAt,
        a.submittedAt ?? '',
        a.elapsedSeconds ?? '',
        auto.a1Score,
        auto.a2Score,
        auto.b1Score,
        a.teacherGrades?.b2 ?? '',
        auto.b3Score,
        a.teacherGrades?.c1 ?? '',
        a.teacherGrades?.c2 ?? '',
        a.teacherGrades?.c3 ?? '',
        a.teacherGrades?.d1 ?? '',
        a.teacherGrades?.d2 ?? '',
        auto.d3Score,
        a.teacherGrades?.d4 ?? '',
        grade.total,
        a.teacherGrades?.overrides?.finalScore ?? '',
        a.teacherGrades?.overrides?.note ?? '',
        a.answers.wokwiCode ?? '',
        a.teacherGrades?.feedback ?? '',
      ]
        .map(csvCell)
        .join(',');
    });

    const csv = [headers.map(csvCell).join(','), ...rows].join('\r\n');
    return new NextResponse(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="scratch-esp32-exam-grades.csv"`,
      },
    });
  }

  const attempts = await UnitExamRepository.listExamAttempts(KEYBOARDING_EXAM_ID);
  const headers = [
    'Student Name',
    'Email',
    'Status',
    'Started At',
    'Submitted At',
    'Elapsed Seconds',
    'Typing WPM',
    'Typing Accuracy %',
    'Q1 (/3)',
    'Q2 (/2)',
    'Q3 (/2)',
    'Q4 (/1)',
    'MC (/6)',
    'Matching (/4)',
    'Section B (/15)',
    'Section C (/30)',
    'Section D (/15)',
    'Total (/78)',
    'Score Override',
    'Override Note',
    'Section C File',
    'Section D File',
    'Feedback',
  ];

  const rows = attempts.map((a) => {
    const auto = a.autoScore ?? scoreKeyboardingExam(a.answers);
    const grade = computeTotalGrade(auto, a.teacherGrades);
    return [
      a.studentName,
      a.studentEmail ?? '',
      a.status,
      a.startedAt,
      a.submittedAt ?? '',
      a.elapsedSeconds ?? '',
      a.typingResult?.wpm ?? '',
      a.typingResult?.accuracy ?? '',
      a.teacherGrades?.q1 ?? '',
      a.teacherGrades?.q2 ?? '',
      a.teacherGrades?.q3 ?? '',
      a.teacherGrades?.q4 ?? '',
      auto.multipleChoiceScore,
      auto.matchingScore,
      a.teacherGrades?.sectionBOverride ?? auto.sectionBScore,
      a.teacherGrades?.sectionC ?? '',
      a.teacherGrades?.sectionD ?? '',
      grade.total,
      a.teacherGrades?.overrides?.finalScore ?? '',
      a.teacherGrades?.overrides?.note ?? '',
      a.uploads.sectionC?.filename ?? '',
      a.uploads.sectionD?.filename ?? '',
      a.teacherGrades?.feedback ?? '',
    ]
      .map(csvCell)
      .join(',');
  });

  const csv = [headers.map(csvCell).join(','), ...rows].join('\r\n');
  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="keyboarding-unit-exam-grades.csv"`,
    },
  });
}
