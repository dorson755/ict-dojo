'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  SECTION_A_MATCHING,
  SECTION_A_MULTIPLE_CHOICE,
  SECTION_A_SHORT_ANSWERS,
  SECTION_B_EXPECTED,
  SECTION_C_PROMPT,
  SECTION_D_PROMPT,
} from '@/domains/unit-exams/keyboarding-exam';
import { computeTotalGrade, scoreKeyboardingExam } from '@/domains/unit-exams/grading';
import type { UnitExamAttempt } from '@/domains/unit-exams/types';
import { reopenStudentExam, saveTeacherGrades } from '../actions';
import styles from '../teacher-exams.module.css';

export default function GradingFormClient({
  attempt,
  sectionCDownloadUrl,
  sectionDDownloadUrl,
}: {
  attempt: UnitExamAttempt;
  sectionCDownloadUrl?: string;
  sectionDDownloadUrl?: string;
}) {
  const router = useRouter();
  const auto = attempt.autoScore ?? scoreKeyboardingExam(attempt.answers);
  const existing = attempt.teacherGrades;

  const [q1, setQ1] = useState(existing?.q1?.toString() ?? '');
  const [q2, setQ2] = useState(existing?.q2?.toString() ?? '');
  const [q3, setQ3] = useState(existing?.q3?.toString() ?? '');
  const [q4, setQ4] = useState(existing?.q4?.toString() ?? '');
  const [sectionBOverride, setSectionBOverride] = useState(
    (existing?.sectionBOverride ?? auto.sectionBScore).toString(),
  );
  const [sectionC, setSectionC] = useState(existing?.sectionC?.toString() ?? '');
  const [sectionD, setSectionD] = useState(existing?.sectionD?.toString() ?? '');
  const [feedback, setFeedback] = useState(existing?.feedback ?? '');

  const [saving, setSaving] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const parseNum = (v: string) => {
    const trimmed = v.trim();
    if (!trimmed) return undefined;
    const n = Number(trimmed);
    return Number.isFinite(n) ? n : undefined;
  };

  const liveTotal = computeTotalGrade(auto, {
    q1: parseNum(q1),
    q2: parseNum(q2),
    q3: parseNum(q3),
    q4: parseNum(q4),
    sectionBOverride: parseNum(sectionBOverride),
    sectionC: parseNum(sectionC),
    sectionD: parseNum(sectionD),
  });

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    const res = await saveTeacherGrades(attempt.studentId, {
      q1: parseNum(q1),
      q2: parseNum(q2),
      q3: parseNum(q3),
      q4: parseNum(q4),
      sectionBOverride: parseNum(sectionBOverride),
      sectionC: parseNum(sectionC),
      sectionD: parseNum(sectionD),
      feedback,
    });
    setSaving(false);
    if (res.ok) {
      setNotice({ type: 'ok', text: 'Grades saved.' });
      router.refresh();
    } else {
      setNotice({ type: 'err', text: res.error });
    }
  }

  async function handleReopen() {
    setReopening(true);
    setNotice(null);
    const res = await reopenStudentExam(attempt.studentId);
    setReopening(false);
    if (res.ok) {
      setNotice({ type: 'ok', text: 'Exam reopened for this student.' });
      router.refresh();
    } else {
      setNotice({ type: 'err', text: res.error });
    }
  }

  return (
    <form onSubmit={handleSave}>
      {/* Typing Benchmark */}
      <section className={styles.panel}>
        <h2 className={styles.panelTitle}>2-Minute Typing Benchmark (Ungraded)</h2>
        {attempt.typingResult ? (
          <p>
            <strong>{attempt.typingResult.wpm} WPM</strong> &bull;{' '}
            <strong>{attempt.typingResult.accuracy}% accuracy</strong> &bull;{' '}
            {attempt.typingResult.correctChars} correct chars
          </p>
        ) : (
          <p style={{ color: 'var(--ink-3)' }}>Not completed yet.</p>
        )}
      </section>

      {/* Section A Short Answers */}
      <section className={styles.panel}>
        <h2 className={styles.panelTitle}>Section A: Short Answers (8 marks)</h2>
        {SECTION_A_SHORT_ANSWERS.map((q) => {
          const valMap = { q1, q2, q3, q4 };
          const setMap = { q1: setQ1, q2: setQ2, q3: setQ3, q4: setQ4 };
          return (
            <div key={q.id} className={styles.itemRow}>
              <div>
                <strong>
                  {q.number}. {q.prompt}
                </strong>
                <div className={styles.answerBox}>
                  {attempt.answers.shortAnswers[q.id]?.trim() || <em>No response</em>}
                </div>
                <p className={styles.rubricHint}>Key: {q.rubricHint}</p>
              </div>
              <div>
                <label className={styles.summaryLabel} htmlFor={`grade-${q.id}`}>
                  Score (0-{q.marks})
                </label>
                <input
                  id={`grade-${q.id}`}
                  type="number"
                  min={0}
                  max={q.marks}
                  step="0.5"
                  className={styles.scoreInput}
                  value={valMap[q.id]}
                  onChange={(e) => setMap[q.id](e.target.value)}
                />
              </div>
            </div>
          );
        })}
      </section>

      {/* Section A MC + Matching (Auto-graded) */}
      <section className={styles.panel}>
        <h2 className={styles.panelTitle}>
          Section A: Multiple Choice &amp; Matching (Auto-graded: {auto.multipleChoiceScore + auto.matchingScore} / 10)
        </h2>
        <div className={styles.itemRow}>
          <div>
            <strong>Multiple Choice ({auto.multipleChoiceScore} / 6)</strong>
            <div className={styles.answerBox}>
              {SECTION_A_MULTIPLE_CHOICE.map((q) => {
                const chosen = attempt.answers.multipleChoice[q.id] || '—';
                const ok = auto.multipleChoiceDetails[q.id];
                return (
                  <div key={q.id}>
                    Q{q.number}: Chosen <strong>{chosen}</strong> (Key: {q.correctOption}){' '}
                    {ok ? '✓' : '✗'}
                  </div>
                );
              })}
            </div>
          </div>
          <div>
            <div className={styles.summaryLabel}>Auto Score</div>
            <div className={styles.summaryValue}>{auto.multipleChoiceScore} / 6</div>
          </div>
        </div>

        <div className={styles.itemRow}>
          <div>
            <strong>Matching Table ({auto.matchingScore} / 4)</strong>
            <div className={styles.answerBox}>
              {SECTION_A_MATCHING.map((item) => {
                const text = attempt.answers.matching[item.id] || '—';
                const ok = auto.matchingDetails[item.id];
                return (
                  <div key={item.id}>
                    {item.markLabel}: <strong>{text}</strong> (Key: {item.answerSummary}){' '}
                    {ok ? '✓' : '✗'}
                  </div>
                );
              })}
            </div>
          </div>
          <div>
            <div className={styles.summaryLabel}>Auto Score</div>
            <div className={styles.summaryValue}>{auto.matchingScore} / 4</div>
          </div>
        </div>
      </section>

      {/* Section B */}
      <section className={styles.panel}>
        <h2 className={styles.panelTitle}>Section B: Proofreader&apos;s Marks (15 marks)</h2>
        <div className={styles.itemRow}>
          <div>
            <strong>Student Corrected Passage</strong>
            <div className={styles.answerBox}>
              {attempt.answers.proofreadingPassage?.trim() || <em>No response</em>}
            </div>
            <p className={styles.rubricHint}>Expected: {SECTION_B_EXPECTED}</p>
          </div>
          <div>
            <label className={styles.summaryLabel} htmlFor="grade-sec-b">
              Score (0-15)
            </label>
            <input
              id="grade-sec-b"
              type="number"
              min={0}
              max={15}
              step="0.5"
              className={styles.scoreInput}
              value={sectionBOverride}
              onChange={(e) => setSectionBOverride(e.target.value)}
            />
          </div>
        </div>
      </section>

      {/* Section C */}
      <section className={styles.panel}>
        <h2 className={styles.panelTitle}>Section C: Business Letter Upload (30 marks)</h2>
        <div className={styles.itemRow}>
          <div>
            <div className={styles.uploadRow}>
              <div>
                <strong>
                  {attempt.uploads.sectionC
                    ? attempt.uploads.sectionC.filename
                    : 'No letter file uploaded'}
                </strong>
                <p className={styles.rubricHint}>
                  Marking focus: {SECTION_C_PROMPT.markingFocus}
                </p>
              </div>
              {sectionCDownloadUrl && (
                <a className="btn btn-primary" href={sectionCDownloadUrl}>
                  Download Letter File
                </a>
              )}
            </div>
          </div>
          <div>
            <label className={styles.summaryLabel} htmlFor="grade-sec-c">
              Score (0-30)
            </label>
            <input
              id="grade-sec-c"
              type="number"
              min={0}
              max={30}
              step="0.5"
              className={styles.scoreInput}
              value={sectionC}
              onChange={(e) => setSectionC(e.target.value)}
            />
          </div>
        </div>
      </section>

      {/* Section D */}
      <section className={styles.panel}>
        <h2 className={styles.panelTitle}>Section D: Envelope Upload (15 marks)</h2>
        <div className={styles.itemRow}>
          <div>
            <div className={styles.uploadRow}>
              <div>
                <strong>
                  {attempt.uploads.sectionD
                    ? attempt.uploads.sectionD.filename
                    : 'No envelope file uploaded'}
                </strong>
                <p className={styles.rubricHint}>Key: {SECTION_D_PROMPT.rubricHint}</p>
              </div>
              {sectionDDownloadUrl && (
                <a className="btn btn-primary" href={sectionDDownloadUrl}>
                  Download Envelope File
                </a>
              )}
            </div>
          </div>
          <div>
            <label className={styles.summaryLabel} htmlFor="grade-sec-d">
              Score (0-15)
            </label>
            <input
              id="grade-sec-d"
              type="number"
              min={0}
              max={15}
              step="0.5"
              className={styles.scoreInput}
              value={sectionD}
              onChange={(e) => setSectionD(e.target.value)}
            />
          </div>
        </div>
      </section>

      {/* Feedback & Actions */}
      <section className={styles.panel}>
        <h2 className={styles.panelTitle}>
          Total Score: {liveTotal.total} / {liveTotal.maxTotal}
        </h2>
        <label className={styles.summaryLabel} htmlFor="teacher-feedback">
          Teacher Feedback (optional — shown to student on receipt once graded)
        </label>
        <textarea
          id="teacher-feedback"
          className={styles.textarea}
          style={{ marginTop: '0.5rem' }}
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
          placeholder="Notes on letter alignment, tab stop usage, or envelope layout..."
        />

        {notice && (
          <div
            className={notice.type === 'ok' ? styles.noticeOk : styles.noticeErr}
            style={{ marginTop: '1rem' }}
          >
            {notice.text}
          </div>
        )}

        <div className={styles.actionsBar}>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving Grades...' : 'Save Grades'}
          </button>
          {attempt.status === 'submitted' && (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={reopening}
              onClick={() => void handleReopen()}
            >
              {reopening ? 'Reopening...' : 'Reopen Exam for Student'}
            </button>
          )}
        </div>
      </section>
    </form>
  );
}
