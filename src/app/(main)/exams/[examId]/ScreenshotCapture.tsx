'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { UnitExamId, UploadSection, UploadedExamFile } from '@/domains/unit-exams/types';
import { SERVER_PROXY_LIMIT_BYTES, uploadExamFile } from './uploadExamFile';
import examStyles from '../exams.module.css';
import styles from './smart-home.module.css';

// Leave headroom under the same-origin proxy limit so screenshots never need the S3 POST path.
const TARGET_BYTES = SERVER_PROXY_LIMIT_BYTES - 300 * 1024;
const MAX_EDGE = 2560;

const noopSubscribe = () => () => {};

function useCanCaptureScreen(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () =>
      typeof navigator !== 'undefined' &&
      typeof navigator.mediaDevices?.getDisplayMedia === 'function',
    () => false,
  );
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
}

async function encodeImage(source: CanvasImageSource, width: number, height: number) {
  let scale = Math.min(1, MAX_EDGE / Math.max(width, height));
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Your browser could not process this picture.');
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);

    const png = await canvasToBlob(canvas, 'image/png');
    if (png && png.size <= TARGET_BYTES) return png;
    const jpeg = await canvasToBlob(canvas, 'image/jpeg', 0.85);
    if (jpeg && jpeg.size <= TARGET_BYTES) return jpeg;
    scale *= 0.7;
  }
  throw new Error('This picture is too large. Try a smaller screenshot.');
}

/** Re-encodes pictures so they are small, upright, and in a format the exam accepts. */
async function preparePicture(input: Blob): Promise<Blob> {
  if (input.type === 'application/pdf') {
    if (input.size > 20 * 1024 * 1024) throw new Error('PDF files must be under 20 MB.');
    return input;
  }
  if (!input.type.startsWith('image/')) {
    throw new Error('Please use a screenshot or picture (PNG or JPG).');
  }
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(input);
  } catch {
    throw new Error(
      'This picture type cannot be read here. Take a normal screenshot (PNG or JPG) and try again.',
    );
  }
  try {
    return await encodeImage(bitmap, bitmap.width, bitmap.height);
  } finally {
    bitmap.close();
  }
}

async function captureScreenFrame(): Promise<Blob> {
  const options = {
    video: true,
    audio: false,
    selfBrowserSurface: 'exclude',
    surfaceSwitching: 'exclude',
  } as DisplayMediaStreamOptions;
  const stream = await navigator.mediaDevices.getDisplayMedia(options);
  try {
    const video = document.createElement('video');
    video.srcObject = stream;
    video.muted = true;
    video.playsInline = true;
    await video.play();
    // Give the browser a moment so the first frame is not blank.
    await new Promise((resolve) => setTimeout(resolve, 500));
    if (!video.videoWidth || !video.videoHeight) {
      throw new Error('The screen picture was empty. Please try again.');
    }
    return await encodeImage(video, video.videoWidth, video.videoHeight);
  } finally {
    stream.getTracks().forEach((track) => track.stop());
  }
}

function extensionFor(type: string): string {
  if (type === 'image/jpeg') return '.jpg';
  if (type === 'image/webp') return '.webp';
  if (type === 'application/pdf') return '.pdf';
  return '.png';
}

function safeNamePart(value: string): string {
  return (
    value
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'Student'
  );
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString();
}

export interface ScreenshotCaptureProps {
  examId: UnitExamId;
  section?: UploadSection;
  label: string;
  hint: string;
  fileStem: string;
  studentName: string;
  required?: boolean;
  existingFile?: UploadedExamFile;
  existingPreviewUrl?: string;
  existingDownloadUrl?: string;
  allowReplace?: boolean;
  practice?: boolean;
  onUploaded?: (file: UploadedExamFile, localPreviewUrl: string) => void;
}

export default function ScreenshotCapture({
  examId,
  section,
  label,
  hint,
  fileStem,
  studentName,
  required = false,
  existingFile,
  existingPreviewUrl,
  existingDownloadUrl,
  allowReplace = true,
  practice = false,
  onUploaded,
}: ScreenshotCaptureProps) {
  const canCapture = useCanCaptureScreen();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const objectUrls = useRef<string[]>([]);

  const [pending, setPending] = useState<{ blob: Blob; url: string } | null>(null);
  const [saved, setSaved] = useState<{ url: string; type: string; name: string } | null>(null);
  const [busy, setBusy] = useState('');
  const [info, setInfo] = useState('');
  const [error, setError] = useState('');
  const [practiceDone, setPracticeDone] = useState(false);
  const [replacing, setReplacing] = useState(false);

  useEffect(() => {
    const urls = objectUrls.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const fileName = `${fileStem}-${safeNamePart(studentName)}`;
  const hasEvidence = Boolean(existingFile) || Boolean(saved) || practiceDone;
  const showTools = !pending && (!hasEvidence || replacing);
  const previewUrl = saved?.url ?? existingPreviewUrl;
  const previewIsPdf = (saved?.type ?? existingFile?.contentType) === 'application/pdf';
  const downloadUrl = saved?.url ?? existingDownloadUrl;
  const downloadName = saved?.name ?? existingFile?.filename ?? `${fileName}.png`;

  async function acceptPicture(input: Blob | null | undefined) {
    if (!input) return;
    setError('');
    setInfo('');
    setBusy('Getting your picture ready...');
    try {
      const blob = await preparePicture(input);
      const url = URL.createObjectURL(blob);
      objectUrls.current.push(url);
      setPending({ blob, url });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not use this picture.');
    } finally {
      setBusy('');
    }
  }

  async function handleCapture() {
    setError('');
    try {
      setBusy('Choose the tab or window to capture, then press Share.');
      const blob = await captureScreenFrame();
      const url = URL.createObjectURL(blob);
      objectUrls.current.push(url);
      setPending({ blob, url });
    } catch (err) {
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotAllowedError' || name === 'AbortError') {
        setError('Screen capture was cancelled. Try again, or use paste or choose a picture.');
      } else {
        setError(
          err instanceof Error ? err.message : 'Screen capture did not work on this device.',
        );
      }
    } finally {
      setBusy('');
    }
  }

  async function handlePasteButton() {
    setError('');
    if (!navigator.clipboard?.read) {
      setError('Click inside the paste box below, then press Ctrl+V (or Cmd+V on a Mac).');
      return;
    }
    setInfo('If your browser asks to see copied items, press Allow.');
    try {
      // Some browsers leave the permission request pending forever; fall back after a wait.
      const items = await Promise.race([
        navigator.clipboard.read(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('clipboard timeout')), 8000),
        ),
      ]);
      setInfo('');
      for (const item of items) {
        const type = item.types.find((t) => t.startsWith('image/'));
        if (type) {
          await acceptPicture(await item.getType(type));
          return;
        }
      }
      setError('No screenshot was found on your clipboard. Take a screenshot first, then paste.');
    } catch {
      setInfo('');
      setError('Click inside the paste box below, then press Ctrl+V (or Cmd+V on a Mac).');
    }
  }

  function handlePasteEvent(event: React.ClipboardEvent<HTMLDivElement>) {
    const item = Array.from(event.clipboardData.items).find((i) => i.type.startsWith('image/'));
    if (!item) {
      setError('That was not a picture. Take a screenshot first, then paste it here.');
      return;
    }
    event.preventDefault();
    void acceptPicture(item.getAsFile());
  }

  function handleDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    void acceptPicture(event.dataTransfer.files?.[0]);
  }

  async function handleConfirm() {
    if (!pending) return;
    setError('');
    if (practice || !section) {
      setPracticeDone(true);
      setSaved({
        url: pending.url,
        type: pending.blob.type,
        name: `${fileName}${extensionFor(pending.blob.type)}`,
      });
      setPending(null);
      setReplacing(false);
      return;
    }
    setBusy('Saving your screenshot...');
    try {
      const name = `${fileName}${extensionFor(pending.blob.type)}`;
      const file = new File([pending.blob], name, { type: pending.blob.type || 'image/png' });
      const uploaded = await uploadExamFile(examId, section, file, setBusy);
      setSaved({ url: pending.url, type: file.type, name: uploaded.filename });
      setPending(null);
      setReplacing(false);
      onUploaded?.(uploaded, pending.url);
    } catch (err) {
      setError(
        err instanceof Error
          ? `${err.message} Your picture is still here. Press "Use this screenshot" to try again.`
          : 'Upload failed. Please try again.',
      );
    } finally {
      setBusy('');
    }
  }

  const statusLabel = practiceDone
    ? 'Practice worked'
    : hasEvidence
      ? 'Saved'
      : required
        ? 'Needed'
        : 'Optional';

  return (
    <div className={styles.capture} data-state={hasEvidence ? 'saved' : 'empty'}>
      <div className={styles.captureHead}>
        <div>
          <strong className={styles.captureLabel}>{label}</strong>
          <p className={styles.captureHint}>{hint}</p>
        </div>
        <span className={`${styles.captureStatus} ${hasEvidence ? styles.captureStatusDone : ''}`}>
          {hasEvidence ? '✓ ' : ''}
          {statusLabel}
        </span>
      </div>

      {hasEvidence && !pending && (
        <div className={styles.savedRow}>
          {previewUrl && !previewIsPdf ? (
            // eslint-disable-next-line @next/next/no-img-element -- signed/blob URLs cannot use next/image
            <img src={previewUrl} alt={`${label} preview`} className={styles.thumb} />
          ) : (
            <div className={styles.thumbPlaceholder}>{previewIsPdf ? 'PDF' : 'Saved'}</div>
          )}
          <div className={styles.savedMeta}>
            {practiceDone ? (
              <p>Your practice screenshot worked. Nothing was saved or sent to your teacher.</p>
            ) : (
              <p>
                Saved{existingFile && !saved ? ` at ${formatTime(existingFile.uploadedAt)}` : ''}:{' '}
                <span className={styles.fileName}>{saved?.name ?? existingFile?.filename}</span>
              </p>
            )}
            <div className={styles.buttonRow}>
              {downloadUrl && (
                <a className={examStyles.secondaryBtn} href={downloadUrl} download={downloadName}>
                  Save a copy to my device
                </a>
              )}
              {previewUrl && !practiceDone && (
                <a
                  className={examStyles.secondaryBtn}
                  href={previewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open full size
                </a>
              )}
              {(allowReplace || practiceDone) && !replacing && (
                <button
                  type="button"
                  className={examStyles.secondaryBtn}
                  onClick={() => {
                    setReplacing(true);
                    setPracticeDone(false);
                  }}
                >
                  {practiceDone ? 'Practice again' : 'Retake / replace'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {pending && (
        <div className={styles.previewBox}>
          <p className={styles.previewQuestion}>
            Check your picture. Can you clearly see everything your teacher needs?
          </p>
          {pending.blob.type === 'application/pdf' ? (
            <div className={styles.thumbPlaceholder}>PDF ready</div>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- local blob preview
            <img src={pending.url} alt="Screenshot preview" className={styles.previewImage} />
          )}
          <div className={styles.buttonRow}>
            <button
              type="button"
              className={examStyles.primaryBtn}
              disabled={Boolean(busy)}
              onClick={() => void handleConfirm()}
            >
              {busy ? 'Saving...' : 'Use this screenshot'}
            </button>
            <button
              type="button"
              className={examStyles.secondaryBtn}
              disabled={Boolean(busy)}
              onClick={() => {
                setPending(null);
                setError('');
              }}
            >
              Retake
            </button>
          </div>
        </div>
      )}

      {showTools && (
        <div className={styles.tools}>
          <div className={styles.buttonRow}>
            {canCapture && (
              <button
                type="button"
                className={examStyles.primaryBtn}
                disabled={Boolean(busy)}
                onClick={() => void handleCapture()}
              >
                Take screenshot
              </button>
            )}
            <button
              type="button"
              className={examStyles.secondaryBtn}
              disabled={Boolean(busy)}
              onClick={() => void handlePasteButton()}
            >
              Paste screenshot
            </button>
            <button
              type="button"
              className={examStyles.secondaryBtn}
              disabled={Boolean(busy)}
              onClick={() => fileInputRef.current?.click()}
            >
              Choose a picture
            </button>
            {replacing && (
              <button
                type="button"
                className={examStyles.secondaryBtn}
                disabled={Boolean(busy)}
                onClick={() => setReplacing(false)}
              >
                Cancel
              </button>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/*,application/pdf"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                void acceptPicture(file);
              }}
            />
          </div>
          <div
            className={styles.pasteZone}
            tabIndex={0}
            role="button"
            aria-label={`Paste or drop your ${label} here`}
            onPaste={handlePasteEvent}
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
          >
            Click here and press <kbd>Ctrl</kbd>+<kbd>V</kbd> (Mac: <kbd>Cmd</kbd>+<kbd>V</kbd>) to
            paste, or drag a picture here.
          </div>
        </div>
      )}

      {busy && <div className={examStyles.warningBox}>{busy}</div>}
      {info && !busy && <div className={examStyles.warningBox}>{info}</div>}
      {error && (
        <div className={examStyles.errorBox} role="alert">
          {error}
        </div>
      )}
    </div>
  );
}
