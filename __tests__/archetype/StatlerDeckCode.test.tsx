import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { EditableTournamentArchetype } from '@/components/archetype/AddArchetype/AddTournamentArchetype';
import { getCookie, setCookie } from 'typescript-cookie';
import { fetchStatlerList, StatlerError } from '@/lib/statler';

jest.mock('typescript-cookie', () => ({
  getCookie: jest.fn(),
  setCookie: jest.fn(),
  removeCookie: jest.fn(),
}), { virtual: true });

jest.mock('gt-react', () => ({ T: ({ children }: { children: React.ReactNode }) => <>{children}</>, useGT: () => (text: string) => text }));

// Stand-in for the two pokemon comboboxes.
jest.mock('../../components/archetype/AddArchetype/AddArchetype', () => ({
  AddArchetype: ({ archetype, setArchetype, isDisabled }: { archetype: string; setArchetype: (d: string) => void; isDisabled?: boolean }) => (
    <div>
      <div data-testid="picks">{archetype}</div>
      <button role="combobox" aria-expanded="false" disabled={isDisabled}>first-select</button>
      <button disabled={isDisabled} onClick={() => setArchetype('gardevoir')}>pick-manually</button>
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
    (getCookie as jest.Mock).mockReturnValue(undefined);
    (fetchStatlerList as jest.Mock).mockResolvedValue({ code: 'pult-5vq', archetypeName: 'Dragapult ex', deck: 'dragapult' });
    eqMock.mockResolvedValue({ error: null });
    updateMock.mockReturnValue({ eq: eqMock });
    fromMock.mockReturnValue({ update: updateMock });
  });

  it('swaps the inputs for an imported card and saves the validated code with the deck', async () => {
    (fetchStatlerList as jest.Mock).mockResolvedValue({ code: 'pult-5vq', archetypeName: 'Dragapult ex', deck: 'dragapult,dusknoir' });
    render(<EditableTournamentArchetype tournament={tournament()} />);
    openDialog();

    const input = screen.getByLabelText('Statler deck code or link');
    fireEvent.change(input, { target: { value: ' https://statler.gg/lists/pult-5vq ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

    expect(await screen.findByTestId('statler-imported-card')).toBeTruthy();
    expect(fetchStatlerList).toHaveBeenCalledWith(' https://statler.gg/lists/pult-5vq ');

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

    expect(await screen.findByTestId('statler-imported-card')).toBeTruthy();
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

  it('clears the saved code when the picks are changed manually after removing the import', async () => {
    render(<EditableTournamentArchetype tournament={tournament({ deck: 'dragapult', statler_code: 'pult-5vq' })} />);
    openDialog();
    await screen.findByText('Dragapult ex');
    fireEvent.click(screen.getByRole('button', { name: 'Use a different deck' }));

    fireEvent.click(screen.getByRole('button', { name: 'pick-manually' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(updateMock).toHaveBeenCalledWith({ deck: 'gardevoir', statler_code: null }));
  });

  it('keeps the code when saving an unchanged linked deck without rewriting the column', async () => {
    render(<EditableTournamentArchetype tournament={tournament({ deck: 'dragapult', statler_code: 'pult-5vq' })} />);
    openDialog();
    await screen.findByText('Dragapult ex');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(updateMock).toHaveBeenCalledWith({ deck: 'dragapult' }));
  });

  it('saves straight to the database, with no cookie, while the tournament is still running', async () => {
    (fetchStatlerList as jest.Mock).mockResolvedValue({ code: 'pult-5vq', archetypeName: 'Dragapult ex', deck: 'dragapult' });
    render(<EditableTournamentArchetype tournament={tournament({ date_to: '2099-01-01' })} />);
    openDialog();

    fireEvent.change(screen.getByLabelText('Statler deck code or link'), { target: { value: 'pult-5vq' } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    await screen.findByTestId('statler-imported-card');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(updateMock).toHaveBeenCalledWith({ deck: 'dragapult', statler_code: 'pult-5vq' }));
    expect(setCookie).not.toHaveBeenCalled();
  });

  it('does not offer Statler codes for Pocket tournaments', () => {
    render(<EditableTournamentArchetype tournament={tournament()} tableName="pocket_tournaments" />);
    openDialog();
    expect(screen.queryByLabelText('Statler deck code or link')).toBeNull();
  });

  describe('imported card', () => {
    it('shows the card with the code (no label) and disabled, prefilled pickers when the tournament has a saved code', async () => {
      render(<EditableTournamentArchetype tournament={tournament({ deck: 'dragapult,dusknoir', statler_code: 'pult-5vq' })} />);
      openDialog();

      const card = screen.getByTestId('statler-imported-card');
      expect(card.textContent).not.toContain('Imported from Statler');
      expect(screen.getByTestId('statler-code').textContent).toBe('pult-5vq');
      expect(card.querySelectorAll('img').length).toBe(2);
      expect(screen.queryByLabelText('Statler deck code or link')).toBeNull();
      expect(screen.getByTestId('picks').textContent).toBe('dragapult,dusknoir');
      expect((screen.getByRole('combobox') as HTMLButtonElement).disabled).toBe(true);
      expect((screen.getByRole('button', { name: 'pick-manually' }) as HTMLButtonElement).disabled).toBe(true);

      // name is refetched for a saved code; the code is shown until it arrives
      expect(await screen.findByText('Dragapult ex')).toBeTruthy();
      expect(fetchStatlerList).toHaveBeenCalledWith('pult-5vq');
    });

    it('still shows the code (and no name) if the name refetch fails', async () => {
      (fetchStatlerList as jest.Mock).mockRejectedValue(new StatlerError('network'));
      render(<EditableTournamentArchetype tournament={tournament({ deck: 'dragapult', statler_code: 'pult-5vq' })} />);
      openDialog();

      await waitFor(() => expect(fetchStatlerList).toHaveBeenCalled());
      expect(screen.getByTestId('statler-code').textContent).toBe('pult-5vq');
      expect(screen.getByTestId('statler-imported-card').textContent).not.toContain('Dragapult');
    });

    it('links to the list on statler.gg in a new tab', async () => {
      render(<EditableTournamentArchetype tournament={tournament({ deck: 'dragapult', statler_code: 'pult-5vq' })} />);
      openDialog();

      await screen.findByText('Dragapult ex');
      const link = screen.getByRole('link', { name: /View on Statler/ });
      expect(link.getAttribute('href')).toBe('https://statler.gg/lists/pult-5vq');
      expect(link.getAttribute('target')).toBe('_blank');
      expect(link.getAttribute('rel')).toBe('noopener noreferrer');
    });

    it('uses the name from the submit response without refetching', async () => {
      render(<EditableTournamentArchetype tournament={tournament()} />);
      openDialog();
      fireEvent.change(screen.getByLabelText('Statler deck code or link'), { target: { value: 'pult-5vq' } });
      fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

      expect(await screen.findByText('Dragapult ex')).toBeTruthy();
      expect(fetchStatlerList).toHaveBeenCalledTimes(1);
    });

    it('the X button brings the code input back, re-enables the pickers and saving nulls statler_code', async () => {
      render(<EditableTournamentArchetype tournament={tournament({ deck: 'dragapult', statler_code: 'pult-5vq' })} />);
      openDialog();
      await screen.findByText('Dragapult ex');

      fireEvent.click(screen.getByRole('button', { name: 'Use a different deck' }));

      expect(screen.queryByTestId('statler-imported-card')).toBeNull();
      expect(screen.getByLabelText('Statler deck code or link')).toBeTruthy();
      expect(screen.getByTestId('picks').textContent).toBe('dragapult');
      expect((screen.getByRole('combobox') as HTMLButtonElement).disabled).toBe(false);

      fireEvent.click(screen.getByRole('button', { name: 'Save' }));
      await waitFor(() => expect(updateMock).toHaveBeenCalledWith({ deck: 'dragapult', statler_code: null }));
    });

    it('discards an abandoned removal: reopening the dialog shows the saved import again', async () => {
      render(<EditableTournamentArchetype tournament={tournament({ deck: 'dragapult', statler_code: 'pult-5vq' })} />);
      openDialog();
      await screen.findByText('Dragapult ex');
      fireEvent.click(screen.getByRole('button', { name: 'Use a different deck' }));
      expect(screen.queryByTestId('statler-imported-card')).toBeNull();

      fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
      await waitFor(() => expect(screen.queryByLabelText('Statler deck code or link')).toBeNull());
      openDialog();

      expect(screen.getByTestId('statler-imported-card')).toBeTruthy();
    });

    it('never shows the card for Pocket tournaments, even with a stray code', () => {
      render(<EditableTournamentArchetype tournament={tournament({ deck: 'dragapult', statler_code: 'pult-5vq' })} tableName="pocket_tournaments" />);
      openDialog();
      expect(screen.queryByTestId('statler-imported-card')).toBeNull();
      expect(screen.getByTestId('picks')).toBeTruthy();
    });
  });

  it('the X button is an icon button labelled and titled for screen readers', async () => {
    render(<EditableTournamentArchetype tournament={tournament({ deck: 'dragapult', statler_code: 'pult-5vq' })} />);
    openDialog();
    await screen.findByText('Dragapult ex');
    const x = screen.getByRole('button', { name: 'Use a different deck' });
    expect(x.getAttribute('title')).toBe('Use a different deck');
    expect(x.textContent).toBe('');
    expect(x.querySelector('svg')).toBeTruthy();
  });

  it('leaves the pickers enabled when no Statler deck is set', async () => {
    render(<EditableTournamentArchetype tournament={tournament({ deck: 'honchkrow' })} />);
    openDialog();
    expect((screen.getByRole('combobox') as HTMLButtonElement).disabled).toBe(false);
  });

  describe('focus', () => {
    it('with a Statler deck set, initial focus avoids the disabled select and the code input', async () => {
      render(<EditableTournamentArchetype tournament={tournament({ deck: 'dragapult', statler_code: 'pult-5vq' })} />);
      openDialog();
      await screen.findByText('Dragapult ex');

      expect(document.activeElement).not.toBe(screen.getByRole('combobox'));
      expect(document.activeElement?.getAttribute('role')).toBe('dialog');
    });

    it('without a Statler deck, initial focus lands on the first enabled select', async () => {
      render(<EditableTournamentArchetype tournament={tournament({ deck: 'honchkrow' })} />);
      openDialog();

      await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('combobox')));
    });

    it('does not focus the Statler input when the dialog opens', async () => {
      render(<EditableTournamentArchetype tournament={tournament({ deck: 'honchkrow' })} />);
      openDialog();

      const input = screen.getByLabelText('Statler deck code or link');
      await waitFor(() => expect(document.activeElement).not.toBe(input));
      expect(document.activeElement?.tagName).not.toBe('INPUT');
    });
  });
});
