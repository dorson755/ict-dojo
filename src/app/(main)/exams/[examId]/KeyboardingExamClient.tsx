'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import TypingEngine from '@/components/typing/TypingEngine';
import type { TypingSessionInput } from '@/domains/typing/types';
import {
  KEYBOARDING_EXAM_META,
  SECTION_A_MATCHING,
  SECTION_A_MULTIPLE_CHOICE,
  SECTION_A_SHORT_ANSWERS,
  SECTION_B_LINES,
  SECTION_C_PROMPT,
  SECTION_D_PROMPT,
  TYPING_SPEED_PASSAGE,
  type ProofreadingSegment,
} from '@/domains/unit-exams/keyboarding-exam';
import type {
  ExamAnswers,
  TypingAssessmentResult,
  UnitExamAttempt,
  UploadSection,
  UploadedExamFile,
} from '@/domains/unit-exams/types';
import {
  beginExamFileUpload,
  confirmExamFileUpload,
  saveExamDraft,
  saveTypingBenchmark,
  submitKeyboardingExam,
} from '../actions';
import styles from '../exams.module.css';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function renderProofSegment(segment: ProofreadingSegment, key: number) {
  if (segment.mark === 'caret') {
    return (
      <span key={key} className={styles.markCaretWrap}>
        <span className={styles.markCaretSymbol}>^</span>
        <span className={styles.markCaretChar}>{segment.text}</span>
      </span>
    );
  }
  if (segment.mark === 'doubleUnderline') {
    return (
      <span key={key} className={styles.markDoubleUnderline}>
        {segment.text}
      </span>
    );
  }
  if (segment.mark === 'strikethrough') {
    return (
      <span key={key} className={styles.markStrikethrough}>
        {segment.text}
      </span>
    );
  }
  if (segment.mark === 'wavyUnderline') {
    return (
      <span key={key} className={styles.markWavyUnderline}>
        {segment.text}
      </span>
    );
  }
  return <span key={key}>{segment.text}</span>;
}

export default function KeyboardingExamClient({
  initialAttempt,
  studentName,
}: {
  initialAttempt: UnitExamAttempt;
  studentName: string;
}) {
  const router = useRouter();
  const storageKey = `ict-dojo-exam-${initialAttempt.examId}-${initialAttempt.studentId}`;

  const [answers, setAnswers] = useState<ExamAnswers>(initialAttempt.answers);
  const [typingResult, setTypingResult] = useState<TypingAssessmentResult | undefined>(
    initialAttempt.typingResult,
  );
  const [uploads, setUploads] = useState<UnitExamAttempt['uploads']>(initialAttempt.uploads);

  const [saveMessage, setSaveMessage] = useState('Draft synced');
  const [typingSaving, setTypingSaving] = useState(false);
  const [typingError, setTypingError] = useState('');

  const [uploadingSection, setUploadingSection] = useState<UploadSection | null>(null);
  const [uploadStatus, setUploadStatus] = useState<Partial<Record<UploadSection, string>>>({});
  const [uploadError, setUploadError] = useState<Partial<Record<UploadSection, string>>>({});

  const [submitting, setSubmitting] = useState(false);
  const [confirmIncomplete, setConfirmIncomplete] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const dirtyRef = useRef(false);

  // Restore unsynced local draft if server answers are completely blank and localStorage has edits
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { answers?: ExamAnswers; savedAt?: number };
      if (!parsed?.answers || !parsed.savedAt) return;
      const serverTime = Date.parse(initialAttempt.lastSavedAt || initialAttempt.startedAt);
      if (parsed.savedAt > serverTime) {
        setAnswers(parsed.answers);
        dirtyRef.current = true;
      }
    } catch {
      // Ignore malformed localStorage
    }
  }, [storageKey, initialAttempt.lastSavedAt, initialAttempt.startedAt]);

  const updateAnswers = useCallback(
    (updater: (prev: ExamAnswers) => ExamAnswers) => {
      setAnswers((prev) => {
        const next = updater(prev);
        dirtyRef.current = true;
        setSaveMessage('Unsaved changes...');
        try {
          localStorage.setItem(storageKey, JSON.stringify({ answers: next, savedAt: Date.now() }));
        } catch {
          // Ignore storage quota errors
        }
        return next;
      });
    },
    [storageKey],
  );

  // Debounced auto-save to DynamoDB
  useEffect(() => {
    const timer = setTimeout(() => {
      if (!dirtyRef.current) return;
      dirtyRef.current = false;
      setSaveMessage('Saving draft...');
      void saveExamDraft(answers).then((res) => {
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
    const res = await saveExamDraft(answers);
    if (res.ok) {
      dirtyRef.current = false;
      setSaveMessage(`Saved at ${new Date(res.data.savedAt).toLocaleTimeString()}`);
    } else {
      setSaveMessage(res.error);
    }
  }

  const handleTypingComplete = useCallback(async (sessionData: TypingSessionInput) => {
    setTypingSaving(true);
    setTypingError('');
    try {
      const res = await saveTypingBenchmark(sessionData);
      if (!res.ok) {
        setTypingError(res.error);
      } else {
        setTypingResult(res.data);
      }
    } catch {
      setTypingError('Could not save your typing speed score. Please alert your teacher.');
    } finally {
      setTypingSaving(false);
    }
  }, []);

  async function handleFileSelect(section: UploadSection, file: File | undefined) {
    if (!file) return;
    setUploadingSection(section);
    setUploadError((prev) => ({ ...prev, [section]: undefined }));
    setUploadStatus((prev) => ({ ...prev, [section]: 'Preparing secure upload...' }));

    try {
      const prep = await beginExamFileUpload({
        section,
        filename: file.name,
        size: file.size,
        contentType: file.type,
      });
      if (!prep.ok) {
        setUploadError((prev) => ({ ...prev, [section]: prep.error }));
        setUploadStatus((prev) => ({ ...prev, [section]: undefined }));
        return;
      }

      setUploadStatus((prev) => ({ ...prev, [section]: `Uploading ${file.name}...` }));
      const formData = new FormData();
      for (const [k, v] of Object.entries(prep.data.fields)) {
        formData.append(k, v);
      }
      formData.append('file', file);

      const uploadResponse = await fetch(prep.data.url, {
        method: 'POST',
        body: formData,
      });
      if (!uploadResponse.ok) {
        throw new Error(`Upload rejected by storage (${uploadResponse.status}).`);
      }

      setUploadStatus((prev) => ({ ...prev, [section]: 'Verifying upload...' }));
      const confirmed = await confirmExamFileUpload({
        section,
        key: prep.data.key,
        filename: file.name,
        size: file.size,
      });
      if (!confirmed.ok) {
        setUploadError((prev) => ({ ...prev, [section]: confirmed.error }));
        setUploadStatus((prev) => ({ ...prev, [section]: undefined }));
        return;
      }

      setUploads((prev) => ({ ...prev, [section]: confirmed.data as UploadedExamFile }));
      setUploadStatus((prev) => ({ ...prev, [section]: undefined }));
    } catch (error) {
      setUploadError((prev) => ({
        ...prev,
        [section]: error instanceof Error ? error.message : 'Upload failed. Please try again.',
      }));
      setUploadStatus((prev) => ({ ...prev, [section]: undefined }));
    } finally {
      setUploadingSection(null);
    }
  }

  const sectionADone =
    Boolean(answers.shortAnswers.q1.trim()) &&
    Object.keys(answers.multipleChoice).length === SECTION_A_MULTIPLE_CHOICE.length;
  const sectionBDone = Boolean(answers.proofreadingPassage.trim());
  const sectionCDone = Boolean(uploads.sectionC);
  const sectionDDone = Boolean(uploads.sectionD);
  const typingDone = Boolean(typingResult);

  const hasMissing = !typingDone || !sectionADone || !sectionBDone || !sectionCDone || !sectionDDone;

  async function handleFinalSubmit(force = false) {
    if (hasMissing && !force) {
      setConfirmIncomplete(true);
      return;
    }

    setSubmitting(true);
    setSubmitError('');
    try {
      const res = await submitKeyboardingExam(answers);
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

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.kicker}>Candidate: {studentName}</p>
          <h1 className={styles.title}>{KEYBOARDING_EXAM_META.title}</h1>
          <p className={styles.subtitle}>{KEYBOARDING_EXAM_META.subtitle}</p>
        </div>
        <Link href="/exams" className={styles.backLink}>
          &larr; Exam area
        </Link>
      </header>

      <div className={styles.statusBar}>
        <div>
          <strong>Total Marks: {KEYBOARDING_EXAM_META.rawTotalMarks}</strong>
          <span className={styles.questionMarks}>
            (Typing benchmark is ungraded)
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <span className={styles.saveStatus}>{saveMessage}</span>
          <button type="button" className={styles.secondaryBtn} onClick={handleManualSave}>
            Save Draft
          </button>
        </div>
      </div>

      {/* Part 1: Timed Typing Speed Assessment */}
      <section className={styles.section} aria-labelledby="typing-section-title">
        <div className={styles.sectionHeader}>
          <h2 id="typing-section-title" className={styles.sectionTitle}>
            Typing Speed Assessment (2 Minutes)
          </h2>
          <span className={styles.marksBadge}>Ungraded &bull; Speed Benchmark</span>
        </div>
        <p className={styles.subtitle} style={{ marginBottom: '1.25rem' }}>
          Click the typing box below when you are ready. Your 2-minute timer starts on your first
          keystroke and stops automatically when time is up. Focus on accuracy as well as speed.
        </p>

        {typingResult ? (
          <div className={styles.successBox}>
            Typing speed assessment recorded: <strong>{typingResult.wpm} WPM</strong> &bull;{' '}
            <strong>{typingResult.accuracy}% accuracy</strong> ({typingResult.correctChars} correct
            characters in 2:00).
          </div>
        ) : typingSaving ? (
          <div className={styles.warningBox}>Saving your 2-minute typing benchmark...</div>
        ) : (
          <TypingEngine
            passage={TYPING_SPEED_PASSAGE}
            studentId={initialAttempt.studentId}
            exerciseId="unit-exam-keyboarding-speed"
            skillIds={[]}
            mode="speed"
            durationSeconds={KEYBOARDING_EXAM_META.typingDurationSeconds}
            onComplete={handleTypingComplete}
          />
        )}

        {typingError && (
          <div className={styles.errorBox} style={{ marginTop: '1rem' }}>
            {typingError}
          </div>
        )}
      </section>

      {/* Section A */}
      <section className={styles.section} aria-labelledby="section-a-title">
        <div className={styles.sectionHeader}>
          <h2 id="section-a-title" className={styles.sectionTitle}>
            Section A: Short Answer, Multiple Choice &amp; Matching
          </h2>
          <span className={styles.marksBadge}>18 marks</span>
        </div>

        {SECTION_A_SHORT_ANSWERS.map((q) => (
          <div key={q.id} className={styles.questionBlock}>
            <label htmlFor={`sa-${q.id}`} className={styles.questionPrompt} style={{ display: 'block' }}>
              {q.number}. {q.prompt}
              <span className={styles.questionMarks}>({q.marks} {q.marks === 1 ? 'mark' : 'marks'})</span>
            </label>
            <textarea
              id={`sa-${q.id}`}
              className={styles.textarea}
              value={answers.shortAnswers[q.id]}
              onChange={(e) =>
                updateAnswers((prev) => ({
                  ...prev,
                  shortAnswers: { ...prev.shortAnswers, [q.id]: e.target.value },
                }))
              }
              placeholder="Type your answer here..."
            />
          </div>
        ))}

        <div className={styles.questionBlock}>
          <p className={styles.questionPrompt}>
            Multiple Choice: Select the best answer for each question.
            <span className={styles.questionMarks}>(1 mark each, 6 marks)</span>
          </p>

          {SECTION_A_MULTIPLE_CHOICE.map((q) => {
            const selected = answers.multipleChoice[q.id];
            return (
              <div key={q.id} className={styles.questionBlock}>
                <p className={styles.questionPrompt}>
                  {q.number}. {q.prompt}
                </p>
                <div className={styles.mcOptions} role="radiogroup" aria-label={`Question ${q.number}`}>
                  {q.options.map((opt) => {
                    const isSelected = selected === opt.key;
                    return (
                      <label
                        key={opt.key}
                        className={`${styles.mcOption} ${isSelected ? styles.mcOptionSelected : ''}`}
                      >
                        <input
                          type="radio"
                          name={`mc-${q.id}`}
                          value={opt.key}
                          checked={isSelected}
                          onChange={() =>
                            updateAnswers((prev) => ({
                              ...prev,
                              multipleChoice: { ...prev.multipleChoice, [q.id]: opt.key },
                            }))
                          }
                        />
                        <span>
                          <strong>{opt.key}.</strong> {opt.label}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div className={styles.questionBlock}>
          <p className={styles.questionPrompt}>
            11. Fill in the blank: Write the meaning of each proofreader&apos;s mark.
            <span className={styles.questionMarks}>(1 mark each, 4 marks)</span>
          </p>
          <table className={styles.matchingTable}>
            <thead>
              <tr>
                <th>Mark / Description</th>
                <th>Meaning</th>
              </tr>
            </thead>
            <tbody>
              {SECTION_A_MATCHING.map((item) => (
                <tr key={item.id}>
                  <td>{item.markLabel}</td>
                  <td>
                    <input
                      type="text"
                      className={styles.input}
                      aria-label={`Meaning for ${item.markLabel}`}
                      value={answers.matching[item.id]}
                      onChange={(e) =>
                        updateAnswers((prev) => ({
                          ...prev,
                          matching: { ...prev.matching, [item.id]: e.target.value },
                        }))
                      }
                      placeholder="Write meaning..."
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section B */}
      <section className={styles.section} aria-labelledby="section-b-title">
        <div className={styles.sectionHeader}>
          <h2 id="section-b-title" className={styles.sectionTitle}>
            Section B: Apply Proofreader&apos;s Marks
          </h2>
          <span className={styles.marksBadge}>15 marks</span>
        </div>
        <p className={styles.subtitle} style={{ marginBottom: '1rem' }}>
          The passage below is marked up with proofreader&apos;s marks. Identify each mark yourself
          and type the fully corrected passage underneath.
        </p>

        <div className={styles.proofPassageBox} aria-label="Marked-up passage">
          {SECTION_B_LINES.map((segments, lineIdx) => (
            <p key={lineIdx} className={styles.proofLine}>
              {segments.map((seg, segIdx) => renderProofSegment(seg, segIdx))}
            </p>
          ))}
        </div>

        <label htmlFor="section-b-answer" className={styles.label}>
          Corrected Version
        </label>
        <textarea
          id="section-b-answer"
          className={styles.textarea}
          spellCheck={false}
          autoCorrect="off"
          autoCapitalize="off"
          autoComplete="off"
          value={answers.proofreadingPassage}
          onChange={(e) =>
            updateAnswers((prev) => ({ ...prev, proofreadingPassage: e.target.value }))
          }
          placeholder="Type the complete corrected passage here..."
        />
      </section>

      {/* Section C */}
      <section className={styles.section} aria-labelledby="section-c-title">
        <div className={styles.sectionHeader}>
          <h2 id="section-c-title" className={styles.sectionTitle}>
            Section C: Format a Business Letter
          </h2>
          <span className={styles.marksBadge}>30 marks</span>
        </div>
        <p className={styles.subtitle} style={{ marginBottom: '1rem' }}>
          {SECTION_C_PROMPT.instructions}
        </p>

        <div className={styles.rawLetterCard}>
          {SECTION_C_PROMPT.fields.map((field) => (
            <div key={field.label} className={styles.rawRow}>
              <div className={styles.rawLabel}>{field.label}</div>
              <div className={styles.rawValue}>{field.value}</div>
            </div>
          ))}
          <div className={styles.rawRow}>
            <div className={styles.rawLabel}>MARKING FOCUS</div>
            <div className={styles.rawValue}>{SECTION_C_PROMPT.markingFocus}</div>
          </div>
        </div>

        <div className={styles.uploadBox}>
          <div className={styles.uploadRow}>
            <div>
              <strong>Upload Business Letter (.docx or .pdf)</strong>
              <p className={styles.saveStatus}>Maximum file size: 20 MB</p>
            </div>
            <label className={styles.secondaryBtn} style={{ cursor: 'pointer' }}>
              {uploads.sectionC ? 'Replace Letter File' : 'Choose Letter File'}
              <input
                type="file"
                accept=".docx,.doc,.pdf"
                hidden
                disabled={uploadingSection !== null}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  void handleFileSelect('sectionC', f);
                }}
              />
            </label>
          </div>

          {uploadStatus.sectionC && (
            <div className={styles.warningBox}>{uploadStatus.sectionC}</div>
          )}
          {uploadError.sectionC && <div className={styles.errorBox}>{uploadError.sectionC}</div>}
          {uploads.sectionC && (
            <div className={styles.fileMeta}>
              Uploaded: {uploads.sectionC.filename} ({formatBytes(uploads.sectionC.size)})
            </div>
          )}
        </div>
      </section>

      {/* Section D */}
      <section className={styles.section} aria-labelledby="section-d-title">
        <div className={styles.sectionHeader}>
          <h2 id="section-d-title" className={styles.sectionTitle}>
            Section D: Envelope Formatting
          </h2>
          <span className={styles.marksBadge}>15 marks</span>
        </div>
        <p className={styles.subtitle} style={{ marginBottom: '1rem' }}>
          {SECTION_D_PROMPT.instructions}
        </p>
        <ol style={{ paddingLeft: '1.25rem', marginBottom: '1.25rem', lineHeight: 1.7 }}>
          {SECTION_D_PROMPT.items.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ol>

        <div className={styles.uploadBox}>
          <div className={styles.uploadRow}>
            <div>
              <strong>Upload Formatted Envelope (.docx, .pdf, or image)</strong>
              <p className={styles.saveStatus}>Maximum file size: 20 MB</p>
            </div>
            <label className={styles.secondaryBtn} style={{ cursor: 'pointer' }}>
              {uploads.sectionD ? 'Replace Envelope File' : 'Choose Envelope File'}
              <input
                type="file"
                accept=".docx,.doc,.pdf,.png,.jpg,.jpeg,.webp"
                hidden
                disabled={uploadingSection !== null}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  void handleFileSelect('sectionD', f);
                }}
              />
            </label>
          </div>

          {uploadStatus.sectionD && (
            <div className={styles.warningBox}>{uploadStatus.sectionD}</div>
          )}
          {uploadError.sectionD && <div className={styles.errorBox}>{uploadError.sectionD}</div>}
          {uploads.sectionD && (
            <div className={styles.fileMeta}>
              Uploaded: {uploads.sectionD.filename} ({formatBytes(uploads.sectionD.size)})
            </div>
          )}
        </div>
      </section>

      {/* Submit Panel */}
      <section className={styles.submitFooter} aria-label="Submit exam">
        <h2 className={styles.sectionTitle}>Ready to Submit?</h2>
        <ul className={styles.checklist}>
          <li className={typingDone ? styles.checkDone : styles.checkPending}>
            {typingDone ? '✓' : '○'} 2-minute typing benchmark
          </li>
          <li className={sectionADone ? styles.checkDone : styles.checkPending}>
            {sectionADone ? '✓' : '○'} Section A questions
          </li>
          <li className={sectionBDone ? styles.checkDone : styles.checkPending}>
            {sectionBDone ? '✓' : '○'} Section B corrected passage
          </li>
          <li className={sectionCDone ? styles.checkDone : styles.checkPending}>
            {sectionCDone ? '✓' : '○'} Section C letter upload
          </li>
          <li className={sectionDDone ? styles.checkDone : styles.checkPending}>
            {sectionDDone ? '✓' : '○'} Section D envelope upload
          </li>
        </ul>

        {submitError && <div className={styles.errorBox}>{submitError}</div>}

        {confirmIncomplete && hasMissing ? (
          <div className={styles.warningBox}>
            <p style={{ marginBottom: '0.75rem' }}>
              One or more sections or uploads appear incomplete. Once you submit, your exam is
              locked. Are you sure you want to submit now?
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
              disabled={submitting || uploadingSection !== null}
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
