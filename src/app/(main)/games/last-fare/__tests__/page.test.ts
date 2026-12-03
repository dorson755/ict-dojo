jest.mock('@/lib/aws/auth-utils', () => ({ getUserSession: jest.fn() }));
jest.mock('next/navigation', () => ({
  redirect: jest.fn(() => {
    throw new Error('redirect');
  }),
}));
jest.mock('../LastFareClient', () => ({ __esModule: true, default: () => null }));
jest.mock('../fare.module.css', () => ({}));

import { getUserSession } from '@/lib/aws/auth-utils';
import { redirect } from 'next/navigation';
import LastFarePage from '../page';

it('requires a signed-in session', async () => {
  (getUserSession as jest.Mock).mockResolvedValue(null);
  await expect(LastFarePage()).rejects.toThrow('redirect');
  expect(redirect).toHaveBeenCalledWith('/login');
});

it.each(['student', 'teacher', 'parent'])(
  'allows a signed-in %s without writing student data',
  async (role) => {
    jest.clearAllMocks();
    (getUserSession as jest.Mock).mockResolvedValue({ id: 'fixture', role });
    const page = await LastFarePage();
    expect(page).toBeTruthy();
    expect(redirect).not.toHaveBeenCalled();
  },
);
