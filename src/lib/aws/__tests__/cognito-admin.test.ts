jest.mock('server-only', () => ({}), { virtual: true });

import { validateNewUserInput, validatePasswordInput } from '../cognito-admin';

describe('cognito admin user input validation', () => {
  it('validates and normalizes new student accounts', () => {
    const parsed = validateNewUserInput({
      name: '  Maya Knowles ',
      email: 'Maya.Knowles@School.EDU ',
      password: '  tiger4289  ',
      role: 'student',
      gradeLevel: 7,
    });
    expect(parsed).toEqual({
      name: 'Maya Knowles',
      email: 'maya.knowles@school.edu',
      password: 'tiger4289',
      role: 'student',
      gradeLevel: 7,
    });
  });

  it('rejects short passwords, invalid emails, and disallowed roles', () => {
    expect(() => validatePasswordInput('short')).toThrow(/8 characters/);
    expect(() =>
      validateNewUserInput({
        name: 'Maya',
        email: 'not-an-email',
        password: 'password123',
        role: 'student',
      }),
    ).toThrow(/valid email/);
    expect(() =>
      validateNewUserInput({
        name: 'Maya',
        email: 'maya@school.edu',
        password: 'password123',
        role: 'admin',
      }),
    ).toThrow(/Role must be/);
  });
});
