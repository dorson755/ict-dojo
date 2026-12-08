import Link from 'next/link';
import styles from './ExamExpansion.module.css';

export default function ExamExpansion() {
  return (
    <section className={styles.expansion} aria-labelledby="exam-expansion-title">
      <span>Exam area</span>
      <div>
        <h2 id="exam-expansion-title">Unit Exams &amp; BGCSE Keyboarding Practice</h2>
        <p>
          Ready for class assessment? Enter the <Link href="/exams">Exam Area</Link> with your
          teacher&apos;s password to take the BGCSE Keyboarding Unit Exam, or review sessions in the{' '}
          <Link href="/study">study library</Link> and <Link href="/past-papers">past papers</Link>.
        </p>
      </div>
      <Link href="/exams">Open Exam Area</Link>
    </section>
  );
}
