'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  PART_A1_QUESTIONS,
  PART_A2_CATEGORIES,
  PART_A2_DESCRIPTIONS,
  PART_B1_STEPS,
  PART_B3_QUESTIONS,
  SCRATCH_EXAM_ID,
  SCRATCH_EXAM_META,
  SCRATCH_WORD_BANK,
  type ScratchExamAnswers,
} from '@/domains/unit-exams/scratch-exam';
import type { UploadedExamFile } from '@/domains/unit-exams/types';
import {
  saveScratchDraft,
  submitScratchExam,
  type ScratchAttempt,
} from '../actions';
import ExamUploadBox from './ExamUploadBox';
import styles from '../exams.module.css';

export default function ScratchExamClient({
  initialAttempt,
  studentName,
}: {
  initialAttempt: ScratchAttempt;
  studentName: string;
}) {
  const router = useRouter();
  const storageKey = `ict-dojo-exam-${initialAttempt.examId}-${initialAttempt.studentId}`;

  const [answers, setAnswers] = useState<ScratchExamAnswers>(initialAttempt.answers);
  const [uploads, setUploads] = useState(initialAttempt.uploads);

  const [saveMessage, setSaveMessage] = useState('Draft synced');
  const [submitting, setSubmitting] = useState(false);
  const [confirmIncomplete, setConfirmIncomplete] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const dirtyRef = useRef(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const raw = localStorage.getItem(storageKey);
        if (!raw) return;
        const parsed = JSON.parse(raw) as { answers?: ScratchExamAnswers; savedAt?: number };
        if (!parsed?.answers || !parsed.savedAt) return;
        const serverTime = Date.parse(initialAttempt.lastSavedAt || initialAttempt.startedAt);
        if (parsed.savedAt > serverTime) {
          setAnswers(parsed.answers);
          dirtyRef.current = true;
        }
      } catch {
        // Ignore malformed localStorage
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [storageKey, initialAttempt.lastSavedAt, initialAttempt.startedAt]);

  const updateAnswers = useCallback(
    (updater: (prev: ScratchExamAnswers) => ScratchExamAnswers) => {
      setAnswers((prev) => {
        const next = updater(prev);
        dirtyRef.current = true;
        setSaveMessage('Unsaved changes...');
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
      setSaveMessage('Saving draft...');
      void saveScratchDraft(answers).then((res) => {
        if (res.ok) {
          setSaveMessage(`Saved at ${new Date(res.data.savedAt).toLocaleTimeString()}`);
        } else {
          dirtyRef.current = true;
          setSaveMessage('Save failed (will retry)');
        }
      });
    }, 3000);
    return () => clearTimeout(timer);
  }, [answers]);

  async function handleManualSave() {
    setSaveMessage('Saving draft...');
    const res = await saveScratchDraft(answers);
    if (res.ok) {
      dirtyRef.current = false;
      setSaveMessage(`Saved at ${new Date(res.data.savedAt).toLocaleTimeString()}`);
    } else {
      setSaveMessage(res.error);
    }
  }

  const partADone =
    PART_A1_QUESTIONS.every((q) => Boolean(answers.a1[q.id])) &&
    PART_A2_CATEGORIES.every((c) => Boolean(answers.a2[c.id]));
  const partBDone =
    PART_B1_STEPS.every((s) => Boolean(answers.b1[s.id])) &&
    Boolean(answers.b2.step1.trim() && answers.b2.step2.trim() && answers.b2.step3.trim() && answers.b2.step4.trim()) &&
    PART_B3_QUESTIONS.every((q) => Boolean(answers.b3[q.id]));
  const partCDone =
    Boolean(answers.c1.q1.trim() && answers.c2.q4.trim() && answers.c3.q7.trim()) &&
    Boolean(uploads.partCCode) &&
    Boolean(uploads.partCGame);
  const partDDone = Boolean(answers.d3 && answers.d4.trim() && uploads.partDWokwi);

  const hasMissing = !partADone || !partBDone || !partCDone || !partDDone;

  async function handleFinalSubmit(force = false) {
    if (hasMissing && !force) {
      setConfirmIncomplete(true);
      return;
    }

    setSubmitting(true);
    setSubmitError('');
    try {
      const res = await submitScratchExam(answers);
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
      setSubmitError('Could not submit your exam. Your draft is saved — please try again.');
      setSubmitting(false);
    }
  }

  function onFileUploaded(section: 'partCCode' | 'partCGame' | 'partDWokwi', file: UploadedExamFile) {
    setUploads((prev) => ({ ...prev, [section]: file }));
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.kicker}>Candidate: {studentName}</p>
          <h1 className={styles.title}>{SCRATCH_EXAM_META.title}</h1>
          <p className={styles.subtitle}>{SCRATCH_EXAM_META.subtitle}</p>
        </div>
        <Link href="/exams" className={styles.backLink}>
          &larr; Exam area
        </Link>
      </header>

      <div className={styles.statusBar}>
        <div>
          <strong>Total Marks: {SCRATCH_EXAM_META.totalMarks}</strong>
          <span className={styles.questionMarks}>({SCRATCH_EXAM_META.timeLimitLabel})</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <span className={styles.saveStatus}>{saveMessage}</span>
          <button type="button" className={styles.secondaryBtn} onClick={handleManualSave}>
            Save Draft
          </button>
        </div>
      </div>

      {/* Quick Project Links */}
      <section className={styles.section} aria-label="Exam project links">
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>Project Links for This Exam</h2>
          <span className={styles.marksBadge}>Open in new tab</span>
        </div>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
          <a
            href={SCRATCH_EXAM_META.pongProjectUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.primaryBtn}
          >
            Open Class Pong Project (Scratch) &nearr;
          </a>
          <a
            href={SCRATCH_EXAM_META.wokwiProjectUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.secondaryBtn}
          >
            Open Wokwi ESP32 Project &nearr;
          </a>
        </div>
      </section>

      {/* Part A */}
      <section className={styles.section} aria-labelledby="part-a-title">
        <div className={styles.sectionHeader}>
          <h2 id="part-a-title" className={styles.sectionTitle}>
            Part A: Scratch Basics
          </h2>
          <span className={styles.marksBadge}>10 marks</span>
        </div>

        <div className={styles.questionBlock}>
          <p className={styles.questionPrompt}>
            A1. Label the parts of the Scratch window using the word bank.
            <span className={styles.questionMarks}>(5 marks — 1 each)</span>
          </p>
          <p className={styles.saveStatus} style={{ marginBottom: '0.75rem' }}>
            Word bank: {SCRATCH_WORD_BANK.join(' · ')}
          </p>

          <table className={styles.matchingTable}>
            <thead>
              <tr>
                <th>Description</th>
                <th>Scratch Window Part</th>
              </tr>
            </thead>
            <tbody>
              {PART_A1_QUESTIONS.map((q) => (
                <tr key={q.id}>
                  <td>
                    {q.number}. {q.prompt}
                  </td>
                  <td>
                    <select
                      className={styles.input}
                      aria-label={`Part A1 question ${q.number}`}
                      value={answers.a1[q.id] ?? ''}
                      onChange={(e) =>
                        updateAnswers((prev) => ({
                          ...prev,
                          a1: { ...prev.a1, [q.id]: e.target.value },
                        }))
                      }
                    >
                      <option value="">Choose part...</option>
                      {SCRATCH_WORD_BANK.map((word) => (
                        <option key={word} value={word}>
                          {word}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className={styles.questionBlock}>
          <p className={styles.questionPrompt}>
            A2. Match each block category to what it does.
            <span className={styles.questionMarks}>(5 marks — 1 each)</span>
          </p>
          <table className={styles.matchingTable}>
            <thead>
              <tr>
                <th>Block Category</th>
                <th>What It Does</th>
              </tr>
            </thead>
            <tbody>
              {PART_A2_CATEGORIES.map((cat) => (
                <tr key={cat.id}>
                  <td>
                    <strong>{cat.label}</strong>
                  </td>
                  <td>
                    <select
                      className={styles.input}
                      aria-label={`Match for ${cat.label}`}
                      value={answers.a2[cat.id] ?? ''}
                      onChange={(e) =>
                        updateAnswers((prev) => ({
                          ...prev,
                          a2: { ...prev.a2, [cat.id]: e.target.value },
                        }))
                      }
                    >
                      <option value="">Select description...</option>
                      {PART_A2_DESCRIPTIONS.map((desc) => (
                        <option key={desc.key} value={desc.key}>
                          {desc.label}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Part B */}
      <section className={styles.section} aria-labelledby="part-b-title">
        <div className={styles.sectionHeader}>
          <h2 id="part-b-title" className={styles.sectionTitle}>
            Part B: Sequences and Coordinates
          </h2>
          <span className={styles.marksBadge}>10 marks</span>
        </div>

        <div className={styles.questionBlock}>
          <p className={styles.questionPrompt}>
            B1. The steps for brushing teeth are mixed up. Number them 1-3 in the correct order.
            <span className={styles.questionMarks}>(3 marks)</span>
          </p>
          <table className={styles.matchingTable}>
            <thead>
              <tr>
                <th>Step</th>
                <th style={{ width: '140px' }}>Order (1-3)</th>
              </tr>
            </thead>
            <tbody>
              {PART_B1_STEPS.map((step) => (
                <tr key={step.id}>
                  <td>{step.label}</td>
                  <td>
                    <select
                      className={styles.input}
                      aria-label={`Order for ${step.label}`}
                      value={answers.b1[step.id] ?? ''}
                      onChange={(e) =>
                        updateAnswers((prev) => ({
                          ...prev,
                          b1: { ...prev.b1, [step.id]: e.target.value },
                        }))
                      }
                    >
                      <option value="">Order...</option>
                      <option value="1">1</option>
                      <option value="2">2</option>
                      <option value="3">3</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className={styles.questionBlock}>
          <p className={styles.questionPrompt}>
            B2. Write your own real-life sequence with at least 4 steps (example: making cereal,
            morning routine). Each step must be in the correct order.
            <span className={styles.questionMarks}>(4 marks)</span>
          </p>
          <div style={{ display: 'grid', gap: '0.75rem' }}>
            {(['step1', 'step2', 'step3', 'step4'] as const).map((stepKey, idx) => (
              <div key={stepKey}>
                <label className={styles.label} htmlFor={`b2-${stepKey}`}>
                  Step {idx + 1}
                </label>
                <input
                  id={`b2-${stepKey}`}
                  type="text"
                  className={styles.input}
                  value={answers.b2[stepKey]}
                  onChange={(e) =>
                    updateAnswers((prev) => ({
                      ...prev,
                      b2: { ...prev.b2, [stepKey]: e.target.value },
                    }))
                  }
                  placeholder={`Write step ${idx + 1}...`}
                />
              </div>
            ))}
          </div>
        </div>

        <div className={styles.questionBlock}>
          <p className={styles.questionPrompt}>
            B3. In Scratch, the X-axis moves a sprite LEFT and RIGHT, and the Y-axis moves a sprite
            UP and DOWN. Select the correct answer.
            <span className={styles.questionMarks}>(3 marks — 1 each)</span>
          </p>

          {PART_B3_QUESTIONS.map((q) => {
            const selected = answers.b3[q.id];
            return (
              <div key={q.id} className={styles.questionBlock}>
                <p className={styles.questionPrompt}>
                  {q.roman}. {q.prompt}
                </p>
                <div className={styles.mcOptions} role="radiogroup" aria-label={`B3 ${q.roman}`}>
                  {q.options.map((opt) => {
                    const isSelected = selected === opt.key;
                    return (
                      <label
                        key={opt.key}
                        className={`${styles.mcOption} ${isSelected ? styles.mcOptionSelected : ''}`}
                      >
                        <input
                          type="radio"
                          name={`b3-${q.id}`}
                          value={opt.key}
                          checked={isSelected}
                          onChange={() =>
                            updateAnswers((prev) => ({
                              ...prev,
                              b3: { ...prev.b3, [q.id]: opt.key },
                            }))
                          }
                        />
                        <span>
                          <strong>{opt.key})</strong> {opt.label}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Part C */}
      <section className={styles.section} aria-labelledby="part-c-title">
        <div className={styles.sectionHeader}>
          <h2 id="part-c-title" className={styles.sectionTitle}>
            Part C: Pong Project — Explore and Modify
          </h2>
          <span className={styles.marksBadge}>20 marks</span>
        </div>
        <p className={styles.subtitle} style={{ marginBottom: '1rem' }}>
          Open the class Pong project:{' '}
          <a
            href={SCRATCH_EXAM_META.pongProjectUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            {SCRATCH_EXAM_META.pongProjectUrl}
          </a>{' '}
          — Play it first, then look inside the code to answer the questions. Take screenshots where
          asked.
        </p>

        <h3 className={styles.label} style={{ fontSize: '1rem', marginTop: '1rem' }}>
          C1. Explore (6 marks)
        </h3>
        <div className={styles.questionBlock}>
          <label htmlFor="c1-q1" className={styles.questionPrompt} style={{ display: 'block' }}>
            1. Play the game once. What is the goal of the game? Write one sentence.
            <span className={styles.questionMarks}>(2 marks)</span>
          </label>
          <textarea
            id="c1-q1"
            className={styles.textarea}
            value={answers.c1.q1}
            onChange={(e) =>
              updateAnswers((prev) => ({ ...prev, c1: { ...prev.c1, q1: e.target.value } }))
            }
          />
        </div>
        <div className={styles.questionBlock}>
          <label htmlFor="c1-q2" className={styles.questionPrompt} style={{ display: 'block' }}>
            2. How many sprites does the project use? List their names.
            <span className={styles.questionMarks}>(2 marks)</span>
          </label>
          <textarea
            id="c1-q2"
            className={styles.textarea}
            value={answers.c1.q2}
            onChange={(e) =>
              updateAnswers((prev) => ({ ...prev, c1: { ...prev.c1, q2: e.target.value } }))
            }
          />
        </div>
        <div className={styles.questionBlock}>
          <label htmlFor="c1-q3" className={styles.questionPrompt} style={{ display: 'block' }}>
            3. Find ONE variable in the project. What is it called and what do you think it counts?
            <span className={styles.questionMarks}>(2 marks)</span>
          </label>
          <textarea
            id="c1-q3"
            className={styles.textarea}
            value={answers.c1.q3}
            onChange={(e) =>
              updateAnswers((prev) => ({ ...prev, c1: { ...prev.c1, q3: e.target.value } }))
            }
          />
        </div>

        <h3 className={styles.label} style={{ fontSize: '1rem', marginTop: '1.5rem' }}>
          C2. Explain the code (8 marks)
        </h3>
        <div className={styles.questionBlock}>
          <label htmlFor="c2-q4" className={styles.questionPrompt} style={{ display: 'block' }}>
            4. The ball keeps moving the whole game. Which kind of block makes this happen: a loop,
            a variable, or a sound block? Explain your answer in one sentence.
            <span className={styles.questionMarks}>(3 marks)</span>
          </label>
          <textarea
            id="c2-q4"
            className={styles.textarea}
            value={answers.c2.q4}
            onChange={(e) =>
              updateAnswers((prev) => ({ ...prev, c2: { ...prev.c2, q4: e.target.value } }))
            }
          />
        </div>
        <div className={styles.questionBlock}>
          <label htmlFor="c2-q5" className={styles.questionPrompt} style={{ display: 'block' }}>
            5. Find the block that makes the ball bounce. Does the ball bounce off the edge, off the
            paddle, or both? How do you know?
            <span className={styles.questionMarks}>(3 marks)</span>
          </label>
          <textarea
            id="c2-q5"
            className={styles.textarea}
            value={answers.c2.q5}
            onChange={(e) =>
              updateAnswers((prev) => ({ ...prev, c2: { ...prev.c2, q5: e.target.value } }))
            }
          />
        </div>
        <div className={styles.questionBlock}>
          <label htmlFor="c2-q6" className={styles.questionPrompt} style={{ display: 'block' }}>
            6. The paddle follows your mouse. Which value do you think the paddle is copying: mouse
            X, mouse Y, or a random number? Why does that make sense for a paddle at the bottom of
            the screen?
            <span className={styles.questionMarks}>(2 marks)</span>
          </label>
          <textarea
            id="c2-q6"
            className={styles.textarea}
            value={answers.c2.q6}
            onChange={(e) =>
              updateAnswers((prev) => ({ ...prev, c2: { ...prev.c2, q6: e.target.value } }))
            }
          />
        </div>

        <h3 className={styles.label} style={{ fontSize: '1rem', marginTop: '1.5rem' }}>
          C3. Modify the game (6 marks)
        </h3>
        <div className={styles.questionBlock}>
          <label htmlFor="c3-q7" className={styles.questionPrompt} style={{ display: 'block' }}>
            7. Make the ball move FASTER by changing one number in the code. Play it to check.
            Which number did you change and what did you change it to?
            <span className={styles.questionMarks}>(2 marks)</span>
          </label>
          <textarea
            id="c3-q7"
            className={styles.textarea}
            value={answers.c3.q7}
            onChange={(e) =>
              updateAnswers((prev) => ({ ...prev, c3: { ...prev.c3, q7: e.target.value } }))
            }
          />
        </div>
        <div className={styles.questionBlock}>
          <label htmlFor="c3-q8" className={styles.questionPrompt} style={{ display: 'block' }}>
            8. Make ONE other change of your choice: change a color, add or swap a sound, or change
            a starting position. Describe your change below.
            <span className={styles.questionMarks}>(2 marks)</span>
          </label>
          <textarea
            id="c3-q8"
            className={styles.textarea}
            value={answers.c3.q8}
            onChange={(e) =>
              updateAnswers((prev) => ({ ...prev, c3: { ...prev.c3, q8: e.target.value } }))
            }
          />
        </div>

        <div className={styles.questionBlock}>
          <p className={styles.questionPrompt}>
            9. Screenshot requirement: upload ONE screenshot of your modified code and ONE screenshot
            of the game running.
            <span className={styles.questionMarks}>(2 marks)</span>
          </p>
          <div style={{ display: 'grid', gap: '1rem' }}>
            <ExamUploadBox
              examId={SCRATCH_EXAM_ID}
              section="partCCode"
              title="Screenshot 1: Modified Scratch Code (.png, .jpg, or .pdf)"
              accept=".png,.jpg,.jpeg,.webp,.pdf,.docx,.doc"
              chooseLabel="Upload Code Screenshot"
              replaceLabel="Replace Code Screenshot"
              existingFile={uploads.partCCode}
              onUploaded={(file) => onFileUploaded('partCCode', file)}
            />
            <ExamUploadBox
              examId={SCRATCH_EXAM_ID}
              section="partCGame"
              title="Screenshot 2: Pong Game Running (.png, .jpg, or .pdf)"
              accept=".png,.jpg,.jpeg,.webp,.pdf,.docx,.doc"
              chooseLabel="Upload Game Screenshot"
              replaceLabel="Replace Game Screenshot"
              existingFile={uploads.partCGame}
              onUploaded={(file) => onFileUploaded('partCGame', file)}
            />
          </div>
        </div>
      </section>

      {/* Part D */}
      <section className={styles.section} aria-labelledby="part-d-title">
        <div className={styles.sectionHeader}>
          <h2 id="part-d-title" className={styles.sectionTitle}>
            Part D: Wokwi ESP32
          </h2>
          <span className={styles.marksBadge}>10 marks</span>
        </div>
        <p className={styles.subtitle} style={{ marginBottom: '1rem' }}>
          Open the pre-wired ESP32 project in Wokwi:{' '}
          <a
            href={SCRATCH_EXAM_META.wokwiProjectUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            {SCRATCH_EXAM_META.wokwiProjectUrl}
          </a>
          . The circuit is already built — an LED is connected to pin 2. You only edit the code.
        </p>

        <div className={styles.questionBlock}>
          <label htmlFor="d1" className={styles.questionPrompt} style={{ display: 'block' }}>
            D1. Open the project and press the play button to run it. Watch the LED for a few
            seconds. Describe what you observe.
            <span className={styles.questionMarks}>(2 marks)</span>
          </label>
          <input
            id="d1"
            type="text"
            className={styles.input}
            value={answers.d1}
            onChange={(e) => updateAnswers((prev) => ({ ...prev, d1: e.target.value }))}
            placeholder="Describe what the LED does..."
          />
        </div>

        <div className={styles.questionBlock}>
          <label htmlFor="d2" className={styles.questionPrompt} style={{ display: 'block' }}>
            D2. In the code, find the delay() numbers. Change both delay values so the LED blinks
            twice as fast. Run it to check. What values did you set them to?
            <span className={styles.questionMarks}>(3 marks)</span>
          </label>
          <input
            id="d2"
            type="text"
            className={styles.input}
            value={answers.d2}
            onChange={(e) => updateAnswers((prev) => ({ ...prev, d2: e.target.value }))}
            placeholder="Write the new delay() values..."
          />
        </div>

        <div className={styles.questionBlock}>
          <p className={styles.questionPrompt}>
            D3. Before running it, predict: if you change a delay from 1000 to 100, will the LED
            blink faster or slower?
            <span className={styles.questionMarks}>(2 marks)</span>
          </p>
          <div className={styles.mcOptions} role="radiogroup" aria-label="D3 prediction">
            {(['Faster', 'Slower'] as const).map((option) => {
              const isSelected = answers.d3 === option;
              return (
                <label
                  key={option}
                  className={`${styles.mcOption} ${isSelected ? styles.mcOptionSelected : ''}`}
                >
                  <input
                    type="radio"
                    name="part-d3"
                    value={option}
                    checked={isSelected}
                    onChange={() => updateAnswers((prev) => ({ ...prev, d3: option }))}
                  />
                  <span>{option}</span>
                </label>
              );
            })}
          </div>
        </div>

        <div className={styles.questionBlock}>
          <label htmlFor="d4" className={styles.questionPrompt} style={{ display: 'block' }}>
            D4. Answer in one or two sentences: the ESP32 code runs inside a loop() that repeats
            forever. The Pong ball also moves forever. What block in BOTH the Pong project and the
            ESP32 code makes this repeated movement happen?
            <span className={styles.questionMarks}>(3 marks)</span>
          </label>
          <textarea
            id="d4"
            className={styles.textarea}
            value={answers.d4}
            onChange={(e) => updateAnswers((prev) => ({ ...prev, d4: e.target.value }))}
          />
        </div>

        <div className={styles.questionBlock}>
          <p className={styles.questionPrompt}>
            When you are finished, upload a screenshot of your Wokwi project showing the code and
            the LED.
          </p>
          <ExamUploadBox
            examId={SCRATCH_EXAM_ID}
            section="partDWokwi"
            title="Upload Wokwi Screenshot (Code & LED)"
            accept=".png,.jpg,.jpeg,.webp,.pdf,.docx,.doc"
            chooseLabel="Upload Wokwi Screenshot"
            replaceLabel="Replace Wokwi Screenshot"
            existingFile={uploads.partDWokwi}
            onUploaded={(file) => onFileUploaded('partDWokwi', file)}
          />
        </div>
      </section>

      {/* Submit */}
      <section className={styles.submitFooter} aria-label="Submit exam">
        <h2 className={styles.sectionTitle}>Ready to Submit?</h2>
        <ul className={styles.checklist}>
          <li className={partADone ? styles.checkDone : styles.checkPending}>
            {partADone ? '✓' : '○'} Part A: Scratch Basics
          </li>
          <li className={partBDone ? styles.checkDone : styles.checkPending}>
            {partBDone ? '✓' : '○'} Part B: Sequences &amp; Coordinates
          </li>
          <li className={partCDone ? styles.checkDone : styles.checkPending}>
            {partCDone ? '✓' : '○'} Part C: Pong Answers &amp; 2 Screenshots
          </li>
          <li className={partDDone ? styles.checkDone : styles.checkPending}>
            {partDDone ? '✓' : '○'} Part D: Wokwi Answers &amp; Screenshot
          </li>
        </ul>

        {submitError && <div className={styles.errorBox}>{submitError}</div>}

        {confirmIncomplete && hasMissing ? (
          <div className={styles.warningBox}>
            <p style={{ marginBottom: '0.75rem' }}>
              One or more questions or screenshots appear incomplete. Once you submit, your answers
              are locked. Are you sure you want to submit now?
            </p>
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className={styles.primaryBtn}
                disabled={submitting}
                onClick={() => void handleFinalSubmit(true)}
              >
                {submitting ? 'Submitting...' : 'Yes, Submit Exam Now'}
              </button>
              <button
                type="button"
                className={styles.secondaryBtn}
                disabled={submitting}
                onClick={() => setConfirmIncomplete(false)}
              >
                Go Back and Check
              </button>
            </div>
          </div>
        ) : (
          <div>
            <button
              type="button"
              className={styles.primaryBtn}
              disabled={submitting}
              onClick={() => void handleFinalSubmit(false)}
            >
              {submitting ? 'Submitting Exam...' : 'Submit Exam'}
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
