import { render, screen } from '@testing-library/react';
import Home from '../../app/home/page';

const mockUseAuthGuard = jest.fn();
const mockUsePreferredGames = jest.fn();

jest.mock('../../hooks/useAuthGuard', () => ({ useAuthGuard: () => mockUseAuthGuard() }));
jest.mock('../../hooks/useGameGuard', () => ({ usePreferredGames: () => mockUsePreferredGames() }));
jest.mock('../../components/tournaments/StatlerEventSuggestions', () => ({
  StatlerEventSuggestions: ({ userId, config }: { userId: string; config: { gameId: string } }) => (
    <div data-testid="statler-suggestions">{`${userId}:${config.gameId}`}</div>
  ),
}));
jest.mock('../../components/battle-logs/BattleLogsHome/BattleLogsHomePreview', () => ({
  BattleLogsHomePreview: () => <div data-testid="battle-logs" />,
}));
jest.mock('../../components/tournaments/TournamentsHome/TournamentsHomePreview', () => ({
  TournamentsHomePreview: () => <div data-testid="tournaments-preview" />,
}));
jest.mock('../../components/profile-cards/ProfileCards', () => ({
  ProfileCards: ({ userId, games }: { userId: string; games: string[] }) => (
    <div data-testid="profile-cards">{[userId, ...games].join(':')}</div>
  ),
}));
jest.mock('../../components/PatreonBanner', () => ({ PatreonBanner: () => null }));
jest.mock('../../components/TrainingCourtWelcome', () => ({ TrainingCourtWelcome: () => null }));
jest.mock('../../components/preferences/GamePreferences', () => ({ GamePreferences: () => null }));
jest.mock('../../components/pocket/PocketHomePreview', () => ({
  PocketHomePreview: () => <div data-testid="pocket-logs" />,
}));
jest.mock('../../components/pocket/tournaments/PocketTournamentsHomePreview', () => ({
  PocketTournamentsHomePreview: () => <div data-testid="pocket-tournaments" />,
}));

describe('Home page Statler suggestions', () => {
  beforeEach(() => {
    mockUseAuthGuard.mockReturnValue({ user: { id: 'user-1' }, loading: false });
  });

  it('shows the suggestions near the top, before the logs and tournaments previews, for PTCG players', () => {
    mockUsePreferredGames.mockReturnValue({ preferredGames: ['pokemon-tcg'], loading: false });
    render(<Home />);

    const suggestions = screen.getByTestId('statler-suggestions');
    expect(suggestions.textContent).toBe('user-1:pokemon-tcg');
    const logs = screen.getByTestId('battle-logs');
    expect(suggestions.compareDocumentPosition(logs) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByTestId('tournaments-preview')).toBeTruthy();
  });

  it('does not show them for Pocket-only players', () => {
    mockUsePreferredGames.mockReturnValue({ preferredGames: ['pokemon-pocket'], loading: false });
    render(<Home />);
    expect(screen.queryByTestId('statler-suggestions')).toBeNull();
    expect(screen.getByTestId('pocket-logs')).toBeTruthy();
  });

  it('passes enabled games to profile cards and hides them until a game is chosen', () => {
    mockUsePreferredGames.mockReturnValue({ preferredGames: [], loading: false });
    const { rerender } = render(<Home />);
    expect(screen.queryByTestId('profile-cards')).toBeNull();
    mockUsePreferredGames.mockReturnValue({ preferredGames: ['pokemon-pocket', 'pokemon-tcg'], loading: false });
    rerender(<Home />);
    expect(screen.getByTestId('profile-cards').textContent).toBe('user-1:pokemon-pocket:pokemon-tcg');
  });

  it.each([true, false])('loads both game histories only when both are enabled (%s)', both => {
    mockUsePreferredGames.mockReturnValue({
      preferredGames: both ? ['pokemon-tcg', 'pokemon-pocket'] : [],
      loading: false,
    });
    render(<Home />);
    for (const id of ['battle-logs', 'tournaments-preview', 'pocket-logs', 'pocket-tournaments']) {
      expect(!!screen.queryByTestId(id)).toBe(both);
    }
  });

  it('renders nothing while auth is loading', () => {
    mockUseAuthGuard.mockReturnValue({ user: null, loading: true });
    mockUsePreferredGames.mockReturnValue({ preferredGames: ['pokemon-tcg'], loading: false });
    const { container } = render(<Home />);
    expect(container.innerHTML).toBe('');
  });
});
