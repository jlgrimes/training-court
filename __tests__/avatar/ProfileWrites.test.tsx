import type { User } from '@supabase/supabase-js';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { RecoilRoot, useRecoilValue, useSetRecoilState } from 'recoil';
import { userAtom, userDataAtom } from '@/app/recoil/atoms/user';
import { GamePreferences } from '@/components/preferences/GamePreferences';
import { createClient } from '@/utils/supabase/client';

jest.mock('../../utils/supabase/client', () => ({ createClient: jest.fn() }));
jest.mock('../../lib/analytics', () => ({ trackEvent: jest.fn() }));
jest.mock('gt-react', () => ({
  T: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useGT: () => (text: string) => text,
}));

const row = { id: 'first', avatar: 'nate.png', preferred_games: ['pokemon-tcg'], app_language: 'es',
  card_language: null, created_at: '', live_screen_name: null };

function Profile() {
  const profile = useRecoilValue(userDataAtom);
  const setUser = useSetRecoilState(userAtom);
  const setProfile = useSetRecoilState(userDataAtom);
  return <>
    <output>{JSON.stringify(profile)}</output>
    <button onClick={() => setUser(null)}>Sign out</button>
    <button onClick={() => setUser({ id: 'other' } as User)}>Switch account</button>
    <button onClick={() => setProfile({ ...row, avatar: 'new.png', preferred_games: [] })}>Change avatar</button>
  </>;
}

async function save(interrupt?: string) {
  let finish!: () => void;
  const response = new Promise(resolve => { finish = () => resolve({ data: row, error: null }); });
  const query = { upsert: jest.fn().mockReturnThis(), select: jest.fn().mockReturnThis(),
    single: jest.fn().mockReturnValue(response) };
  const from = jest.fn().mockReturnValue(query);
  (createClient as jest.Mock).mockReturnValue({ from });
  render(<RecoilRoot initializeState={({ set }) => set(userAtom, { id: row.id } as User)}>
    <Profile /><GamePreferences userId={row.id} initialPreferredGames={['pokemon-tcg']} />
  </RecoilRoot>);
  fireEvent.click(screen.getByText('Save preferences'));
  if (interrupt) fireEvent.click(screen.getByText(interrupt));
  await act(async () => finish());
  expect(from).toHaveBeenCalledTimes(1);
  expect(query.single).toHaveBeenCalledTimes(1);
  return JSON.parse(screen.getByRole('status').textContent!);
}

test('saving games initializes a missing profile in one request', async () => {
  expect(await save()).toEqual(row);
});

test('saving games preserves a concurrent avatar change', async () => {
  expect(await save('Change avatar')).toEqual({ ...row, avatar: 'new.png' });
});

test.each(['Sign out', 'Switch account'])('ignores a late response after %s', async action => {
  expect(await save(action)).toBeNull();
});
