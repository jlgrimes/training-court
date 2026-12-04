import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { EditableTournamentArchetype } from '@/components/archetype/AddArchetype/AddTournamentArchetype';
import { getCookie, setCookie } from 'typescript-cookie';
import { isAfter } from 'date-fns';
import { fetchStatlerList, StatlerError } from '@/lib/statler';

jest.mock('typescript-cookie', () => ({
  getCookie: jest.fn(),
  setCookie: jest.fn(),
  removeCookie: jest.fn(),
}), { virtual: true });

jest.mock('date-fns', () => ({ isAfter: jest.fn(() => true) }));

jest.mock('gt-react', () => ({ T: ({ children }: { children: React.ReactNode }) => <>{children}</>, useGT: () => (text: string) => text }));

// Stand-in for the two pokemon comboboxes.
jest.mock('../../components/archetype/AddArchetype/AddArchetype', () => ({
  AddArchetype: ({ archetype, setArchetype }: { archetype: string; setArchetype: (d: string) => void }) => (
    <div>
      <div data-testid="picks">{archetype}</div>
      <button onClick={() => setArchetype('gardevoir')}>pick-manually</button>
    </div>
  ),
}));

const updateMock = jest.fn();
const eqMock = jest.fn();
const fromMock = jest.fn();
jest.mock('../../utils/supabase/client', () => ({
  createClient: () => ({ from: (...args: unknown[]) => fromMock(...args) }),
}));

jest.mock('../../lib/statler', () => {
  const actual = jest.requireActual('../../lib/statler');
  return { ...actual, fetchStatlerList: jest.fn() };
});

const tournament = (overrides: Record<string, unknown> = {}) =>
  ({ id: 't1', name: 'Indy Regionals', deck: null, statler_code: null, date_to: '2020-01-01', ...overrides }) as any;

const openDialog = () => {
  const trigger = screen.queryByRole('button', { name: 'Edit deck' }) ?? screen.getByRole('button', { name: 'Add deck' });
  fireEvent.click(trigger);
};

describe('Statler deck code in the tournament deck dialog', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (isAfter as jest.Mock).mockReturnValue(true);
    (getCookie as jest.Mock).mockReturnValue(undefined);
    eqMock.mockResolvedValue({ error: null });
    updateMock.mockReturnValue({ eq: eqMock });
    fromMock.mockReturnValue({ update: updateMock });
  });

  it('prefills the picks and saves the validated code with the deck', async () => {
    (fetchStatlerList as jest.Mock).mockResolvedValue({ code: 'pult-5vq', archetypeName: 'Dragapult ex', deck: 'dragapult,dusknoir' });
    render(<EditableTournamentArchetype tournament={tournament()} />);
    openDialog();

    const input = screen.getByLabelText('Statler deck code or link');
    fireEvent.change(input, { target: { value: ' https://statler.gg/lists/pult-5vq ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

    await waitFor(() => expect(screen.getByTestId('picks').textContent).toBe('dragapult,dusknoir'));
    expect(fetchStatlerList).toHaveBeenCalledWith(' https://statler.gg/lists/pult-5vq ');
    expect(screen.getByText(/Loaded from Statler:/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(updateMock).toHaveBeenCalledWith({ deck: 'dragapult,dusknoir', statler_code: 'pult-5vq' }));
    expect(fromMock).toHaveBeenCalledWith('tournaments');
  });

  it('submits on Enter', async () => {
    (fetchStatlerList as jest.Mock).mockResolvedValue({ code: 'pult-5vq', archetypeName: 'Dragapult ex', deck: 'dragapult' });
    render(<EditableTournamentArchetype tournament={tournament()} />);
    openDialog();

    const input = screen.getByLabelText('Statler deck code or link');
    fireEvent.change(input, { target: { value: 'pult-5vq' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    await waitFor(() => expect(screen.getByTestId('picks').textContent).toBe('dragapult'));
  });

  it('shows an error and leaves the picks and code alone when the list is not found', async () => {
    (fetchStatlerList as jest.Mock).mockRejectedValue(new StatlerError('not_found'));
    render(<EditableTournamentArchetype tournament={tournament({ deck: 'honchkrow' })} />);
    openDialog();

    fireEvent.change(screen.getByLabelText('Statler deck code or link'), { target: { value: 'nope-123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

    expect((await screen.findByRole('alert')).textContent).toBe('Deck list not found, check the code');
    expect(screen.getByTestId('picks').textContent).toBe('honchkrow');

    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(updateMock).toHaveBeenCalledWith({ deck: 'honchkrow' }));
  });

  it('shows a network error message when Statler is unreachable', async () => {
    (fetchStatlerList as jest.Mock).mockRejectedValue(new StatlerError('network'));
    render(<EditableTournamentArchetype tournament={tournament()} />);
    openDialog();

    fireEvent.change(screen.getByLabelText('Statler deck code or link'), { target: { value: 'pult-5vq' } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

    expect((await screen.findByRole('alert')).textContent).toBe("Couldn't reach Statler. Please try again.");
  });

  it('asks for a code when Submit is pressed with an empty field', async () => {
    render(<EditableTournamentArchetype tournament={tournament()} />);
    openDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

    expect((await screen.findByRole('alert')).textContent).toBe('Enter a Statler deck code or link');
    expect(fetchStatlerList).not.toHaveBeenCalled();
  });

  it('clears the saved code when the picks are changed manually', async () => {
    render(<EditableTournamentArchetype tournament={tournament({ deck: 'dragapult', statler_code: 'pult-5vq' })} />);
    openDialog();
    expect(screen.getByText('pult-5vq')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'pick-manually' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(updateMock).toHaveBeenCalledWith({ deck: 'gardevoir', statler_code: null }));
  });

  it('keeps the code when saving an unchanged linked deck without rewriting the column', async () => {
    render(<EditableTournamentArchetype tournament={tournament({ deck: 'dragapult', statler_code: 'pult-5vq' })} />);
    openDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(updateMock).toHaveBeenCalledWith({ deck: 'dragapult' }));
  });

  it('stores the code locally (not in the cloud) while the tournament is still running', async () => {
    (isAfter as jest.Mock).mockReturnValue(false);
    (fetchStatlerList as jest.Mock).mockResolvedValue({ code: 'pult-5vq', archetypeName: 'Dragapult ex', deck: 'dragapult' });
    render(<EditableTournamentArchetype tournament={tournament({ date_to: '2099-01-01' })} />);
    openDialog();

    fireEvent.change(screen.getByLabelText('Statler deck code or link'), { target: { value: 'pult-5vq' } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() => expect(screen.getByTestId('picks').textContent).toBe('dragapult'));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(setCookie).toHaveBeenCalledWith('buddy-poffin__local-statler-code-for-t1', 'pult-5vq', { expires: 70 }));
    expect(setCookie).toHaveBeenCalledWith('buddy-poffin__local-deck-for-t1', 'dragapult', { expires: 70 });
    expect(fromMock).not.toHaveBeenCalled();
  });

  it('does not offer Statler codes for Pocket tournaments', () => {
    render(<EditableTournamentArchetype tournament={tournament()} tableName="pocket_tournaments" />);
    openDialog();
    expect(screen.queryByLabelText('Statler deck code or link')).toBeNull();
  });
});
