import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { SWRConfig } from 'swr';
import { StatlerEventSuggestions } from '@/components/tournaments/StatlerEventSuggestions';
import { PTCG_TOURNAMENT_CONFIG, POCKET_TOURNAMENT_CONFIG } from '@/components/tournaments/utils/tournament-game-config';
import { fetchStatlerTournaments } from '@/lib/statler';

jest.mock('gt-react', () => ({
  useGT: () => (text: string) => text,
}));

const mockToast = jest.fn();
jest.mock('../../components/ui/use-toast', () => ({ useToast: () => ({ toast: mockToast }) }));

const mockInsert = jest.fn();
const mockIn = jest.fn();
jest.mock('../../utils/supabase/client', () => ({
  createClient: () => ({
    from: () => ({
      select: () => ({ eq: () => ({ in: mockIn }) }),
      insert: (row: unknown) => ({ select: () => mockInsert(row) }),
    }),
  }),
}));

jest.mock('../../lib/statler', () => ({
  ...jest.requireActual('../../lib/statler'),
  fetchStatlerTournaments: jest.fn(),
}));

const events = [
  {
    id: 10000586,
    name: 'Regional Las Vegas, NV',
    dateFrom: '2026-12-05',
    dateTo: '2026-12-07',
    status: 'upcoming',
    city: 'Las Vegas',
    country: 'US',
    category: 'regional',
  },
  {
    id: 10000590,
    name: 'Special Event Somewhere',
    dateFrom: '2026-12-02',
    dateTo: '2026-12-03',
    status: 'completed',
    city: null,
    country: null,
    category: 'special',
  },
];

const renderSuggestions = (config = PTCG_TOURNAMENT_CONFIG) =>
  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <StatlerEventSuggestions userId="user-1" config={config} />
    </SWRConfig>,
  );

describe('StatlerEventSuggestions', () => {
  const originalLocation = window.location;

  beforeEach(() => {
    jest.clearAllMocks();
    (fetchStatlerTournaments as jest.Mock).mockResolvedValue(events);
    mockIn.mockResolvedValue({ data: [], error: null });
    Object.defineProperty(window, 'location', { configurable: true, value: { href: '' } });
  });

  afterAll(() => {
    Object.defineProperty(window, 'location', { configurable: true, value: originalLocation });
  });

  it('renders a card per event with name, dates, location and status', async () => {
    renderSuggestions();
    expect(await screen.findByText('Regional Las Vegas, NV')).toBeTruthy();
    expect(screen.getByText('Las Vegas, US')).toBeTruthy();
    expect(screen.getByText('Upcoming')).toBeTruthy();
    expect(screen.getByText('Finished')).toBeTruthy();
    expect(screen.getByText('Special Event Somewhere')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /^Add / })).toHaveLength(2);
  });

  it('hides events the user already has a tournament for', async () => {
    mockIn.mockResolvedValue({ data: [{ statler_tournament_id: 10000586 }], error: null });
    renderSuggestions();
    expect(await screen.findByText('Special Event Somewhere')).toBeTruthy();
    expect(screen.queryByText('Regional Las Vegas, NV')).toBeNull();
    expect(mockIn).toHaveBeenCalledWith('statler_tournament_id', [10000586, 10000590]);
  });

  it('renders nothing when there are no events', async () => {
    (fetchStatlerTournaments as jest.Mock).mockResolvedValue([]);
    renderSuggestions();
    await waitFor(() => expect(fetchStatlerTournaments).toHaveBeenCalled());
    expect(screen.queryByTestId('statler-event-suggestions')).toBeNull();
  });

  it('renders nothing when the existing-tournament lookup fails', async () => {
    mockIn.mockResolvedValue({ data: null, error: { message: 'column does not exist' } });
    renderSuggestions();
    await waitFor(() => expect(mockIn).toHaveBeenCalled());
    expect(screen.queryByTestId('statler-event-suggestions')).toBeNull();
  });

  it('does not fetch for Pocket', async () => {
    renderSuggestions(POCKET_TOURNAMENT_CONFIG);
    await Promise.resolve();
    expect(fetchStatlerTournaments).not.toHaveBeenCalled();
  });

  it('creates the tournament with the Statler id and navigates to it', async () => {
    mockInsert.mockResolvedValue({ data: [{ id: 'new-id' }], error: null });
    renderSuggestions();
    fireEvent.click(await screen.findByRole('button', { name: 'Add Regional Las Vegas, NV' }));

    await waitFor(() => expect(window.location.href).toBe('/ptcg/tournaments/new-id'));
    expect(mockInsert).toHaveBeenCalledWith({
      name: 'Regional Las Vegas, NV',
      date_from: '2026-12-05T12:00:00.000Z',
      date_to: '2026-12-07T12:00:00.000Z',
      user: 'user-1',
      category: 'regional',
      placement: null,
      format: null,
      decklist_id: null,
      statler_tournament_id: 10000586,
    });
  });

  it('shows an error toast and stays put when saving fails', async () => {
    mockInsert.mockResolvedValue({ data: null, error: { message: 'boom', code: '42703' } });
    renderSuggestions();
    fireEvent.click(await screen.findByRole('button', { name: 'Add Regional Las Vegas, NV' }));

    await waitFor(() => expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({ description: 'boom' })));
    expect(window.location.href).toBe('');
    expect(screen.getByText('Regional Las Vegas, NV')).toBeTruthy();
  });

  it('removes the card when the event was already added elsewhere (unique violation)', async () => {
    mockInsert.mockResolvedValue({ data: null, error: { message: 'duplicate', code: '23505' } });
    renderSuggestions();
    fireEvent.click(await screen.findByRole('button', { name: 'Add Regional Las Vegas, NV' }));

    await waitFor(() => expect(screen.queryByText('Regional Las Vegas, NV')).toBeNull());
    expect(mockToast).not.toHaveBeenCalled();
  });
});
