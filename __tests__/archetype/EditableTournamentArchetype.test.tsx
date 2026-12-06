import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { EditableTournamentArchetype } from '@/components/archetype/AddArchetype/AddTournamentArchetype';
import { getCookie, removeCookie, setCookie } from 'typescript-cookie';

jest.mock('typescript-cookie', () => ({
  getCookie: jest.fn(),
  setCookie: jest.fn(),
  removeCookie: jest.fn(),
}), { virtual: true });

jest.mock('gt-react', () => ({ T: ({ children }: { children: React.ReactNode }) => <>{children}</>, useGT: () => (text: string) => text }));

jest.mock('../../components/archetype/sprites/Sprite', () => ({
  Sprite: ({ name }: { name: string | null }) => <div data-testid="sprite">{name ?? 'question-mark'}</div>,
}));

jest.mock('../../components/archetype/AddArchetype/AddArchetype', () => ({
  AddArchetype: ({ archetype }: { archetype: string }) => <div data-testid="picks">{archetype}</div>,
}));

const updateMock = jest.fn();
const eqMock = jest.fn();
const singleMock = jest.fn();
const selectMock = jest.fn();
jest.mock('../../utils/supabase/client', () => ({
  createClient: () => ({ from: () => ({ update: (...args: unknown[]) => updateMock(...args) }) }),
}));

const ACTIVE = '2099-01-01T12:00:00.000Z';
const OVER = '2020-01-01T12:00:00.000Z';

const tournament = (overrides: Record<string, unknown> = {}) =>
  ({ id: 't1', name: 'League Cup', deck: null, statler_code: null, date_to: ACTIVE, ...overrides }) as any;

describe('EditableTournamentArchetype', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (getCookie as jest.Mock).mockReturnValue(undefined);
    eqMock.mockResolvedValue({ error: null });
    updateMock.mockReturnValue({ eq: eqMock });
    selectMock.mockReturnValue({ single: singleMock });
    singleMock.mockResolvedValue({ error: null });
  });

  it('renders add-deck button in empty state without extra label text', () => {
    render(<EditableTournamentArchetype tournament={tournament()} />);

    expect(screen.getByRole('button', { name: 'Add deck' })).toBeTruthy();
    expect(screen.queryByText('Your deck:')).toBeNull();
  });

  it('shows the saved deck to the owner while the tournament is still running', () => {
    render(<EditableTournamentArchetype tournament={tournament({ deck: 'gardevoir' })} />);

    expect(screen.getByRole('button', { name: 'Edit deck' })).toBeTruthy();
    expect(screen.getByTestId('sprite').textContent).toBe('gardevoir');
  });

  it('shows the real deck in the edit dialog during the tournament', () => {
    render(<EditableTournamentArchetype tournament={tournament({ deck: 'gardevoir' })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit deck' }));

    expect(screen.getByTestId('picks').textContent).toBe('gardevoir');
    expect(screen.getByText('Your deck is saved to your account. Only you can see it during the event; others will see it after the tournament ends.')).toBeTruthy();
  });

  it('does not show the visibility hint after the tournament is over', () => {
    render(<EditableTournamentArchetype tournament={tournament({ deck: 'gardevoir', date_to: OVER })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit deck' }));

    expect(screen.queryByText('Your deck is saved to your account. Only you can see it during the event; others will see it after the tournament ends.')).toBeNull();
  });

  it('hides the deck for viewers who cannot edit until the tournament is over', () => {
    render(<EditableTournamentArchetype tournament={tournament({ deck: 'gardevoir' })} editDisabled />);

    expect(screen.getByTestId('sprite').textContent).toBe('question-mark');
  });

  it('reveals the deck for owners and viewers once the tournament is over', () => {
    const { unmount } = render(<EditableTournamentArchetype tournament={tournament({ deck: 'gardevoir', date_to: OVER })} />);
    expect(screen.getByTestId('sprite').textContent).toBe('gardevoir');
    unmount();

    render(<EditableTournamentArchetype tournament={tournament({ deck: 'gardevoir', date_to: OVER })} editDisabled />);
    expect(screen.getByTestId('sprite').textContent).toBe('gardevoir');
  });

  it('shows viewers a question mark during the tournament even if no deck comes back (hidden by the database)', () => {
    render(<EditableTournamentArchetype tournament={tournament()} editDisabled />);
    expect(screen.getByTestId('sprite').textContent).toBe('question-mark');
  });

  it('renders nothing for viewers when no deck was saved for a finished tournament', () => {
    const { container } = render(<EditableTournamentArchetype tournament={tournament({ date_to: OVER })} editDisabled />);
    expect(container.innerHTML).toBe('');
  });

  it('saves and reveals the sprites in one write', async () => {
    eqMock.mockReturnValue({ select: selectMock });
    render(<EditableTournamentArchetype tournament={tournament({ deck: 'gardevoir', sprites_public: false })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit deck' }));
    fireEvent.click(screen.getByRole('button', { name: 'Show my sprites now' }));

    expect(updateMock).toHaveBeenCalledWith({ deck: 'gardevoir', sprites_public: true });
    expect(selectMock).toHaveBeenCalledWith('id');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: 'Edit deck' }));
    expect(screen.getByText('Your sprites are visible on the shared tournament page.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Show my sprites now' })).toBeNull();
  });

  it('shows revealed sprites on an active tournament to viewers', () => {
    render(<EditableTournamentArchetype tournament={tournament({ deck: 'gardevoir', sprites_public: true })} editDisabled />);

    expect(screen.getByTestId('sprite').textContent).toBe('gardevoir');
    expect(screen.queryByRole('button', { name: 'Show my sprites now' })).toBeNull();
  });

  it('keeps the dialog open and allows retry if the reveal fails', async () => {
    eqMock.mockReturnValue({ select: selectMock });
    singleMock.mockResolvedValue({ error: new Error('save failed') });
    render(<EditableTournamentArchetype tournament={tournament({ deck: 'gardevoir', sprites_public: false })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit deck' }));
    fireEvent.click(screen.getByRole('button', { name: 'Show my sprites now' }));

    expect((await screen.findByRole('alert')).textContent).toContain('Could not save your deck');
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Show my sprites now' })).toBeTruthy();
  });

  describe('legacy cookie flush', () => {
    const cookies = (values: Record<string, string>) =>
      (getCookie as jest.Mock).mockImplementation((key: string) => values[key]);

    it('uploads a leftover cookie deck when the saved deck is empty, then deletes the cookies', async () => {
      cookies({
        'buddy-poffin__local-deck-for-t1': 'dragapult',
        'buddy-poffin__local-statler-code-for-t1': 'pult-5vq',
      });
      render(<EditableTournamentArchetype tournament={tournament()} />);

      await waitFor(() => expect(updateMock).toHaveBeenCalledWith({ deck: 'dragapult', statler_code: 'pult-5vq' }));
      await waitFor(() => expect(removeCookie).toHaveBeenCalledWith('buddy-poffin__local-deck-for-t1'));
      expect(removeCookie).toHaveBeenCalledWith('buddy-poffin__local-statler-code-for-t1');
      expect(setCookie).not.toHaveBeenCalled();
    });

    it('keeps the saved deck and just clears the cookie when the database already has a deck', async () => {
      cookies({ 'buddy-poffin__local-deck-for-t1': 'dragapult' });
      render(<EditableTournamentArchetype tournament={tournament({ deck: 'gardevoir' })} />);

      await waitFor(() => expect(removeCookie).toHaveBeenCalledWith('buddy-poffin__local-deck-for-t1'));
      expect(updateMock).not.toHaveBeenCalled();
    });

    it('keeps the cookie if the upload fails so it can retry later', async () => {
      cookies({ 'buddy-poffin__local-deck-for-t1': 'dragapult' });
      eqMock.mockResolvedValue({ error: new Error('nope') });
      render(<EditableTournamentArchetype tournament={tournament()} />);

      await waitFor(() => expect(updateMock).toHaveBeenCalled());
      expect(removeCookie).not.toHaveBeenCalled();
    });

    it('does not flush for viewers who are not the owner', () => {
      cookies({ 'buddy-poffin__local-deck-for-t1': 'dragapult' });
      render(<EditableTournamentArchetype tournament={tournament()} editDisabled />);

      expect(updateMock).not.toHaveBeenCalled();
      expect(removeCookie).not.toHaveBeenCalled();
    });
  });

  it('saves straight to the database with no cookie before the tournament ends', async () => {
    render(<EditableTournamentArchetype tournament={tournament({ deck: 'gardevoir' })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit deck' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(updateMock).toHaveBeenCalledWith({ deck: 'gardevoir' }));
    expect(setCookie).not.toHaveBeenCalled();
  });
});
