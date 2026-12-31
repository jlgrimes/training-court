/** @jest-environment node */
import { NextRequest } from 'next/server';
import { updateSession } from '@/utils/supabase/middleware';

const mockGetUser = jest.fn();
let write: (values: { name: string; value: string }[]) => void;
jest.mock('@supabase/ssr', () => ({
  createServerClient: (_url: string, _key: string, options: { cookies: { setAll: typeof write } }) => {
    write = options.cookies.setAll;
    return { auth: { getUser: mockGetUser } };
  },
}));

it('bounds the middleware wait, preserving earlier cookies and discarding late writes', async () => {
  jest.useFakeTimers();
  try {
    const request = new NextRequest('https://example.test/home');
    mockGetUser.mockImplementationOnce(() => new Promise(() => {}));
    const result = updateSession(request);
    write([{ name: 'fixture', value: 'current' }]);
    await jest.advanceTimersByTimeAsync(5000);
    const response = await result;
    write([{ name: 'fixture', value: 'obsolete' }]);
    expect(request.cookies.get('fixture')?.value).toBe('current');
    expect(response.cookies.get('fixture')?.value).toBe('current');
  } finally {
    jest.useRealTimers();
  }
});
