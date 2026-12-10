'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  PART_B_TASKS,
  PART_C_REQUIREMENTS,
  SMART_HOME_EVIDENCE,
  SMART_HOME_EXAM_ID,
  SMART_HOME_EXAM_META,
  SMART_HOME_PART_MAX,
  normalizeSmartHomeAnswers,
  type SmartHomeAttempt,
  type SmartHomeEvidenceSection,
} from '@/domains/unit-exams/smart-home-exam';
import {
  SMART_HOME_CRITERIA,
  computeSmartHomeGrade,
  type SmartHomeCriterionId,
} from '@/domains/unit-exams/smart-home-grading';
import { reopenStudentExam, saveSmartHomeTeacherGrades } from '../actions';
import styles from '../teacher-exams.module.css';

export type TeacherEvidenceLinks = Partial<
  Record<SmartHomeEvidenceSection, { viewUrl?: string; downloadUrl?: string }>
>;

type MarkField = SmartHomeCriterionId | 'bonus';

const RUBRIC_HINTS: Record<SmartHomeCriterionId, string> = {
  a1: 'Look for a door, room labels, and items in the floor plan or room screenshot.',
  a2: 'One sentence that names the feature and where it goes in the plan.',
  b1: 'A screenshot cannot prove the LED blinks. Use the screenshot, the pasted code, and what you saw in class. Paste the code into Wokwi if unsure.',
  b2: 'delay() values changed from the starter code and a reason given in the sentence.',
  b3: 'A clear on/off sequence on the first LED (for example: on, off, on, on, off).',
  b4: 'LED2 named, set as OUTPUT, and on while LED is off. Accept any working version; the pattern and take-turns marks can be earned in the same program if the pattern is clear.',
  c1: 'The page has a clear title and a short introduction.',
  c2: 'The floor plan screenshot and the Wokwi screenshot both appear on the page.',
  c3: 'Two sentences: what the feature does and who it helps.',
  c4: 'Link text says where it leads (not "click here").',
  c5: 'Text is easy to read with strong contrast against the background.',
};

function Evidence({
  section,
  attempt,
  links,
}: {
  section: SmartHomeEvidenceSection;
  attempt: SmartHomeAttempt;
  links: TeacherEvidenceLinks;
}) {
  const file = attempt.uploads[section];
  const link = links[section];
  const label = SMART_HOME_EVIDENCE[section].label;
  if (!file) {
    return (
      <div className={styles.answerBox}>
        <strong>{label}:</strong> <em>Not uploaded</em>
      </div>
    );
  }
  const isImage = file.contentType.startsWith('image/');
  return (
    <figure className={styles.evidenceFigure}>
      <figcaption>
        <strong>{label}</strong> &bull; {file.filename} &bull;{' '}
        {new Date(file.uploadedAt).toLocaleString()}
      </figcaption>
      {isImage && link?.viewUrl ? (
        <a href={link.viewUrl} target="_blank" rel="noopener noreferrer">
          {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed S3 URL */}
          <img
            src={link.viewUrl}
            alt={`${attempt.studentName}: ${label}`}
            className={styles.evidenceImage}
          />
        </a>
      ) : (
        <div className={styles.answerBox}>Preview not available for this file type.</div>
      )}
      <div className={styles.evidenceLinks}>
        {link?.viewUrl && (
          <a href={link.viewUrl} target="_blank" rel="noopener noreferrer">
            Open full size
          </a>
        )}
        {link?.downloadUrl && <a href={link.downloadUrl}>Download</a>}
      </div>
    </figure>
  );
}

export default function SmartHomeGradingFormClient({
  attempt,
  links,
  sampleSolution,
}: {
  attempt: SmartHomeAttempt;
  links: TeacherEvidenceLinks;
  sampleSolution: string;
}) {
  const router = useRouter();
  const answers = normalizeSmartHomeAnswers(attempt.answers);
  const existing = attempt.teacherGrades;

  const [marks, setMarks] = useState<Record<MarkField, string>>(() => {
    const initial = {} as Record<MarkField, string>;
    for (const c of SMART_HOME_CRITERIA) initial[c.id] = existing?.[c.id]?.toString() ?? '';
    initial.bonus = existing?.bonus?.toString() ?? '';
    return initial;
  });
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

  function parsedGrades() {
    const grades: Partial<Record<MarkField, number>> = {};
    for (const c of SMART_HOME_CRITERIA) {
      const n = parseNum(marks[c.id]);
      if (n !== undefined) grades[c.id] = Math.max(0, Math.min(c.max, n));
    }
    const bonus = parseNum(marks.bonus);
    if (bonus !== undefined)
      grades.bonus = Math.max(0, Math.min(SMART_HOME_EXAM_META.maxBonus, bonus));
    return grades;
  }

  const live = computeSmartHomeGrade(parsedGrades());

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    const res = await saveSmartHomeTeacherGrades(attempt.studentId, {
      ...parsedGrades(),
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
    const res = await reopenStudentExam(attempt.studentId, SMART_HOME_EXAM_ID);
    setReopening(false);
    if (res.ok) {
      setNotice({ type: 'ok', text: 'Exam reopened for this student.' });
      router.refresh();
    } else {
      setNotice({ type: 'err', text: res.error });
    }
  }

  function markInput(id: MarkField, max: number, label: string) {
    return (
      <div>
        <label className={styles.summaryLabel} htmlFor={`grade-${id}`}>
          {label} (0-{max})
        </label>
        <input
          id={`grade-${id}`}
          type="number"
          min={0}
          max={max}
          step="0.5"
          className={styles.scoreInput}
          value={marks[id]}
          onChange={(e) => setMarks((prev) => ({ ...prev, [id]: e.target.value }))}
        />
      </div>
    );
  }

  function criteriaRows(part: 'A' | 'B' | 'C') {
    return SMART_HOME_CRITERIA.filter((c) => c.part === part).map((c) => (
      <div key={c.id} className={styles.itemRow}>
        <div>
          <strong>{c.label}</strong>
          <p className={styles.rubricHint}>{RUBRIC_HINTS[c.id]}</p>
        </div>
        {markInput(c.id, c.max, 'Score')}
      </div>
    ));
  }

  return (
    <form onSubmit={handleSave}>
      <section className={styles.panel}>
        <h2 className={styles.panelTitle}>
          Part A: The Home ({live.parts.A} / {SMART_HOME_PART_MAX.A})
        </h2>
        <Evidence section="smartFloorPlan" attempt={attempt} links={links} />
        <div className={styles.answerBox}>
          <strong>Feature and location sentence:</strong>{' '}
          {answers.featureSentence.trim() || <em>No response</em>}
        </div>
        {criteriaRows('A')}
      </section>

      <section className={styles.panel}>
        <h2 className={styles.panelTitle}>
          Part B: The ESP32 Feature ({live.parts.B} / {SMART_HOME_PART_MAX.B})
        </h2>
        <Evidence section="smartWokwi" attempt={attempt} links={links} />
        {attempt.uploads.smartWokwiExtra && (
          <Evidence section="smartWokwiExtra" attempt={attempt} links={links} />
        )}
        <div className={styles.answerBox}>
          <strong>Delay choice sentence:</strong>{' '}
          {answers.delayReason.trim() || <em>No response</em>}
        </div>
        <div className={styles.answerBox}>
          <strong>Student self-check (not evidence):</strong>
          <ul style={{ margin: '0.25rem 0 0 1.2rem' }}>
            {PART_B_TASKS.map((t) => (
              <li key={t.id}>
                {answers.partBDone[t.id] ? '✓' : '○'} {t.label}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <strong>Pasted code (optional for students)</strong>
          <pre className={`${styles.answerBox} ${styles.codeBlock}`}>
            {answers.wokwiCode.trim() || 'No code pasted'}
          </pre>
        </div>
        <details className={styles.answerBox}>
          <summary>Sample Part B solution (teacher only)</summary>
          <pre className={styles.codeBlock}>{sampleSolution}</pre>
        </details>
        {criteriaRows('B')}

        <div className={styles.itemRow}>
          <div>
            <strong>Bonus: servo angle or speed changed</strong>
            <p className={styles.rubricHint}>
              Optional, up to {SMART_HOME_EXAM_META.maxBonus} marks on top of the 30.
            </p>
            {attempt.uploads.smartServo ? (
              <Evidence section="smartServo" attempt={attempt} links={links} />
            ) : (
              <div className={styles.answerBox}>
                <em>No servo screenshot</em>
              </div>
            )}
            <div className={styles.answerBox}>
              <strong>Student note:</strong> {answers.bonusNote.trim() || <em>No response</em>}
            </div>
          </div>
          {markInput('bonus', SMART_HOME_EXAM_META.maxBonus, 'Bonus')}
        </div>
      </section>

      <section className={styles.panel}>
        <h2 className={styles.panelTitle}>
          Part C: The Showcase Page ({live.parts.C} / {SMART_HOME_PART_MAX.C})
        </h2>
        <Evidence section="smartWebsite" attempt={attempt} links={links} />
        <div className={styles.answerBox}>
          <strong>Published link:</strong>{' '}
          {/^https?:\/\//i.test(answers.publishedLink) ? (
            <a href={answers.publishedLink} target="_blank" rel="noopener noreferrer nofollow">
              {answers.publishedLink}
            </a>
          ) : (
            answers.publishedLink || <em>None given (screenshots are the main evidence)</em>
          )}
        </div>
        <div className={styles.answerBox}>
          <strong>Student self-check (not evidence):</strong>
          <ul style={{ margin: '0.25rem 0 0 1.2rem' }}>
            {PART_C_REQUIREMENTS.map((r) => (
              <li key={r.id}>
                {answers.partCDone[r.id] ? '✓' : '○'} {r.label}
              </li>
            ))}
          </ul>
        </div>
        {criteriaRows('C')}
      </section>

      <section className={styles.panel}>
        <h2 className={styles.panelTitle}>
          Total: {live.core} / {live.coreMax}
          {live.bonus > 0 ? ` + ${live.bonus} bonus = ${live.total} / ${live.maxTotal}` : ''}
        </h2>
        {!live.manualComplete && (
          <p className={styles.rubricHint} style={{ marginBottom: '0.75rem' }}>
            Enter a score for every criterion to mark this exam as fully graded. Bonus is optional.
          </p>
        )}

        <label className={styles.summaryLabel} htmlFor="smart-home-feedback">
          Teacher Feedback (optional, shown to the student on the receipt once graded)
        </label>
        <textarea
          id="smart-home-feedback"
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
