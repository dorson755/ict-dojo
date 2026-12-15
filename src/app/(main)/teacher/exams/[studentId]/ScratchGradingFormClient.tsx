'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  PART_A1_QUESTIONS,
  PART_A2_CATEGORIES,
  PART_B1_STEPS,
  PART_B3_QUESTIONS,
  SCRATCH_AUTO_SECTION_MAXES,
  SCRATCH_EXAM_ID,
  SCRATCH_TOTAL_MAX,
  computeScratchTotalGrade,
  scoreScratchExam,
} from '@/domains/unit-exams/scratch-exam';
import type { ScratchAttempt } from '@/app/(main)/exams/actions';
import { reopenStudentExam, saveScratchTeacherGrades } from '../actions';
import ScoreOverridesPanel, {
  parseOverrideInputs,
  useOverrideInputs,
  type OverrideRow,
} from './ScoreOverridesPanel';
import styles from '../teacher-exams.module.css';

export default function ScratchGradingFormClient({ attempt }: { attempt: ScratchAttempt }) {
  const router = useRouter();
  const auto = attempt.autoScore ?? scoreScratchExam(attempt.answers);
  const existing = attempt.teacherGrades;

  const [b2, setB2] = useState(existing?.b2?.toString() ?? '');
  const [c1, setC1] = useState(existing?.c1?.toString() ?? '');
  const [c2, setC2] = useState(existing?.c2?.toString() ?? '');
  const [c3, setC3] = useState(existing?.c3?.toString() ?? '');
  const [d1, setD1] = useState(existing?.d1?.toString() ?? '');
  const [d2, setD2] = useState(existing?.d2?.toString() ?? '');
  const [d4, setD4] = useState(existing?.d4?.toString() ?? '');
  const [feedback, setFeedback] = useState(existing?.feedback ?? '');
  const overrideInputs = useOverrideInputs(existing?.overrides);
  const parsedOverrides = () =>
    parseOverrideInputs(overrideInputs, SCRATCH_AUTO_SECTION_MAXES, SCRATCH_TOTAL_MAX);

  const [saving, setSaving] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const parseNum = (v: string) => {
    const trimmed = v.trim();
    if (!trimmed) return undefined;
    const n = Number(trimmed);
    return Number.isFinite(n) ? n : undefined;
  };

  const liveTotal = computeScratchTotalGrade(auto, {
    b2: parseNum(b2),
    c1: parseNum(c1),
    c2: parseNum(c2),
    c3: parseNum(c3),
    d1: parseNum(d1),
    d2: parseNum(d2),
    d4: parseNum(d4),
    overrides: parsedOverrides(),
  });

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    const res = await saveScratchTeacherGrades(attempt.studentId, {
      b2: parseNum(b2),
      c1: parseNum(c1),
      c2: parseNum(c2),
      c3: parseNum(c3),
      d1: parseNum(d1),
      d2: parseNum(d2),
      d4: parseNum(d4),
      overrides: parsedOverrides(),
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
    const res = await reopenStudentExam(attempt.studentId, SCRATCH_EXAM_ID);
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
      {/* Auto-graded summary (A1, A2, B1, B3, D3 = 18 marks) */}
      <section className={styles.panel}>
        <h2 className={styles.panelTitle}>Auto-Graded Sections ({auto.autoSubtotal} / 18)</h2>

        <div className={styles.itemRow}>
          <div>
            <strong>Part A1: Scratch Window Labels ({auto.a1Score} / 5)</strong>
            <div className={styles.answerBox}>
              {PART_A1_QUESTIONS.map((q) => (
                <div key={q.id}>
                  {q.number}. {attempt.answers.a1?.[q.id] || '—'} (Key: {q.answer}){' '}
                  {auto.a1Details[q.id] ? '✓' : '✗'}
                </div>
              ))}
            </div>
          </div>
          <div>
            <div className={styles.summaryLabel}>Auto Score</div>
            <div className={styles.summaryValue}>{auto.a1Score} / 5</div>
          </div>
        </div>

        <div className={styles.itemRow}>
          <div>
            <strong>Part A2: Block Categories ({auto.a2Score} / 5)</strong>
            <div className={styles.answerBox}>
              {PART_A2_CATEGORIES.map((cat) => (
                <div key={cat.id}>
                  {cat.label}: {attempt.answers.a2?.[cat.id] || '—'} (Key: {cat.answer}){' '}
                  {auto.a2Details[cat.id] ? '✓' : '✗'}
                </div>
              ))}
            </div>
          </div>
          <div>
            <div className={styles.summaryLabel}>Auto Score</div>
            <div className={styles.summaryValue}>{auto.a2Score} / 5</div>
          </div>
        </div>

        <div className={styles.itemRow}>
          <div>
            <strong>Part B1: Brushing Teeth Order ({auto.b1Score} / 3)</strong>
            <div className={styles.answerBox}>
              {PART_B1_STEPS.map((s) => (
                <div key={s.id}>
                  {s.label}: {attempt.answers.b1?.[s.id] || '—'} (Key: {s.answer}){' '}
                  {auto.b1Details[s.id] ? '✓' : '✗'}
                </div>
              ))}
            </div>
          </div>
          <div>
            <div className={styles.summaryLabel}>Auto Score</div>
            <div className={styles.summaryValue}>{auto.b1Score} / 3</div>
          </div>
        </div>

        <div className={styles.itemRow}>
          <div>
            <strong>Part B3: Coordinates ({auto.b3Score} / 3)</strong>
            <div className={styles.answerBox}>
              {PART_B3_QUESTIONS.map((q) => (
                <div key={q.id}>
                  {q.roman}. {attempt.answers.b3?.[q.id] || '—'} (Key: {q.answer}){' '}
                  {auto.b3Details[q.id] ? '✓' : '✗'}
                </div>
              ))}
            </div>
          </div>
          <div>
            <div className={styles.summaryLabel}>Auto Score</div>
            <div className={styles.summaryValue}>{auto.b3Score} / 3</div>
          </div>
        </div>

        <div className={styles.itemRow}>
          <div>
            <strong>Part D3: Delay Prediction ({auto.d3Score} / 2)</strong>
            <div className={styles.answerBox}>
              Chosen: <strong>{attempt.answers.d3 || '—'}</strong> (Key: Faster){' '}
              {auto.d3Correct ? '✓' : '✗'}
            </div>
          </div>
          <div>
            <div className={styles.summaryLabel}>Auto Score</div>
            <div className={styles.summaryValue}>{auto.d3Score} / 2</div>
          </div>
        </div>
      </section>

      {/* Part B2 */}
      <section className={styles.panel}>
        <h2 className={styles.panelTitle}>Part B2: Real-Life Sequence (4 marks)</h2>
        <div className={styles.itemRow}>
          <div>
            <div className={styles.answerBox}>
              <div>1. {attempt.answers.b2?.step1 || '—'}</div>
              <div>2. {attempt.answers.b2?.step2 || '—'}</div>
              <div>3. {attempt.answers.b2?.step3 || '—'}</div>
              <div>4. {attempt.answers.b2?.step4 || '—'}</div>
            </div>
            <p className={styles.rubricHint}>Key: 4 logical, correctly ordered steps (1 each).</p>
          </div>
          <div>
            <label className={styles.summaryLabel} htmlFor="grade-b2">
              Score (0-4)
            </label>
            <input
              id="grade-b2"
              type="number"
              min={0}
              max={4}
              step="0.5"
              className={styles.scoreInput}
              value={b2}
              onChange={(e) => setB2(e.target.value)}
            />
          </div>
        </div>
      </section>

      {/* Part C */}
      <section className={styles.panel}>
        <h2 className={styles.panelTitle}>Part C: Pong Project — Explore and Modify (20 marks)</h2>

        <div className={styles.itemRow}>
          <div>
            <strong>C1. Explore (6 marks)</strong>
            <div className={styles.answerBox}>
              <div>
                <strong>1. Goal:</strong> {attempt.answers.c1?.q1 || '—'}
              </div>
              <div>
                <strong>2. Sprites:</strong> {attempt.answers.c1?.q2 || '—'}
              </div>
              <div>
                <strong>3. Variable:</strong> {attempt.answers.c1?.q3 || '—'}
              </div>
            </div>
            <p className={styles.rubricHint}>
              Key: one-sentence goal (2), correct sprite names listed (2), variable named with
              sensible explanation (2).
            </p>
          </div>
          <div>
            <label className={styles.summaryLabel} htmlFor="grade-c1">
              Score (0-6)
            </label>
            <input
              id="grade-c1"
              type="number"
              min={0}
              max={6}
              step="0.5"
              className={styles.scoreInput}
              value={c1}
              onChange={(e) => setC1(e.target.value)}
            />
          </div>
        </div>

        <div className={styles.itemRow}>
          <div>
            <strong>C2. Explain the code (8 marks)</strong>
            <div className={styles.answerBox}>
              <div>
                <strong>4. Keeps moving:</strong> {attempt.answers.c2?.q4 || '—'}
              </div>
              <div>
                <strong>5. Bounce block:</strong> {attempt.answers.c2?.q5 || '—'}
              </div>
              <div>
                <strong>6. Paddle mouse value:</strong> {attempt.answers.c2?.q6 || '—'}
              </div>
            </div>
            <p className={styles.rubricHint}>
              Key: loop (forever/repeat) with explanation (3); bounce edge/paddle/both matched to
              code (3); mouse X because paddle moves left/right (2).
            </p>
          </div>
          <div>
            <label className={styles.summaryLabel} htmlFor="grade-c2">
              Score (0-8)
            </label>
            <input
              id="grade-c2"
              type="number"
              min={0}
              max={8}
              step="0.5"
              className={styles.scoreInput}
              value={c2}
              onChange={(e) => setC2(e.target.value)}
            />
          </div>
        </div>

        <div className={styles.itemRow}>
          <div>
            <strong>C3. Modify the game (6 marks)</strong>
            <div className={styles.answerBox}>
              <div>
                <strong>7. Ball faster change:</strong> {attempt.answers.c3?.q7 || '—'}
              </div>
              <div>
                <strong>8. Second change:</strong> {attempt.answers.c3?.q8 || '—'}
              </div>
            </div>
            <p className={styles.rubricHint}>
              Key: speed number changed and explained (3), second change described and tested (3).
            </p>
          </div>
          <div>
            <label className={styles.summaryLabel} htmlFor="grade-c3">
              Score (0-6)
            </label>
            <input
              id="grade-c3"
              type="number"
              min={0}
              max={6}
              step="0.5"
              className={styles.scoreInput}
              value={c3}
              onChange={(e) => setC3(e.target.value)}
            />
          </div>
        </div>
      </section>

      {/* Part D */}
      <section className={styles.panel}>
        <h2 className={styles.panelTitle}>Part D: Wokwi ESP32 (8 manual + 2 auto = 10 marks)</h2>

        <div className={styles.itemRow}>
          <div>
            <strong>D1. Run project &amp; observe LED (2 marks)</strong>
            <div className={styles.answerBox}>{attempt.answers.d1 || <em>No response</em>}</div>
            <p className={styles.rubricHint}>Key: project runs and LED blinks (2).</p>
          </div>
          <div>
            <label className={styles.summaryLabel} htmlFor="grade-d1">
              Score (0-2)
            </label>
            <input
              id="grade-d1"
              type="number"
              min={0}
              max={2}
              step="0.5"
              className={styles.scoreInput}
              value={d1}
              onChange={(e) => setD1(e.target.value)}
            />
          </div>
        </div>

        <div className={styles.itemRow}>
          <div>
            <strong>D2. Twice as fast delay() values (3 marks)</strong>
            <div className={styles.answerBox}>{attempt.answers.d2 || <em>No response</em>}</div>
            <p className={styles.rubricHint}>
              Key: both delay values lowered equally; LED visibly blinks faster (3).
            </p>
          </div>
          <div>
            <label className={styles.summaryLabel} htmlFor="grade-d2">
              Score (0-3)
            </label>
            <input
              id="grade-d2"
              type="number"
              min={0}
              max={3}
              step="0.5"
              className={styles.scoreInput}
              value={d2}
              onChange={(e) => setD2(e.target.value)}
            />
          </div>
        </div>

        <div className={styles.itemRow}>
          <div>
            <strong>D4. Forever block vs loop() &amp; Pasted Wokwi Code (3 marks)</strong>
            <div className={styles.answerBox}>{attempt.answers.d4 || <em>No response</em>}</div>
            <div style={{ marginTop: '0.75rem' }}>
              <strong>D5. Pasted Wokwi ESP32 Code:</strong>
              <pre
                className={styles.answerBox}
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.82rem',
                  overflowX: 'auto',
                }}
              >
                {attempt.answers.wokwiCode?.trim() || 'No code pasted'}
              </pre>
            </div>
            <p className={styles.rubricHint}>
              Key: forever loop — Pong uses a forever block and ESP32 uses loop(); both repeat
              instructions nonstop (3).
            </p>
          </div>
          <div>
            <label className={styles.summaryLabel} htmlFor="grade-d4">
              Score (0-3)
            </label>
            <input
              id="grade-d4"
              type="number"
              min={0}
              max={3}
              step="0.5"
              className={styles.scoreInput}
              value={d4}
              onChange={(e) => setD4(e.target.value)}
            />
          </div>
        </div>
      </section>

      {/* Score Overrides */}
      <ScoreOverridesPanel
        rows={
          [
            { id: 'a1', label: 'A1 Scratch window labels', max: 5, autoMark: auto.a1Score },
            { id: 'a2', label: 'A2 Block categories', max: 5, autoMark: auto.a2Score },
            { id: 'b1', label: 'B1 Brushing teeth order', max: 3, autoMark: auto.b1Score },
            { id: 'b3', label: 'B3 Coordinates', max: 3, autoMark: auto.b3Score },
            { id: 'd3', label: 'D3 Delay prediction', max: 2, autoMark: auto.d3Score },
          ] as OverrideRow[]
        }
        finalMax={SCRATCH_TOTAL_MAX}
        inputs={overrideInputs}
      />

      {/* Total & Actions */}
      <section className={styles.panel}>
        <h2 className={styles.panelTitle}>
          Total Score: {liveTotal.total} / {liveTotal.maxTotal}
          {liveTotal.finalOverridden && <span className={styles.overrideBadge}>override</span>}
        </h2>
        <p className={styles.rubricHint} style={{ marginBottom: '0.75rem' }}>
          Suggested grade bands: 45-50 Outstanding · 38-44 Proficient · 30-37 Developing · below 30
          Needs support.
        </p>

        <label className={styles.summaryLabel} htmlFor="scratch-feedback">
          Teacher Feedback (optional — shown to student on receipt once graded)
        </label>
        <textarea
          id="scratch-feedback"
          className={styles.textarea}
          style={{ marginTop: '0.5rem' }}
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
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
