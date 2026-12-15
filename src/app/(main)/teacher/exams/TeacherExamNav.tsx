import Link from 'next/link';
import type { UnitExamId } from '@/domains/unit-exams/types';

const EXAMS: { id: UnitExamId; label: string }[] = [
  { id: 'bgcse-keyboarding-u1', label: 'BGCSE Keyboarding Exam' },
  { id: 'ms-scratch-esp32-u1', label: 'Middle School Scratch & ESP32 Exam' },
  { id: 'hs-smart-home-showcase', label: 'High School Smart Home Showcase' },
];

export default function TeacherExamNav({ active }: { active: UnitExamId | 'all-scores' }) {
  return (
    <nav
      style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}
      aria-label="Switch exam"
    >
      {EXAMS.map((exam) => (
        <Link
          key={exam.id}
          className={`btn ${exam.id === active ? 'btn-primary' : 'btn-secondary'}`}
          href={`/teacher/exams?exam=${exam.id}`}
          aria-current={exam.id === active ? 'page' : undefined}
        >
          {exam.label}
        </Link>
      ))}
      <Link
        className={`btn ${active === 'all-scores' ? 'btn-primary' : 'btn-secondary'}`}
        href="/teacher/exams/scores"
        aria-current={active === 'all-scores' ? 'page' : undefined}
      >
        All Final Scores
      </Link>
    </nav>
  );
}
