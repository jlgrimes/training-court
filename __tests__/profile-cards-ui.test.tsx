import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { SWRConfig } from 'swr';
import { ProfileCards } from '../components/profile-cards/ProfileCards';
import { createClient } from '../utils/supabase/client';
import { fetchSeason, fetchSummary } from '../components/profile-cards/fetch-season';
import { trackEvent } from '../lib/analytics';

jest.mock('../lib/analytics', () => ({ trackEvent: jest.fn() }));
jest.mock('../utils/supabase/client', () => ({ createClient: jest.fn() }));
jest.mock('../components/profile-cards/fetch-season', () => ({
  fetchSummary: jest.fn(), fetchSeason: jest.fn(),
  emptySummary: { groups: [], tournaments: 0, points: 0, cents: 0 },
}));
jest.mock('gt-react', () => ({
  T: ({ children }: { children: React.ReactNode }) => children,
  useGT: () => (text: string) => text, useLocale: () => 'en',
}));

test('only the active card loads results and successful saves count once', async () => {
  const settings = { source: 'both' };
  const table = {
    from: jest.fn().mockReturnThis(), select: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(), update: jest.fn().mockReturnThis(),
    maybeSingle: jest.fn().mockResolvedValue({ data: { settings, revision: 1 } }),
    single: jest.fn().mockResolvedValueOnce({ error: new Error('offline') })
      .mockResolvedValue({ data: { settings, revision: 2 } }),
  };
  (createClient as jest.Mock).mockReturnValue(table);
  (fetchSummary as jest.Mock).mockResolvedValue({ groups: [{ result: ['W'], n: 7 }], tournaments: 1, points: 30, cents: 0 });
  render(<SWRConfig value={{ provider: () => new Map() }}>
    <ProfileCards userId="me" games={['pokemon-tcg', 'pokemon-pocket']} />
  </SWRConfig>);
  await screen.findByText('7-0');
  expect(screen.getByRole('heading', { name: 'Pokémon profile card' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Pokémon Pocket profile card' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Edit profile card' })).toBeTruthy();
  expect(table.maybeSingle).toHaveBeenCalledTimes(1);
  expect(fetchSummary).toHaveBeenCalledTimes(1);
  expect(fetchSummary).toHaveBeenCalledWith('pokemon-tcg', expect.any(String), expect.any(String), true, true);
  expect(fetchSeason).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: /Date range/ }));
  fireEvent.click(await screen.findByText('Save'));
  await screen.findByRole('alert');
  expect(trackEvent).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Save'));
  await waitFor(() => expect(trackEvent).toHaveBeenCalledTimes(1));
  expect(trackEvent).toHaveBeenCalledWith('profile_card_saved', { game: 'pokemon-tcg' });
});
