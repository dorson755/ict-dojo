jest.mock('next/headers', () => ({ cookies: jest.fn() }));
jest.mock('jose', () => ({ createRemoteJWKSet: jest.fn(), jwtVerify: jest.fn() }));

import { verifyExamAccessPassword } from '../auth';
import { MAX_SUBMISSION_BYTES, validateSubmissionFile } from '../storage';

describe('unit exam auth & upload validation', () => {
  it('verifies the configured class password', () => {
    expect(verifyExamAccessPassword('fish')).toBe(true);
    expect(verifyExamAccessPassword(' fish ')).toBe(true);
    expect(verifyExamAccessPassword('wrong')).toBe(false);
    expect(verifyExamAccessPassword('')).toBe(false);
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
});
