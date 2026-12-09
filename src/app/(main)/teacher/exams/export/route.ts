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

function csvCell(value: unknown): string {
  const str = String(value ?? '');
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
  const examId = searchParams.get('exam') === SCRATCH_EXAM_ID ? SCRATCH_EXAM_ID : KEYBOARDING_EXAM_ID;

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
      'Code Screenshot',
      'Game Screenshot',
      'Wokwi Screenshot',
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
        a.uploads.partCCode?.filename ?? '',
        a.uploads.partCGame?.filename ?? '',
        a.uploads.partDWokwi?.filename ?? '',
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
