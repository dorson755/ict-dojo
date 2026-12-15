'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  PART_B_TASKS,
  PART_C_REQUIREMENTS,
  SMART_HOME_CHOICE_QUESTIONS,
  SMART_HOME_EVIDENCE,
  SMART_HOME_EXAM_ID,
  SMART_HOME_EXAM_META,
  SMART_HOME_PART_MAX,
  normalizeSmartHomeAnswers,
  questionsForPart,
  type SmartHomeAttempt,
  type SmartHomeEvidenceSection,
  type SmartHomeExamAnswers,
} from '@/domains/unit-exams/smart-home-exam';
import {
  SMART_HOME_CHOICE_KEY,
  SMART_HOME_CHOICE_MAXES,
  SMART_HOME_CRITERIA,
  SMART_HOME_FINAL_MAX,
  SMART_HOME_MODEL_ANSWERS,
  SMART_HOME_TWO_LED_STARTER,
  computeSmartHomeGrade,
  scoreSmartHomeChoices,
  type SmartHomeCriterionId,
} from '@/domains/unit-exams/smart-home-grading';
import { reopenStudentExam, saveSmartHomeTeacherGrades } from '../actions';
import ScoreOverridesPanel, {
  parseOverrideInputs,
  useOverrideInputs,
  type OverrideRow,
} from './ScoreOverridesPanel';
import styles from '../teacher-exams.module.css';

export type TeacherEvidenceLinks = Partial<
  Record<SmartHomeEvidenceSection, { viewUrl?: string; downloadUrl?: string }>
>;

type MarkField = SmartHomeCriterionId | 'bonus';

const RUBRIC_HINTS: Record<SmartHomeCriterionId, string> = {
  a1: 'Look for a door, room labels, and items in the floor plan or room screenshot.',
  a2: 'One sentence that names the light and where it goes in the plan. The light must be something an LED can show, such as a porch light that flashes.',
  b1: 'A screenshot cannot prove the LED blinks. Use the screenshots, the pasted code, and what you saw in class. Paste the code into Wokwi if unsure. The single-LED starter already blinks, so this mark is for a program that still runs after their edits.',
  b2: 'In the speed screenshot, the delay() values differ from the starter 500 ms, and the sentence gives a reason that matches the light.',
  b3: 'In the pattern screenshot, the loop repeats more than one on/off step with at least two different delay values, for example three quick flashes then a longer pause.',
  b4: 'The 2-LED starter already alternates at a flat 500 ms, so look for both changes: the main light on longer than the second light, and a stretch where both are LOW between turns. Unchanged starter code earns 0.',
  c1: 'The page has a clear title and a short introduction.',
  c2: 'The floor plan screenshot and the Wokwi screenshot both appear on the page.',
  c4: 'Link text says where it leads (not "click here").',
  c5: 'Text is easy to read with strong contrast against the background.',
  qa3: SMART_HOME_MODEL_ANSWERS.qa3,
  qb5: SMART_HOME_MODEL_ANSWERS.qb5,
  qb6: SMART_HOME_MODEL_ANSWERS.qb6,
  qc3: SMART_HOME_MODEL_ANSWERS.qc3,
};

const CRITERION_BY_ID = new Map<string, (typeof SMART_HOME_CRITERIA)[number]>(
  SMART_HOME_CRITERIA.map((c) => [c.id, c]),
);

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
  const overrideInputs = useOverrideInputs(existing?.overrides);
  const parsedOverrides = () =>
    parseOverrideInputs(overrideInputs, SMART_HOME_CHOICE_MAXES, SMART_HOME_FINAL_MAX);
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

  const live = computeSmartHomeGrade({ ...parsedGrades(), overrides: parsedOverrides() }, answers);
  const choices = scoreSmartHomeChoices(answers);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    const res = await saveSmartHomeTeacherGrades(attempt.studentId, {
      ...parsedGrades(),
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
    return SMART_HOME_CRITERIA.filter((c) => c.part === part && !('question' in c)).map((c) => (
      <div key={c.id} className={styles.itemRow}>
        <div>
          <strong>{c.label}</strong>
          <p className={styles.rubricHint}>{RUBRIC_HINTS[c.id]}</p>
        </div>
        {markInput(c.id, c.max, 'Score')}
      </div>
    ));
  }

  function questionRows(part: 'A' | 'B' | 'C') {
    return (
      <div className={styles.questionGroup}>
        <h3 className={styles.questionGroupTitle}>Part {part} questions</h3>
        {questionsForPart(part).map((q, index) => {
          if (q.kind === 'choice') {
            const picked = answers.choices[q.id];
            const correct = choices.correct[q.id];
            return (
              <div key={q.id} className={styles.itemRow}>
                <div>
                  <strong>
                    {index + 1}. {q.prompt}
                  </strong>
                  {'code' in q && q.code && <pre className={styles.codeBlock}>{q.code}</pre>}
                  <p className={styles.rubricHint}>
                    Student chose:{' '}
                    {picked === undefined ? <em>No answer</em> : <b>{q.options[picked]}</b>}
                    {' • '}Correct: {q.options[SMART_HOME_CHOICE_KEY[q.id]]}
                  </p>
                </div>
                <div className={correct ? styles.autoMarkOk : styles.autoMarkWrong}>
                  {correct ? '✓' : '✗'} {correct ? q.marks : 0} / {q.marks}
                  <div className={styles.autoMarkNote}>Auto-marked</div>
                </div>
              </div>
            );
          }
          const criterion = CRITERION_BY_ID.get(q.id);
          return (
            <div key={q.id} className={styles.itemRow}>
              <div>
                <strong>
                  {index + 1}. {q.prompt}
                </strong>
                {'code' in q && q.code && <pre className={styles.codeBlock}>{q.code}</pre>}
                <div className={styles.answerBox}>
                  {answers.written[q.id]?.trim() || <em>No response</em>}
                </div>
                <p className={styles.rubricHint}>
                  <b>Model answer:</b> {RUBRIC_HINTS[q.id]}
                </p>
              </div>
              {criterion && markInput(criterion.id, criterion.max, 'Score')}
            </div>
          );
        })}
      </div>
    );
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
        {questionRows('A')}
      </section>

      <section className={styles.panel}>
        <h2 className={styles.panelTitle}>
          Part B: The ESP32 Feature ({live.parts.B} / {SMART_HOME_PART_MAX.B})
        </h2>
        <Evidence section="smartWokwi" attempt={attempt} links={links} />
        <Evidence section="smartWokwiPattern" attempt={attempt} links={links} />
        <Evidence section="smartWokwiTurns" attempt={attempt} links={links} />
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
        <PastedCode
          title="Pasted single-LED code (optional for students)"
          code={answers.wokwiCode}
        />
        <PastedCode
          title="Pasted 2-LED code (optional for students)"
          code={answers.wokwiCodeTurns}
        />
        {sameAsStarter(answers) && (
          <div className={styles.noticeErr}>
            The pasted 2-LED code is the unchanged starter code, so task 4 was not attempted.
          </div>
        )}
        <details className={styles.answerBox}>
          <summary>2-LED starter code (what students start with)</summary>
          <pre className={styles.codeBlock}>{SMART_HOME_TWO_LED_STARTER}</pre>
        </details>
        <details className={styles.answerBox}>
          <summary>Sample task 4 solution (teacher only)</summary>
          <pre className={styles.codeBlock}>{sampleSolution}</pre>
        </details>
        {criteriaRows('B')}

        <div className={styles.itemRow}>
          <div>
            <strong>Bonus: servo angle or speed changed</strong>
            <p className={styles.rubricHint}>
              Optional, up to {SMART_HOME_EXAM_META.maxBonus} marks on top of the{' '}
              {SMART_HOME_EXAM_META.totalMarks}.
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
        {questionRows('B')}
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
        {questionRows('C')}
      </section>

      <ScoreOverridesPanel
        rows={SMART_HOME_CHOICE_QUESTIONS.map<OverrideRow>((q) => ({
          id: q.id,
          label: `${q.id} ${q.prompt.length > 46 ? `${q.prompt.slice(0, 46)}…` : q.prompt}`,
          max: q.marks,
          autoMark: choices.correct[q.id] ? q.marks : 0,
        }))}
        finalMax={SMART_HOME_FINAL_MAX}
        inputs={overrideInputs}
      />

      <section className={styles.panel}>
        <h2 className={styles.panelTitle}>
          Total: {live.core} / {live.coreMax}
          {live.bonus > 0 ? ` + ${live.bonus} bonus = ${live.total} / ${live.maxTotal}` : ''}
          {live.finalOverridden && <span className={styles.overrideBadge}>override</span>}
        </h2>
        <p className={styles.rubricHint} style={{ marginBottom: '0.75rem' }}>
          Practical {live.practical} / {SMART_HOME_EXAM_META.practicalMarks} • Questions{' '}
          {live.questions} / {SMART_HOME_EXAM_META.questionMarks} (multiple choice auto-marked:{' '}
          {choices.score} / {choices.max})
        </p>
        {!live.manualComplete && (
          <p className={styles.rubricHint} style={{ marginBottom: '0.75rem' }}>
            Enter a score for every criterion and written question to mark this exam as fully
            graded. Bonus is optional.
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

function PastedCode({ title, code }: { title: string; code: string }) {
  return (
    <div>
      <strong>{title}</strong>
      <pre className={`${styles.answerBox} ${styles.codeBlock}`}>
        {code.trim() || 'No code pasted'}
      </pre>
    </div>
  );
}

const squash = (code: string) => code.replace(/\s+/g, '');

function sameAsStarter(answers: SmartHomeExamAnswers) {
  const pasted = answers.wokwiCodeTurns.trim();
  return pasted.length > 0 && squash(pasted) === squash(SMART_HOME_TWO_LED_STARTER);
}
