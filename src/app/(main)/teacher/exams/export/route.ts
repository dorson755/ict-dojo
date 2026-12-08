import { NextResponse } from 'next/server';
import { getUserSession } from '@/lib/aws/auth-utils';
import { UnitExamRepository } from '@/lib/aws/repositories/unit-exam.repository';
import { KEYBOARDING_EXAM_ID } from '@/domains/unit-exams/keyboarding-exam';
import { computeTotalGrade, scoreKeyboardingExam } from '@/domains/unit-exams/grading';

function csvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET() {
  const user = await getUserSession();
  if (!user || (user.role !== 'teacher' && user.role !== 'admin')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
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
