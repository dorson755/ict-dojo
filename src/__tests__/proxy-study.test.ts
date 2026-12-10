import { proxy } from '../proxy';
import type { NextRequest } from 'next/server';

jest.mock('jose', () => ({ jwtVerify: jest.fn(), createRemoteJWKSet: jest.fn() }));
jest.mock('next/server', () => {
  class NextResponse {
    status: number;
    body: string;
    cookies = { delete: jest.fn() };
    constructor(body: string, init: { status: number }) {
      this.body = body;
      this.status = init.status;
    }
    static next = () => ({ status: 200 });
    static redirect = (url: URL) => ({
      status: 307,
      url: url.toString(),
      cookies: { delete: jest.fn() },
    });
  }
  return { NextResponse };
});

function request(
  path: string,
  {
    method = 'GET',
    headers = {} as Record<string, string>,
    token = undefined as string | undefined,
  } = {},
) {
  return {
    method,
    headers: new Headers(headers),
    nextUrl: { pathname: path },
    url: `https://example.com${path}`,
    cookies: { get: () => (token ? { value: token } : undefined) },
  } as unknown as NextRequest;
}

it.each([
  '/study',
  '/study/bgcse/keyboarding',
  '/study/bgcse/keyboarding/session-1',
  '/study/bgcse/keyboarding/teacher-guide',
])('allows anonymous study reading at %s', async (path) => {
  expect((await proxy(request(path))).status).toBe(200);
});

it.each(['/study-private', '/studying', '/practice', '/api/study'])(
  'does not make unrelated routes public: %s',
  async (path) => {
    expect((await proxy(request(path))).status).toBe(307);
  },
);

it('answers a logged-out Server Action with a readable 401 instead of a redirect', async () => {
  const res = (await proxy(
    request('/teacher/users', { method: 'POST', headers: { 'next-action': 'abc' } }),
  )) as unknown as { status: number; body: string };
  expect(res.status).toBe(401);
  expect(res.body).toMatch(/login has expired/i);
});

it('answers a Server Action with an expired token with a 401', async () => {
  const jose = jest.requireMock('jose') as { jwtVerify: jest.Mock };
  jose.jwtVerify.mockRejectedValueOnce(new Error('"exp" claim timestamp check failed'));
  const prevPool = process.env.NEXT_PUBLIC_COGNITO_USER_POOL_ID;
  const res = (await proxy(
    request('/teacher/users', {
      method: 'POST',
      headers: { 'next-action': 'abc' },
      token: 'expired',
    }),
  )) as unknown as { status: number };
  process.env.NEXT_PUBLIC_COGNITO_USER_POOL_ID = prevPool;
  expect(res.status).toBe(401);
});

it('still redirects a logged-out page visit to login', async () => {
  expect((await proxy(request('/teacher/users'))).status).toBe(307);
});
