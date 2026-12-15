'use client';

import { useState } from 'react';
import type { ExamScoreOverrides } from '@/domains/unit-exams/types';
import styles from '../teacher-exams.module.css';

export interface OverrideRow {
  id: string;
  label: string;
  max: number;
  autoMark: number;
}

function parseNum(value: string | undefined): number | undefined {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return undefined;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : undefined;
}

export function useOverrideInputs(existing: ExamScoreOverrides | undefined) {
  const [questionValues, setQuestionValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      Object.entries(existing?.questions ?? {}).map(([id, mark]) => [id, mark.toString()]),
    ),
  );
  const [finalValue, setFinalValue] = useState(existing?.finalScore?.toString() ?? '');
  const [note, setNote] = useState(existing?.note ?? '');

  const setQuestion = (id: string, value: string) =>
    setQuestionValues((prev) => ({ ...prev, [id]: value }));

  return { questionValues, setQuestion, finalValue, setFinalValue, note, setNote };
}

/**
 * Turns the panel's raw text inputs into overrides for the save action and
 * the live total. Returns undefined when every box is blank.
 */
export function parseOverrideInputs(
  inputs: ReturnType<typeof useOverrideInputs>,
  questionMaxes: Record<string, number>,
  finalMax: number,
): ExamScoreOverrides | undefined {
  const questions: Record<string, number> = {};
  for (const [id, max] of Object.entries(questionMaxes)) {
    const n = parseNum(inputs.questionValues[id]);
    if (n !== undefined) questions[id] = Math.max(0, Math.min(max, n));
  }
  const finalScore = parseNum(inputs.finalValue);
  const note = inputs.note.trim();
  if (!Object.keys(questions).length && finalScore === undefined && !note) return undefined;

  const overrides: ExamScoreOverrides = {};
  if (Object.keys(questions).length) overrides.questions = questions;
  if (finalScore !== undefined) overrides.finalScore = Math.max(0, Math.min(finalMax, finalScore));
  if (note) overrides.note = note;
  return overrides;
}

export default function ScoreOverridesPanel({
  rows,
  finalMax,
  inputs,
}: {
  rows: OverrideRow[];
  finalMax: number;
  inputs: ReturnType<typeof useOverrideInputs>;
}) {
  return (
    <section className={styles.panel} aria-labelledby="score-overrides-title">
      <h2 id="score-overrides-title" className={styles.panelTitle}>
        Score Overrides (optional)
      </h2>
      <p className={styles.rubricHint}>
        Leave a box blank to keep the automatic mark. Enter a number only where you decide a
        question deserves a different mark. Fill in the final exam score to replace the computed
        total. Overrides apply the moment you save, and the reason is kept on the record.
      </p>

      {rows.length > 0 && (
        <div className={styles.overrideGrid}>
          {rows.map((row) => {
            const raw = inputs.questionValues[row.id];
            const overridden = raw !== undefined && raw.trim() !== '';
            return (
              <div key={row.id}>
                <label className={styles.summaryLabel} htmlFor={`override-${row.id}`}>
                  {row.label}
                  {overridden && <span className={styles.overrideBadge}>overridden</span>}
                </label>
                <input
                  id={`override-${row.id}`}
                  type="number"
                  min={0}
                  max={row.max}
                  step={0.5}
                  className={styles.scoreInput}
                  placeholder={`Auto ${row.autoMark}`}
                  value={raw ?? ''}
                  onChange={(e) => inputs.setQuestion(row.id, e.target.value)}
                />
                <p className={styles.autoMarkNote}>
                  Automatic mark: {row.autoMark} / {row.max}
                </p>
              </div>
            );
          })}
        </div>
      )}

      <div className={styles.itemRow}>
        <div>
          <strong>Final exam score override</strong>
          <p className={styles.rubricHint}>
            Replaces the whole computed total (including any bonus). Leave blank to keep the
            computed total.
          </p>
        </div>
        <div>
          <label className={styles.summaryLabel} htmlFor="override-final">
            Final score (0-{finalMax})
          </label>
          <input
            id="override-final"
            type="number"
            min={0}
            max={finalMax}
            step={0.5}
            className={styles.scoreInput}
            placeholder="Computed total"
            value={inputs.finalValue}
            onChange={(e) => inputs.setFinalValue(e.target.value)}
          />
        </div>
      </div>

      <div className={styles.itemRow}>
        <div>
          <strong>Override note</strong>
          <p className={styles.rubricHint}>
            Why the marks were changed, for example &quot;answer accepted on review after a
            miskey&quot;. Shown in the export, not to the student.
          </p>
        </div>
        <div>
          <label className={styles.summaryLabel} htmlFor="override-note">
            Note
          </label>
          <input
            id="override-note"
            type="text"
            className={styles.scoreInput}
            style={{ width: '100%' }}
            value={inputs.note}
            onChange={(e) => inputs.setNote(e.target.value)}
          />
        </div>
      </div>
    </section>
  );
}
