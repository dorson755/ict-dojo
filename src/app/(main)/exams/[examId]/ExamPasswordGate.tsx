'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { unlockKeyboardingExam } from '../actions';
import styles from '../exams.module.css';

export default function ExamPasswordGate({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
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
      const result = await unlockKeyboardingExam(password);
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
        <p className={styles.subtitle}>
          Your exam timer starts as soon as you unlock the exam. Keep your Word window open
          alongside this tab for the practical formatting tasks.
        </p>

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
            {busy ? 'Unlocking exam...' : 'Start Keyboarding Exam'}
          </button>
        </form>
      </section>
    </main>
  );
}
