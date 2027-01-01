import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { RecoilRoot } from 'recoil';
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
  const settings = { source: 'both', period: { start: '2024-01-01', end: '2027-10-30' } };
  const table = {
    from: jest.fn().mockReturnThis(), select: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(), update: jest.fn().mockReturnThis(),
    maybeSingle: jest.fn().mockResolvedValue({ data: { settings, revision: 1 } }),
    single: jest.fn().mockResolvedValueOnce({ error: new Error('offline') })
      .mockResolvedValue({ data: { settings, revision: 2 } }),
  };
  (createClient as jest.Mock).mockReturnValue(table);
  (fetchSummary as jest.Mock).mockResolvedValue({ groups: [{ result: ['W'], n: 7 }], tournaments: 1, points: 30, cents: 0 });
  render(<RecoilRoot><SWRConfig value={{ provider: () => new Map() }}>
    <ProfileCards userId="me" games={['pokemon-tcg', 'pokemon-pocket']} />
  </SWRConfig></RecoilRoot>);
  await screen.findByText('7-0');
  expect(screen.getByRole('heading', { name: 'Pokémon TCG' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Pokémon Pocket' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Edit profile card' })).toBeTruthy();
  expect(table.maybeSingle).toHaveBeenCalledTimes(2);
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
  expect(fetchSummary).toHaveBeenCalledTimes(1);

  // A delayed range change must not pair the new dates with the previous record.
  let finish!: (value: Awaited<ReturnType<typeof fetchSummary>>) => void;
  (fetchSummary as jest.Mock).mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  table.single.mockResolvedValueOnce({
    data: { settings: { ...settings, period: { ...settings.period, start: '2025-01-01' } }, revision: 3 },
  });
  fireEvent.click(screen.getByRole('button', { name: /Date range/ }));
  fireEvent.change(await screen.findByLabelText('Start'), { target: { value: '2025-01-01' } });
  fireEvent.click(screen.getByText('Save'));
  await waitFor(() => expect(fetchSummary).toHaveBeenCalledTimes(2));
  expect(screen.getByText('7-0')).toBeTruthy();
  expect(screen.getByRole('button', { name: /Date range.*Jan 1, 2024/ })).toBeTruthy();
  finish({ groups: [{ result: ['W'], n: 3 }], tournaments: 1, points: 10, cents: 0 });
  await screen.findByText('3-0');
  expect(screen.getByRole('button', { name: /Date range.*Jan 1, 2025/ })).toBeTruthy();
});

test('keeps both selected backgrounds through flips while loading only the active summary', async () => {
  localStorage.removeItem('season-front:player');
  const maybeSingle = jest.fn()
    .mockResolvedValueOnce({ data: { settings: { artwork: 'slakoth.png' }, revision: 1 } })
    .mockResolvedValueOnce({ data: { settings: {
      artwork: 'shuckle.webp', artworkCard: { name: 'Shuckle', id: 'C2-6', game: 'pokemon-pocket' },
    }, revision: 1 } });
  (createClient as jest.Mock).mockReturnValue({
    from: jest.fn().mockReturnThis(), select: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(), maybeSingle,
  });
  (fetchSummary as jest.Mock).mockClear().mockResolvedValue({ groups: [], tournaments: 0, points: 0, cents: 0 });
  const { container } = render(<RecoilRoot><SWRConfig value={{ provider: () => new Map() }}>
    <ProfileCards userId="player" games={['pokemon-tcg', 'pokemon-pocket']} />
  </SWRConfig></RecoilRoot>);
  const backgrounds = () => Array.from(container.querySelectorAll('img'), img => img.getAttribute('src'));
  const expected = ['slakoth.png', 'shuckle.webp'];
  await waitFor(() => expect(backgrounds()).toEqual(expected));
  expect(fetchSummary).toHaveBeenCalledTimes(1);
  for (const name of ['Pokémon Pocket', 'Pokémon TCG']) {
    fireEvent.click(screen.getByRole('button', { name }));
    expect(screen.getByRole('heading', { name })).toBeTruthy();
    expect(backgrounds()).toEqual(expected);
  }
  expect(maybeSingle).toHaveBeenCalledTimes(2);
  localStorage.removeItem('season-front:player');
});
