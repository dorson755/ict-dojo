jest.mock('next/headers', () => ({ cookies: jest.fn() }));
jest.mock('jose', () => ({ createRemoteJWKSet: jest.fn(), jwtVerify: jest.fn() }));

import { verifyExamAccessPassword } from '../auth';
import {
  MAX_SUBMISSION_BYTES,
  canUploadForAttempt,
  validateSubmissionFile,
} from '../storage';
import { emptyExamAnswers } from '@/domains/unit-exams/keyboarding-exam';
import type { UnitExamAttempt } from '@/domains/unit-exams/types';

describe('unit exam auth & upload validation', () => {
  it('verifies the configured class passwords for both exams', () => {
    expect(verifyExamAccessPassword('fish', 'bgcse-keyboarding-u1')).toBe(true);
    expect(verifyExamAccessPassword(' fish ')).toBe(true);
    expect(verifyExamAccessPassword('electric', 'bgcse-keyboarding-u1')).toBe(false);
    expect(verifyExamAccessPassword('electric', 'ms-scratch-esp32-u1')).toBe(true);
    expect(verifyExamAccessPassword(' electric ', 'ms-scratch-esp32-u1')).toBe(true);
    expect(verifyExamAccessPassword('fish', 'ms-scratch-esp32-u1')).toBe(false);
    expect(verifyExamAccessPassword('')).toBe(false);
  });

  it('validates screenshot uploads for Scratch & Wokwi sections', () => {
    expect(validateSubmissionFile('partCCode', 'code.png', 40000, 'image/png').ext).toBe('.png');
    expect(validateSubmissionFile('partCGame', 'game.jpg', 40000, 'image/jpeg').ext).toBe('.jpg');
    expect(validateSubmissionFile('partDWokwi', 'wokwi.pdf', 40000, 'application/pdf').ext).toBe('.pdf');
  });

  it('accepts .docx and .pdf for Section C and rejects images', () => {
    expect(validateSubmissionFile('sectionC', 'My Letter.docx', 12000).ext).toBe('.docx');
    expect(validateSubmissionFile('sectionC', 'letter.pdf', 5000, 'application/pdf').ext).toBe('.pdf');
    expect(() => validateSubmissionFile('sectionC', 'photo.png', 5000, 'image/png')).toThrow();
  });

  it('accepts documents and images for Section D and rejects oversized files', () => {
    expect(validateSubmissionFile('sectionD', 'envelope.docx', 10000).ext).toBe('.docx');
    expect(validateSubmissionFile('sectionD', 'sketch.png', 10000, 'image/png').ext).toBe('.png');
    expect(() =>
      validateSubmissionFile('sectionD', 'huge.pdf', MAX_SUBMISSION_BYTES + 1),
    ).toThrow();
  });

  it('allows uploading missing Section C/D files after submission while locking already attached ones', () => {
    const attempt: UnitExamAttempt = {
      examId: 'bgcse-keyboarding-u1',
      studentId: 'student-1',
      studentName: 'Student',
      status: 'submitted',
      startedAt: '2026-12-08T14:00:00Z',
      lastSavedAt: '2026-12-08T14:30:00Z',
      submittedAt: '2026-12-08T14:30:00Z',
      answers: emptyExamAnswers(),
      uploads: {
        sectionC: {
          section: 'sectionC',
          key: 'submissions/bgcse-keyboarding-u1/student-1/sectionC/a-letter.docx',
          filename: 'letter.docx',
          size: 1000,
          contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          uploadedAt: '2026-12-08T14:25:00Z',
        },
      },
    };

    expect(canUploadForAttempt(attempt, 'sectionC')).toEqual({
      allowed: false,
      reason: 'This section file has already been attached to your submitted exam.',
    });
    expect(canUploadForAttempt(attempt, 'sectionD')).toEqual({ allowed: true });
  });
});
