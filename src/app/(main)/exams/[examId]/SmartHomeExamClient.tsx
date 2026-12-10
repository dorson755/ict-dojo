'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  PART_B_TASKS,
  PART_C_REQUIREMENTS,
  SMART_HOME_EVIDENCE,
  SMART_HOME_EXAM_META,
  SMART_HOME_PART_MAX,
  SMART_HOME_PART_TIMING,
  isQuestionAnswered,
  normalizeSmartHomeAnswers,
  questionsForPart,
  smartHomeProgress,
  type SmartHomeAttempt,
  type SmartHomeEvidenceSection,
  type SmartHomeExamAnswers,
} from '@/domains/unit-exams/smart-home-exam';
import type { UploadedExamFile } from '@/domains/unit-exams/types';
import { saveSmartHomeDraft, submitSmartHomeExam } from '../actions';
import ScreenshotCapture from './ScreenshotCapture';
import examStyles from '../exams.module.css';
import styles from './smart-home.module.css';

export type EvidenceLinks = Partial<
  Record<SmartHomeEvidenceSection, { viewUrl?: string; downloadUrl?: string }>
>;

const PART_MINUTES = Object.fromEntries(SMART_HOME_PART_TIMING.map((t) => [t.part, t.minutes]));

const STEPS = [
  { id: 'ready', short: 'Start', label: 'Get ready' },
  { id: 'a', short: 'A', label: `Part A: The Home (${SMART_HOME_PART_MAX.A} marks)` },
  { id: 'b', short: 'B', label: `Part B: ESP32 Feature (${SMART_HOME_PART_MAX.B} marks)` },
  { id: 'c', short: 'C', label: `Part C: Showcase Page (${SMART_HOME_PART_MAX.C} marks)` },
  { id: 'submit', short: 'Submit', label: 'Check and submit' },
] as const;

export function ScreenshotHelp() {
  return (
    <div className={styles.infoCard}>
      <strong>How to get a screenshot into the exam</strong>
      <ul className={styles.helpList}>
        <li>
          <b>Easiest (Chrome or Edge on a computer):</b> press <b>Take screenshot</b>, pick the tab
          or window you want, then press <b>Share</b>.
        </li>
        <li>
          <b>Windows:</b> press <kbd>Windows</kbd>+<kbd>Shift</kbd>+<kbd>S</kbd>, drag a box, then
          press <b>Paste screenshot</b>.
        </li>
        <li>
          <b>Mac:</b> press <kbd>Cmd</kbd>+<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>4</kbd>, drag a
          box, then press <b>Paste screenshot</b>.
        </li>
        <li>
          <b>Chromebook:</b> press <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Show windows</kbd>, then
          press <b>Paste screenshot</b>.
        </li>
        <li>
          <b>iPad or phone:</b> take a screenshot with the device buttons, then press{' '}
          <b>Choose a picture</b> and pick it from your photos.
        </li>
      </ul>
    </div>
  );
}

function PartQuestions({
  part,
  answers,
  disabled,
  onChoice,
  onWritten,
}: {
  part: 'A' | 'B' | 'C';
  answers: SmartHomeExamAnswers;
  disabled?: boolean;
  onChoice: (id: string, index: number) => void;
  onWritten: (id: string, text: string) => void;
}) {
  const questions = questionsForPart(part);
  const marks = questions.reduce((sum, q) => sum + q.marks, 0);
  return (
    <section className={styles.questionsPanel} aria-labelledby={`questions-${part}`}>
      <h3 id={`questions-${part}`} className={styles.questionsTitle}>
        Part {part} questions <span className={examStyles.questionMarks}>({marks} marks)</span>
      </h3>
      <p className={styles.fieldHelp}>
        Answer from what you learned. Multiple choice: pick one answer. Written: a sentence or two
        is enough.
      </p>
      {questions.map((q, index) => {
        const answered = isQuestionAnswered(answers, q);
        return (
          <div key={q.id} className={examStyles.questionBlock}>
            <p className={examStyles.questionPrompt} id={`${q.id}-prompt`}>
              {index + 1}. {q.prompt}
              <span className={examStyles.questionMarks}>
                ({q.marks} {q.marks === 1 ? 'mark' : 'marks'})
              </span>
              {answered && (
                <span className={styles.answeredTag} aria-label="answered">
                  ✓
                </span>
              )}
            </p>
            {'code' in q && q.code && <pre className={styles.questionCode}>{q.code}</pre>}
            {q.kind === 'choice' ? (
              <div
                className={examStyles.mcOptions}
                role="radiogroup"
                aria-labelledby={`${q.id}-prompt`}
              >
                {q.options.map((option, optionIndex) => {
                  const selected = answers.choices[q.id] === optionIndex;
                  return (
                    <label
                      key={option}
                      className={`${examStyles.mcOption} ${selected ? examStyles.mcOptionSelected : ''}`}
                    >
                      <input
                        type="radio"
                        name={q.id}
                        checked={selected}
                        disabled={disabled}
                        onChange={() => onChoice(q.id, optionIndex)}
                      />
                      <span>{option}</span>
                    </label>
                  );
                })}
              </div>
            ) : (
              <textarea
                aria-labelledby={`${q.id}-prompt`}
                className={examStyles.textarea}
                value={answers.written[q.id] ?? ''}
                disabled={disabled}
                onChange={(e) => onWritten(q.id, e.target.value)}
                placeholder="Write your answer..."
              />
            )}
          </div>
        );
      })}
    </section>
  );
}

function useExamClock(startedAt: string) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const first = setTimeout(() => setNow(Date.now()), 0);
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);
  if (now === null) return { label: '--:--', remainingMs: null };
  const endMs = Date.parse(startedAt) + SMART_HOME_EXAM_META.timeLimitMinutes * 60_000;
  const remainingMs = Number.isFinite(endMs) ? endMs - now : null;
  if (remainingMs === null) return { label: '--:--', remainingMs: null };
  const clamped = Math.max(0, remainingMs);
  const mins = Math.floor(clamped / 60_000);
  const secs = Math.floor((clamped % 60_000) / 1000);
  return { label: `${mins}:${secs.toString().padStart(2, '0')}`, remainingMs };
}

export default function SmartHomeExamClient({
  initialAttempt,
  studentName,
  evidenceLinks,
}: {
  initialAttempt: SmartHomeAttempt;
  studentName: string;
  evidenceLinks: EvidenceLinks;
}) {
  const router = useRouter();
  const storageKey = `ict-dojo-exam-${initialAttempt.examId}-${initialAttempt.studentId}`;
  const examId = initialAttempt.examId;

  const [answers, setAnswers] = useState<SmartHomeExamAnswers>(() =>
    normalizeSmartHomeAnswers(initialAttempt.answers),
  );
  const [uploads, setUploads] = useState(initialAttempt.uploads);
  const [localPreviews, setLocalPreviews] = useState<
    Partial<Record<SmartHomeEvidenceSection, string>>
  >({});
  const [step, setStep] = useState(0);
  const [saveMessage, setSaveMessage] = useState('All work saved');
  const [submitting, setSubmitting] = useState(false);
  const [confirmIncomplete, setConfirmIncomplete] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const dirtyRef = useRef(false);
  const topRef = useRef<HTMLDivElement>(null);
  const clock = useExamClock(initialAttempt.startedAt);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const raw = localStorage.getItem(storageKey);
        if (!raw) return;
        const parsed = JSON.parse(raw) as { answers?: SmartHomeExamAnswers; savedAt?: number };
        if (!parsed?.answers || !parsed.savedAt) return;
        const serverTime = Date.parse(initialAttempt.lastSavedAt || initialAttempt.startedAt);
        if (parsed.savedAt > serverTime) {
          setAnswers(normalizeSmartHomeAnswers(parsed.answers));
          dirtyRef.current = true;
        }
      } catch {
        // Ignore malformed localStorage
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [storageKey, initialAttempt.lastSavedAt, initialAttempt.startedAt]);

  const updateAnswers = useCallback(
    (updater: (prev: SmartHomeExamAnswers) => SmartHomeExamAnswers) => {
      setAnswers((prev) => {
        const next = updater(prev);
        dirtyRef.current = true;
        setSaveMessage('Saving soon...');
        try {
          localStorage.setItem(storageKey, JSON.stringify({ answers: next, savedAt: Date.now() }));
        } catch {
          // Ignore quota errors
        }
        return next;
      });
    },
    [storageKey],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      if (!dirtyRef.current) return;
      dirtyRef.current = false;
      setSaveMessage('Saving...');
      void saveSmartHomeDraft(answers).then((res) => {
        if (res.ok) {
          setSaveMessage(`All work saved at ${new Date(res.data.savedAt).toLocaleTimeString()}`);
        } else {
          dirtyRef.current = true;
          setSaveMessage('Not saved yet (will try again)');
        }
      });
    }, 2500);
    return () => clearTimeout(timer);
  }, [answers]);

  const setChoice = (id: string, index: number) =>
    updateAnswers((prev) => ({ ...prev, choices: { ...prev.choices, [id]: index } }));
  const setWritten = (id: string, text: string) =>
    updateAnswers((prev) => ({ ...prev, written: { ...prev.written, [id]: text } }));
  const questions = (part: 'A' | 'B' | 'C') => (
    <PartQuestions part={part} answers={answers} onChoice={setChoice} onWritten={setWritten} />
  );
  const answeredText = (part: 'A' | 'B' | 'C') => {
    const list = questionsForPart(part);
    return `${list.filter((q) => isQuestionAnswered(answers, q)).length} of ${list.length} answered`;
  };

  const progress = smartHomeProgress(answers, uploads);
  const stepDone = [true, progress.partA.done, progress.partB.done, progress.partC.done, false];

  function goTo(index: number) {
    setStep(index);
    setConfirmIncomplete(false);
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function handleUploaded(section: SmartHomeEvidenceSection, file: UploadedExamFile, url: string) {
    setUploads((prev) => ({ ...prev, [section]: file }));
    setLocalPreviews((prev) => ({ ...prev, [section]: url }));
  }

  function evidence(section: SmartHomeEvidenceSection, allowReplace = true) {
    const config = SMART_HOME_EVIDENCE[section];
    const local = localPreviews[section];
    return (
      <ScreenshotCapture
        key={section}
        examId={examId}
        section={section}
        label={config.label}
        hint={config.hint}
        fileStem={config.fileStem}
        studentName={studentName}
        required={config.required}
        existingFile={uploads[section]}
        existingPreviewUrl={local ?? evidenceLinks[section]?.viewUrl}
        existingDownloadUrl={local ?? evidenceLinks[section]?.downloadUrl}
        allowReplace={allowReplace}
        onUploaded={(file, url) => handleUploaded(section, file, url)}
      />
    );
  }

  function downloadLinkFor(section: SmartHomeEvidenceSection) {
    return localPreviews[section] ?? evidenceLinks[section]?.downloadUrl;
  }

  async function handleSubmit(force = false) {
    if (progress.missing.length > 0 && !force) {
      setConfirmIncomplete(true);
      return;
    }
    setSubmitting(true);
    setSubmitError('');
    try {
      const res = await submitSmartHomeExam(answers);
      if (!res.ok) {
        setSubmitError(res.error);
        setSubmitting(false);
        return;
      }
      try {
        localStorage.removeItem(storageKey);
      } catch {
        // Ignore
      }
      router.refresh();
    } catch {
      setSubmitError('Could not submit your exam. Your work is saved. Please try again.');
      setSubmitting(false);
    }
  }

  const timeUp = clock.remainingMs !== null && clock.remainingMs <= 0;
  const timeLow = clock.remainingMs !== null && clock.remainingMs <= 5 * 60_000;

  return (
    <main className={examStyles.page}>
      <header className={examStyles.header}>
        <div>
          <p className={examStyles.kicker}>Candidate: {studentName}</p>
          <h1 className={examStyles.title}>{SMART_HOME_EXAM_META.title}</h1>
          <p className={examStyles.subtitle}>{SMART_HOME_EXAM_META.scenario}</p>
        </div>
        <Link href="/exams" className={examStyles.backLink}>
          &larr; Exam area
        </Link>
      </header>

      <div className={examStyles.statusBar} ref={topRef}>
        <div>
          <strong>
            Time left:{' '}
            <span className={`${styles.timer} ${timeLow ? styles.timerLow : ''}`}>
              {clock.label}
            </span>
          </strong>
          <span className={examStyles.questionMarks}>
            ({SMART_HOME_EXAM_META.totalMarks} marks + up to {SMART_HOME_EXAM_META.maxBonus} bonus)
          </span>
        </div>
        <span className={examStyles.saveStatus} aria-live="polite">
          {saveMessage}
        </span>
      </div>

      {timeUp && (
        <div className={examStyles.warningBox} style={{ marginBottom: '1rem' }}>
          Your {SMART_HOME_EXAM_META.timeLimitMinutes} minutes are up. Go to <b>Check and submit</b>{' '}
          and submit your exam now.
        </div>
      )}

      <nav aria-label="Exam steps">
        <ol className={styles.stepper}>
          {STEPS.map((s, index) => (
            <li key={s.id}>
              <button
                type="button"
                className={styles.stepButton}
                aria-current={index === step ? 'step' : undefined}
                onClick={() => goTo(index)}
              >
                <span className={styles.stepNumber}>
                  {s.short}{' '}
                  {index > 0 && index < 4 && stepDone[index] && (
                    <span className={styles.stepDone} aria-label="done">
                      ✓
                    </span>
                  )}
                </span>
                <span className={styles.stepLabel}>{s.label}</span>
              </button>
            </li>
          ))}
        </ol>
      </nav>

      {step === 0 && (
        <section className={examStyles.section} aria-labelledby="ready-title">
          <div className={examStyles.sectionHeader}>
            <h2 id="ready-title" className={examStyles.sectionTitle}>
              Get ready
            </h2>
            <span className={examStyles.marksBadge}>Your timer is running</span>
          </div>
          <p className={styles.stepIntro}>
            Use your own previous work from class: your floor plan and your Straw.page website. The
            ESP32 circuits are already built for you. You only need to change the code. Each part
            also has a few short questions about what you learned. Take a screenshot as you finish
            each part. Everything you type and every screenshot saves automatically.
          </p>

          <h3 className={examStyles.label}>1. Open these in new tabs</h3>
          <div className={styles.linkGrid}>
            <a
              className={styles.linkCard}
              href={SMART_HOME_EXAM_META.floorplannerUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <strong>Floorplanner ↗</strong>
              <span>Your Design Your Own Home floor plan (Part A)</span>
            </a>
            <a
              className={styles.linkCard}
              href={SMART_HOME_EXAM_META.wokwiSingleLedUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <strong>Wokwi single-LED project ↗</strong>
              <span>LED on pin 2 (Part B, tasks 1-3)</span>
            </a>
            <a
              className={styles.linkCard}
              href={SMART_HOME_EXAM_META.wokwiTwoLedUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <strong>Wokwi 2-LED project ↗</strong>
              <span>LED on pin 2 and LED2 on pin 4 (Part B, task 4)</span>
            </a>
            <a
              className={styles.linkCard}
              href={SMART_HOME_EXAM_META.strawPageUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <strong>Straw.page ↗</strong>
              <span>Your website, where you add the showcase page (Part C)</span>
            </a>
          </div>

          <h3 className={examStyles.label}>2. Suggested timing</h3>
          <ul className={styles.numberedSteps}>
            {SMART_HOME_PART_TIMING.map((t) => (
              <li key={t.part}>
                {t.label}: {t.minutes} minutes
              </li>
            ))}
          </ul>

          <h3 className={examStyles.label}>3. Screenshots</h3>
          <ScreenshotHelp />

          <div className={styles.stepFooter}>
            <span />
            <button type="button" className={examStyles.primaryBtn} onClick={() => goTo(1)}>
              Start Part A &rarr;
            </button>
          </div>
        </section>
      )}

      {step === 1 && (
        <section className={examStyles.section} aria-labelledby="part-a-title">
          <div className={examStyles.sectionHeader}>
            <h2 id="part-a-title" className={examStyles.sectionTitle}>
              Part A: The Home
            </h2>
            <span className={examStyles.marksBadge}>
              {SMART_HOME_PART_MAX.A} marks &bull; about {PART_MINUTES.A} minutes
            </span>
          </div>

          <ol className={styles.numberedSteps}>
            <li>
              Open your Design Your Own Home floor plan in{' '}
              <a
                href={SMART_HOME_EXAM_META.floorplannerUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Floorplanner
              </a>
              . If you do not have it, create one room with walls, a door, a room label, and at
              least three items.
            </li>
            <li>Take a screenshot of your floor plan or room.</li>
            <li>
              Choose one smart light for your home and one place for it in your plan. Write one
              sentence naming the light and where it goes. You will program this light in Part B, so
              pick something an LED can show, such as:
              <ul className={styles.helpList}>
                <li>a porch light that flashes when a visitor arrives at the front door</li>
                <li>a doorbell light that gives two quick flashes</li>
                <li>a garage light that flashes fast while the door is still open</li>
                <li>a hallway night light that pulses slowly on and off</li>
                <li>a laundry light that flashes three times when the wash is done</li>
              </ul>
            </li>
          </ol>

          <div className={styles.evidenceStack}>{evidence('smartFloorPlan')}</div>

          <div className={styles.fieldBlock}>
            <label className={examStyles.label} htmlFor="feature-sentence">
              Your sentence: name the smart light and where it goes
            </label>
            <textarea
              id="feature-sentence"
              className={examStyles.textarea}
              value={answers.featureSentence}
              onChange={(e) =>
                updateAnswers((prev) => ({ ...prev, featureSentence: e.target.value }))
              }
              placeholder="Write one sentence..."
            />
          </div>

          {questions('A')}

          <div className={styles.stepFooter}>
            <button type="button" className={examStyles.secondaryBtn} onClick={() => goTo(0)}>
              &larr; Back
            </button>
            <button type="button" className={examStyles.primaryBtn} onClick={() => goTo(2)}>
              Next: Part B &rarr;
            </button>
          </div>
        </section>
      )}

      {step === 2 && (
        <section className={examStyles.section} aria-labelledby="part-b-title">
          <div className={examStyles.sectionHeader}>
            <h2 id="part-b-title" className={examStyles.sectionTitle}>
              Part B: The ESP32 Feature
            </h2>
            <span className={examStyles.marksBadge}>
              {SMART_HOME_PART_MAX.B} marks &bull; about {PART_MINUTES.B} minutes
            </span>
          </div>

          <div className={styles.infoCard}>
            <strong>Two Wokwi projects, both already built</strong>
            <ul className={styles.helpList}>
              <li>
                <a
                  href={SMART_HOME_EXAM_META.wokwiSingleLedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Single-LED project ↗
                </a>{' '}
                (LED on pin 2) for tasks 1-3.
              </li>
              <li>
                <a
                  href={SMART_HOME_EXAM_META.wokwiTwoLedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  2-LED project ↗
                </a>{' '}
                (LED on pin 2, LED2 on pin 4) for task 4.
              </li>
            </ul>
            You only change the code. Use only what you practiced in class.
          </div>

          <p className={styles.fieldHelp}>Tick each task when it works in the simulator.</p>
          <ul className={styles.taskList}>
            {PART_B_TASKS.map((task, index) => {
              const checked = Boolean(answers.partBDone[task.id]);
              return (
                <li key={task.id}>
                  <label className={`${styles.taskItem} ${checked ? styles.taskItemChecked : ''}`}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        updateAnswers((prev) => ({
                          ...prev,
                          partBDone: { ...prev.partBDone, [task.id]: e.target.checked },
                        }))
                      }
                    />
                    <span>
                      <b>{index + 1}.</b> {task.label}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>

          <div className={styles.fieldBlock}>
            <label className={examStyles.label} htmlFor="delay-reason">
              Your sentence: explain why you chose your delay() numbers
            </label>
            <textarea
              id="delay-reason"
              className={examStyles.textarea}
              value={answers.delayReason}
              onChange={(e) => updateAnswers((prev) => ({ ...prev, delayReason: e.target.value }))}
              placeholder="Write one sentence..."
            />
          </div>

          <p className={styles.fieldHelp}>
            You need three screenshots: one after you change the speed (task 2), one once your
            pattern works (task 3), and one of the 2-LED project (task 4). Your pattern code
            replaces your speed code, so take the speed screenshot before you build the pattern.
            Take each one while the simulation is running so the LED is visible.
          </p>
          <div className={styles.evidenceStack}>
            {evidence('smartWokwi')}
            {evidence('smartWokwiPattern')}
            {evidence('smartWokwiTurns')}
            {evidence('smartWokwiExtra')}
          </div>

          <div className={styles.fieldBlock}>
            <label className={examStyles.label} htmlFor="wokwi-code">
              Optional: paste your single-LED code (helps your teacher read it)
            </label>
            <p className={styles.fieldHelp}>
              In Wokwi, click in the code, press <b>Ctrl+A</b> then <b>Ctrl+C</b> (Mac: Cmd+A,
              Cmd+C), then click here and press <b>Ctrl+V</b> (Mac: Cmd+V).
            </p>
            <textarea
              id="wokwi-code"
              className={`${examStyles.textarea} ${styles.codeArea}`}
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="off"
              autoComplete="off"
              value={answers.wokwiCode}
              onChange={(e) => updateAnswers((prev) => ({ ...prev, wokwiCode: e.target.value }))}
              placeholder="Paste your single-LED code here..."
            />
          </div>

          <div className={styles.fieldBlock}>
            <label className={examStyles.label} htmlFor="wokwi-code-turns">
              Optional: paste your 2-LED code
            </label>
            <textarea
              id="wokwi-code-turns"
              className={`${examStyles.textarea} ${styles.codeArea}`}
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="off"
              autoComplete="off"
              value={answers.wokwiCodeTurns}
              onChange={(e) =>
                updateAnswers((prev) => ({ ...prev, wokwiCodeTurns: e.target.value }))
              }
              placeholder="Paste your 2-LED code here..."
            />
          </div>

          <div className={styles.infoCard}>
            <strong>Bonus (optional, up to {SMART_HOME_EXAM_META.maxBonus} marks)</strong>
            Open the{' '}
            <a
              href={SMART_HOME_EXAM_META.servoExampleUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              servo example from class
            </a>
            . Change the angle or the speed to show something moving, such as a gate or a door.
          </div>
          <div className={styles.evidenceStack}>{evidence('smartServo')}</div>
          <div className={styles.fieldBlock}>
            <label className={examStyles.label} htmlFor="bonus-note">
              Optional: what did you change on the servo?
            </label>
            <textarea
              id="bonus-note"
              className={examStyles.textarea}
              value={answers.bonusNote}
              onChange={(e) => updateAnswers((prev) => ({ ...prev, bonusNote: e.target.value }))}
              placeholder="Write what you changed..."
            />
          </div>

          {questions('B')}

          <div className={styles.stepFooter}>
            <button type="button" className={examStyles.secondaryBtn} onClick={() => goTo(1)}>
              &larr; Back to Part A
            </button>
            <button type="button" className={examStyles.primaryBtn} onClick={() => goTo(3)}>
              Next: Part C &rarr;
            </button>
          </div>
        </section>
      )}

      {step === 3 && (
        <section className={examStyles.section} aria-labelledby="part-c-title">
          <div className={examStyles.sectionHeader}>
            <h2 id="part-c-title" className={examStyles.sectionTitle}>
              Part C: The Showcase Page
            </h2>
            <span className={examStyles.marksBadge}>
              {SMART_HOME_PART_MAX.C} marks &bull; about {PART_MINUTES.C} minutes
            </span>
          </div>

          <p className={styles.stepIntro}>
            Open your{' '}
            <a href={SMART_HOME_EXAM_META.strawPageUrl} target="_blank" rel="noopener noreferrer">
              Straw.page
            </a>{' '}
            website and add or update one page. Reuse your existing website. You do not need to
            build a new site.
          </p>

          <div className={styles.infoCard}>
            <strong>Your screenshots for the page</strong>
            Save these to your device, then add them to your Straw.page.
            <div className={styles.buttonRow} style={{ marginTop: '0.75rem' }}>
              {(['smartFloorPlan', 'smartWokwiPattern', 'smartWokwiTurns'] as const).map(
                (section) => {
                  const href = downloadLinkFor(section);
                  const label =
                    section === 'smartFloorPlan'
                      ? 'floor plan screenshot'
                      : section === 'smartWokwiPattern'
                        ? 'pattern screenshot'
                        : '2-LED screenshot';
                  return href ? (
                    <a
                      key={section}
                      className={examStyles.secondaryBtn}
                      href={href}
                      download={uploads[section]?.filename}
                    >
                      Save {label}
                    </a>
                  ) : (
                    <button
                      key={section}
                      type="button"
                      className={styles.linkButton}
                      onClick={() => goTo(section === 'smartFloorPlan' ? 1 : 2)}
                    >
                      The {label} is not saved yet. Go to Part{' '}
                      {section === 'smartFloorPlan' ? 'A' : 'B'}.
                    </button>
                  );
                },
              )}
            </div>
          </div>

          <p className={styles.fieldHelp}>Your page must include all of these. Tick each one.</p>
          <ul className={styles.taskList}>
            {PART_C_REQUIREMENTS.map((req) => {
              const checked = Boolean(answers.partCDone[req.id]);
              return (
                <li key={req.id}>
                  <label className={`${styles.taskItem} ${checked ? styles.taskItemChecked : ''}`}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        updateAnswers((prev) => ({
                          ...prev,
                          partCDone: { ...prev.partCDone, [req.id]: e.target.checked },
                        }))
                      }
                    />
                    <span>{req.label}</span>
                  </label>
                </li>
              );
            })}
          </ul>

          <p className={styles.fieldHelp}>
            Safe sharing: use a fictional name for your home and do not post personal contact
            details.
          </p>

          <div className={styles.evidenceStack}>{evidence('smartWebsite')}</div>

          <div className={styles.fieldBlock}>
            <label className={examStyles.label} htmlFor="published-link">
              Optional: published link (only if your teacher approves)
            </label>
            <input
              id="published-link"
              type="url"
              inputMode="url"
              className={examStyles.input}
              value={answers.publishedLink}
              onChange={(e) =>
                updateAnswers((prev) => ({ ...prev, publishedLink: e.target.value }))
              }
              placeholder="https://..."
            />
          </div>

          {questions('C')}

          <div className={styles.stepFooter}>
            <button type="button" className={examStyles.secondaryBtn} onClick={() => goTo(2)}>
              &larr; Back to Part B
            </button>
            <button type="button" className={examStyles.primaryBtn} onClick={() => goTo(4)}>
              Next: Check and submit &rarr;
            </button>
          </div>
        </section>
      )}

      {step === 4 && (
        <section className={examStyles.section} aria-labelledby="submit-title">
          <div className={examStyles.sectionHeader}>
            <h2 id="submit-title" className={examStyles.sectionTitle}>
              Check and submit
            </h2>
            <span className={examStyles.marksBadge}>about {PART_MINUTES.Check} minutes</span>
          </div>

          <div className={styles.reviewGrid}>
            <ReviewRow
              title="Part A: Floor plan screenshot"
              ok={progress.partA.screenshot}
              onFix={() => goTo(1)}
            />
            <ReviewRow
              title="Part A: Smart light and location sentence"
              ok={progress.partA.sentence}
              text={answers.featureSentence}
              onFix={() => goTo(1)}
            />
            <ReviewRow
              title="Part A: Questions"
              ok={progress.partA.unanswered === 0}
              missingLabel="Not all answered"
              text={answeredText('A')}
              onFix={() => goTo(1)}
            />
            <ReviewRow
              title="Part B: Tasks ticked"
              ok={progress.partB.tasks}
              missingLabel="Not all ticked"
              text={`${PART_B_TASKS.filter((t) => answers.partBDone[t.id]).length} of ${PART_B_TASKS.length} ticked`}
              onFix={() => goTo(2)}
            />
            <ReviewRow
              title="Part B: Delay choice sentence"
              ok={progress.partB.sentence}
              text={answers.delayReason}
              onFix={() => goTo(2)}
            />
            <ReviewRow
              title="Part B: Speed screenshot (task 2)"
              ok={progress.partB.screenshot}
              onFix={() => goTo(2)}
            />
            <ReviewRow
              title="Part B: Pattern screenshot (task 3)"
              ok={progress.partB.patternScreenshot}
              onFix={() => goTo(2)}
            />
            <ReviewRow
              title="Part B: 2-LED screenshot (task 4)"
              ok={progress.partB.turnsScreenshot}
              onFix={() => goTo(2)}
            />
            <ReviewRow
              title="Part B: Questions"
              ok={progress.partB.unanswered === 0}
              missingLabel="Not all answered"
              text={answeredText('B')}
              onFix={() => goTo(2)}
            />
            <ReviewRow
              title="Bonus: Servo screenshot"
              ok={Boolean(uploads.smartServo)}
              missingLabel="Optional"
              onFix={() => goTo(2)}
            />
            <ReviewRow
              title="Part C: Website page checklist"
              ok={progress.partC.checklist}
              missingLabel="Not all ticked"
              text={`${PART_C_REQUIREMENTS.filter((r) => answers.partCDone[r.id]).length} of ${PART_C_REQUIREMENTS.length} ticked`}
              onFix={() => goTo(3)}
            />
            <ReviewRow
              title="Part C: Finished website page screenshot"
              ok={progress.partC.screenshot}
              onFix={() => goTo(3)}
            />
            <ReviewRow
              title="Part C: Questions"
              ok={progress.partC.unanswered === 0}
              missingLabel="Not all answered"
              text={answeredText('C')}
              onFix={() => goTo(3)}
            />
          </div>

          {submitError && (
            <div className={examStyles.errorBox} style={{ marginTop: '1rem' }}>
              {submitError}
            </div>
          )}

          <div style={{ marginTop: '1.5rem' }}>
            {confirmIncomplete && progress.missing.length > 0 ? (
              <div className={examStyles.warningBox}>
                <p style={{ marginBottom: '0.5rem' }}>Some work is still missing:</p>
                <ul style={{ margin: '0 0 0.75rem 1.2rem' }}>
                  {progress.missing.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
                <p style={{ marginBottom: '0.75rem' }}>
                  Once you submit, your answers are locked. You can still add a missing screenshot
                  after submitting. Submit now?
                </p>
                <div className={styles.buttonRow}>
                  <button
                    type="button"
                    className={examStyles.primaryBtn}
                    disabled={submitting}
                    onClick={() => void handleSubmit(true)}
                  >
                    {submitting ? 'Submitting...' : 'Yes, submit now'}
                  </button>
                  <button
                    type="button"
                    className={examStyles.secondaryBtn}
                    disabled={submitting}
                    onClick={() => setConfirmIncomplete(false)}
                  >
                    Go back and finish
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                className={examStyles.primaryBtn}
                disabled={submitting}
                onClick={() => void handleSubmit(false)}
              >
                {submitting ? 'Submitting exam...' : 'Submit exam'}
              </button>
            )}
          </div>
        </section>
      )}
    </main>
  );
}

function ReviewRow({
  title,
  ok,
  text,
  missingLabel = 'Missing',
  onFix,
}: {
  title: string;
  ok: boolean;
  text?: string;
  missingLabel?: string;
  onFix: () => void;
}) {
  return (
    <div className={styles.reviewItem}>
      <div>
        <strong>{title}</strong>
        {text?.trim() ? <p className={styles.reviewText}>{text}</p> : null}
        {!ok && (
          <button type="button" className={styles.linkButton} onClick={onFix}>
            Go to this part
          </button>
        )}
      </div>
      <span className={ok ? styles.reviewOk : styles.reviewMissing}>
        {ok ? '✓ Done' : missingLabel}
      </span>
    </div>
  );
}
