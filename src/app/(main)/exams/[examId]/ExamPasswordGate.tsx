'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import type { UnitExamId } from '@/domains/unit-exams/types';
import { unlockKeyboardingExam, unlockScratchExam, unlockSmartHomeExam } from '../actions';
import styles from '../exams.module.css';

export default function ExamPasswordGate({
  examId = 'bgcse-keyboarding-u1',
  title,
  subtitle,
  buttonLabel = 'Start Exam',
  helperText = 'Your exam timer starts as soon as you unlock the exam.',
  children,
}: {
  examId?: UnitExamId;
  title: string;
  subtitle: string;
  buttonLabel?: string;
  helperText?: string;
  children?: React.ReactNode;
}) {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleUnlock(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!password.trim()) {
      setError('Enter the exam password given by your teacher.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result =
        examId === 'hs-smart-home-showcase'
          ? await unlockSmartHomeExam(password)
          : examId === 'ms-scratch-esp32-u1'
            ? await unlockScratchExam(password)
            : await unlockKeyboardingExam(password);
      if (!result.ok) {
        setError(result.error);
        setBusy(false);
        return;
      }
      router.refresh();
    } catch {
      setError('Unable to verify password. Please try again.');
      setBusy(false);
    }
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.kicker}>Exam Access</p>
          <h1 className={styles.title}>{title}</h1>
          <p className={styles.subtitle}>{subtitle}</p>
        </div>
        <Link href="/exams" className={styles.backLink}>
          &larr; Back to exam area
        </Link>
      </header>

      <section className={styles.gateCard} aria-labelledby="unlock-heading">
        <h2 id="unlock-heading" className={styles.sectionTitle}>
          Enter Class Password
        </h2>
        <p className={styles.subtitle}>{helperText}</p>

        <form onSubmit={handleUnlock} className={styles.gateForm}>
          <div>
            <label htmlFor="exam-password" className={styles.label}>
              Exam Password
            </label>
            <input
              id="exam-password"
              type="password"
              className={styles.input}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password provided in class"
              autoComplete="off"
              autoFocus
              disabled={busy}
            />
          </div>

          {error && <div className={styles.errorBox}>{error}</div>}

          <button type="submit" className={styles.primaryBtn} disabled={busy}>
            {busy ? 'Unlocking exam...' : buttonLabel}
          </button>
        </form>
      </section>

      {children}
    </main>
  );
}
