/**
 * Duplicate and undeletable tournament rounds (feedback 906, 910, 936, 943, 967, 995, 1005, 1013, 1026, 1041, 1044).
 */
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { SWRConfig } from 'swr';
import { RecoilRoot } from 'recoil';
import { TournamentPageClient } from '../../components/tournaments/TournamentContainer/TournamentPageClient';
import TournamentRoundEdit from '../../components/tournaments/AddTournamentRound/TournamentRoundEdit';
import { userAtom } from '../../app/recoil/atoms/user';
import { Database } from '../../database.types';
import { ROUND_COPY_COLUMNS } from '../../lib/tournament-round-duplicates';

type Round = Database['public']['Tables']['tournament rounds']['Row'];
type Tournament = Database['public']['Tables']['tournaments']['Row'];

jest.mock('gt-react', () => {
  const fill = (text: string, vars: Record<string, unknown> = {}) => text.replace(/\{(\w+)\}/g, (_, key) => String(vars[key] ?? ''));
  return {
    T: ({ children }: { children: React.ReactNode }) => <>{children}</>,
    useGT: () => fill,
  };
});
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn() }) }));

const toastMock = jest.fn();
jest.mock('../../components/ui/use-toast', () => ({ useToast: () => ({ toast: toastMock }) }));

// Supabase: each call to from() records its chain and resolves with the next queued response.
type Call = { table: string; ops: [string, unknown[]][] };
const calls: Call[] = [];
const responses: { data: unknown; error: unknown }[] = [];
jest.mock('../../utils/supabase/client', () => ({
  createClient: () => ({
    from: (table: string) => {
      const call: Call = { table, ops: [] };
      calls.push(call);
      const chain: any = new Proxy({}, {
        get: (_target, prop: string) => {
          if (prop === 'then') {
            const response = responses.shift() ?? { data: null, error: null };
            return (resolve: (value: unknown) => void) => resolve(response);
          }
          return (...args: unknown[]) => { call.ops.push([prop, args]); return chain; };
        },
      });
      return chain;
    },
  }),
}));

// Page chrome that is not under test.
jest.mock('../../components/archetype/sprites/sprites.utils', () => ({ fetchLimitlessSprites: async () => [] }));
jest.mock('../../components/archetype/AddArchetype/AddTournamentArchetype', () => ({ EditableTournamentArchetype: () => null }));
jest.mock('../../components/tournaments/TournamentContainer/TournamentEditDialog', () => ({ TournamentEditDialog: () => null }));
jest.mock('../../components/tournaments/TournamentContainer/TournamentNotesDialog', () => ({ TournamentNotesDialog: () => null }));
jest.mock('../../components/tournaments/TournamentContainer/TournamentDeleteDialog', () => ({ TournamentDeleteDialog: () => null }));
jest.mock('../../components/hats/HatEditDialog', () => ({ HatEditDialog: () => null }));
jest.mock('../../components/archetype/sprites/Sprite', () => ({ Sprite: ({ name }: { name: string | null }) => <span>{name}</span> }));
jest.mock('../../components/archetype/AddArchetype/AddArchetype', () => ({
  AddArchetype: ({ setArchetype }: { setArchetype: (deck: string) => void }) => (
    <button type="button" onClick={() => setArchetype('lugia')}>pick lugia</button>
  ),
}));
jest.mock('../../components/tournaments/AddTournamentRound/RoundResultInput', () => ({
  RoundResultInput: ({ setResult }: { setResult: (result: string[]) => void }) => (
    <button type="button" onClick={() => setResult(['W'])}>won</button>
  ),
}));

// Stand-ins for the list and the add form: they call the container's real callbacks.
jest.mock('../../components/tournaments/TournamentRoundList', () => ({
  __esModule: true,
  default: ({ rounds, removeClientRound }: { rounds: Round[]; removeClientRound?: (id: string) => void }) => (
    <ul>
      {rounds.map(round => (
        <li key={round.id} data-testid="round">
          {round.round_num}
          {removeClientRound && <button onClick={() => removeClientRound(round.id)}>delete {round.round_num}</button>}
        </li>
      ))}
    </ul>
  ),
}));
jest.mock('../../components/tournaments/AddTournamentRound/AddTournamentRound', () => ({
  __esModule: true,
  default: ({ editedRoundNumber, updateClientRounds }: { editedRoundNumber: number; updateClientRounds: (round: Round) => void }) => (
    <button onClick={() => updateClientRounds(round(editedRoundNumber))}>Add round {editedRoundNumber}</button>
  ),
}));

const OWNER = { id: 'user-1' } as any;
const tournament: Tournament = {
  id: '74f0efbb-35ca-482c-a2ad-6cfe402dbec9', category: null, created_at: '2026-10-31T00:00:00.000Z', date_from: '2026-10-31',
  date_to: '2026-10-31', deck: null, decklist_id: null, format: null, hat_type: null, name: 'League Cup', notes: null,
  placement: null, user: OWNER.id,
} as Tournament;
const round = (n: number, extra: Partial<Round> = {}): Round => ({
  id: `round-${n}`, created_at: '2026-10-31T13:00:00.000Z', deck: 'lugia', match_end_reason: null, result: ['W'],
  round_num: n, tournament: tournament.id, turn_orders: null, user: OWNER.id, ...extra,
});

beforeAll(() => {
  // jsdom has no crypto.randomUUID; the round editor uses it for retry-safe insert ids.
  if (!globalThis.crypto.randomUUID) {
    Object.defineProperty(globalThis.crypto, 'randomUUID', { value: () => '00000000-0000-4000-8000-000000000001' });
  }
});

beforeEach(() => {
  calls.length = 0;
  responses.length = 0;
  toastMock.mockReset();
  window.scrollTo = jest.fn();
});

describe('tournament page keeps one round list across remounts', () => {
  // The server payload a remount reuses (back button / Next router cache) predates the edit.
  const staleServerRounds = [round(1), round(2)];
  const cache = new Map();
  const renderPage = () => render(
    <SWRConfig value={{ provider: () => cache }}>
      <RecoilRoot initializeState={({ set }) => set(userAtom, OWNER)}>
        <TournamentPageClient tournamentId={tournament.id} initialTournament={tournament} initialRounds={staleServerRounds} />
      </RecoilRoot>
    </SWRConfig>
  );
  const shownRounds = () => screen.getAllByTestId('round').map(item => item.textContent?.match(/^\d+/)?.[0]);

  it('a round added before navigating away is still listed, so the next round is not offered twice', async () => {
    const first = renderPage();
    fireEvent.click(await screen.findByText('Add round 3'));
    expect(shownRounds()).toEqual(['1', '2', '3']);
    first.unmount();

    renderPage();
    expect(await screen.findByText('Add round 4')).toBeTruthy();
    expect(shownRounds()).toEqual(['1', '2', '3']);
  });

  it('a deleted round stays deleted after a remount', async () => {
    cache.clear();
    const first = renderPage();
    fireEvent.click(await screen.findByText('delete 2'));
    expect(shownRounds()).toEqual(['1']);
    first.unmount();

    renderPage();
    await screen.findByText('Add round 2');
    expect(shownRounds()).toEqual(['1']);
  });
});

describe('TournamentRoundEdit', () => {
  const baseProps = { editing: true, setEditing: jest.fn(), tournamentId: tournament.id, userId: OWNER.id, updateClientRounds: jest.fn() };

  it('deletes an existing round after confirmation (feedback 906, 995, 1013, 1041)', async () => {
    const onDeleted = jest.fn();
    render(<TournamentRoundEdit {...baseProps} editedRoundNumber={5} existingRound={round(5, { id: 'dupe-5' })} onDeleted={onDeleted} />);

    fireEvent.click(screen.getByRole('button', { name: 'Delete round' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Delete round 5?')).toBeTruthy();
    expect(calls).toHaveLength(0);
    await act(async () => { fireEvent.click(within(dialog).getByRole('button', { name: 'Yes, delete' })); });

    await waitFor(() => expect(onDeleted).toHaveBeenCalledWith('dupe-5'));
    expect(calls).toEqual([
      { table: 'tournament rounds', ops: [['select', [ROUND_COPY_COLUMNS]], ['eq', ['tournament', tournament.id]], ['eq', ['round_num', 5]], ['returns', []]] },
      { table: 'tournament rounds', ops: [['delete', []], ['in', ['id', ['dupe-5']]], ['eq', ['tournament', tournament.id]]] },
    ]);
    expect(baseProps.setEditing).toHaveBeenCalledWith(false);
  });

  it('keeps the round and explains when the delete fails', async () => {
    const onDeleted = jest.fn();
    responses.push({ data: [round(5)], error: null });
    responses.push({ data: null, error: { message: 'permission denied' } });
    render(<TournamentRoundEdit {...baseProps} editedRoundNumber={5} existingRound={round(5)} onDeleted={onDeleted} />);

    fireEvent.click(screen.getByRole('button', { name: 'Delete round' }));
    await act(async () => { fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Yes, delete' })); });

    await waitFor(() => expect(toastMock).toHaveBeenCalledWith(expect.objectContaining({ variant: 'destructive', description: 'permission denied' })));
    expect(onDeleted).not.toHaveBeenCalled();
  });

  it('offers no delete while adding a new round or for read-only viewers', () => {
    const { rerender } = render(<TournamentRoundEdit {...baseProps} editedRoundNumber={3} onDeleted={jest.fn()} />);
    expect(screen.queryByRole('button', { name: 'Delete round' })).toBeNull();
    rerender(<TournamentRoundEdit {...baseProps} editedRoundNumber={3} existingRound={round(3)} />);
    expect(screen.queryByRole('button', { name: 'Delete round' })).toBeNull();
  });

  it('a round number saved elsewhere first (unique index, 23505) refreshes the list instead of adding a copy', async () => {
    const replaceClientRounds = jest.fn();
    const fresh = [round(1), round(2), round(3, { id: 'from-phone' })];
    responses.push({ data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint' } });
    responses.push({ data: fresh, error: null });
    render(<TournamentRoundEdit {...baseProps} editedRoundNumber={3} replaceClientRounds={replaceClientRounds} />);

    fireEvent.click(screen.getByText('pick lugia'));
    fireEvent.click(screen.getByText('won'));
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Add round' })); });

    await waitFor(() => expect(replaceClientRounds).toHaveBeenCalledWith(fresh));
    expect(calls[0].ops[0]).toEqual(['insert', [expect.objectContaining({ round_num: 3, tournament: tournament.id })]]);
    expect(calls[1].ops.map(([op]) => op)).toEqual(['select', 'eq', 'order', 'returns']);
    expect(toastMock).toHaveBeenCalledWith(expect.objectContaining({ title: 'Round already saved' }));
    expect(baseProps.updateClientRounds).not.toHaveBeenCalled();
  });
});

describe('exact copies of a round saved twice', () => {
  // A real production tournament (ids and times anonymized): rounds 1, 2 and 4 were saved again
  // about 4.5 minutes later; round 3 was saved again with a more specific opponent deck; round 5 is a bye.
  const at = (seconds: number) => new Date(Date.UTC(2026, 10, 14, 15, 0, seconds)).toISOString();
  const saved = (id: string, n: number, result: string[], deck: string | null, turns: string[], seconds: number, reason: string | null = null) =>
    round(n, { id, result, deck, turn_orders: turns, created_at: at(seconds), match_end_reason: reason });
  const prodPattern = [
    saved('r1', 1, ['W', 'W'], 'zoroark', ['2', '2'], 0),
    saved('r1-copy', 1, ['W', 'W'], 'zoroark', ['2', '2'], 273),
    saved('r2', 2, ['L', 'W', 'W'], 'lopunny-mega,dudunsparce', ['2', '1', '2'], 74),
    saved('r2-copy', 2, ['L', 'W', 'W'], 'lopunny-mega,dudunsparce', ['2', '1', '2'], 345),
    saved('r3', 3, ['L', 'W', 'W'], 'raging-bolt,ogerpon', ['2', '1', '2'], 163),
    saved('r3-other-deck', 3, ['L', 'W', 'W'], 'raging-bolt,ogerpon-wellspring', ['2', '1', '2'], 370),
    saved('r4', 4, ['L', 'W', 'L'], 'slowbro,kangaskhan-mega', ['2', '1', '2'], 223),
    saved('r4-copy', 4, ['L', 'W', 'L'], 'slowbro,kangaskhan-mega', ['2', '1', '2'], 392),
    saved('r5', 5, [], null, [], 468, 'Bye'),
  ];
  const renderPage = () => render(
    <SWRConfig value={{ provider: () => new Map() }}>
      <RecoilRoot initializeState={({ set }) => set(userAtom, OWNER)}>
        <TournamentPageClient tournamentId={tournament.id} initialTournament={tournament} initialRounds={prodPattern} />
      </RecoilRoot>
    </SWRConfig>
  );
  const shownRounds = () => screen.getAllByTestId('round').map(item => item.textContent?.match(/^\d+/)?.[0]);
  const editProps = { editing: true, setEditing: jest.fn(), tournamentId: tournament.id, userId: OWNER.id, updateClientRounds: jest.fn() };

  it('the page lists each round once and the record counts it once; the same-number round with another deck stays', async () => {
    renderPage();
    expect(await screen.findByText('Add round 6')).toBeTruthy();
    expect(shownRounds()).toEqual(['1', '2', '3', '3', '4', '5']);
    expect(screen.getByText('4-1-1')).toBeTruthy(); // 6-2-1 with the copies
    expect(calls).toHaveLength(0);
  });

  it('a deleted round does not come back as its hidden copy', async () => {
    renderPage();
    fireEvent.click(await screen.findByText('delete 1'));
    expect(shownRounds()).toEqual(['2', '3', '3', '4', '5']);
    expect(screen.getByText('3-1-1')).toBeTruthy();
  });

  it('deleting a round deletes its hidden copies too', async () => {
    const onDeleted = jest.fn();
    responses.push({ data: prodPattern.filter(r => r.round_num === 1), error: null });
    render(<TournamentRoundEdit {...editProps} editedRoundNumber={1} existingRound={prodPattern[0]} onDeleted={onDeleted} />);

    fireEvent.click(screen.getByRole('button', { name: 'Delete round' }));
    await act(async () => { fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Yes, delete' })); });

    await waitFor(() => expect(onDeleted).toHaveBeenCalledWith('r1'));
    expect(calls[1].ops).toEqual([['delete', []], ['in', ['id', ['r1', 'r1-copy']]], ['eq', ['tournament', tournament.id]]]);
  });

  it('editing a round updates its hidden copies too, so none reappears with the old result', async () => {
    const updateClientRounds = jest.fn();
    responses.push({ data: prodPattern.filter(r => r.round_num === 1), error: null });
    responses.push({ data: [{ ...prodPattern[1], result: ['W'] }, { ...prodPattern[0], result: ['W'] }], error: null });
    render(<TournamentRoundEdit {...editProps} updateClientRounds={updateClientRounds} editedRoundNumber={1} existingRound={prodPattern[0]} />);

    fireEvent.click(screen.getByText('won'));
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Update round' })); });

    await waitFor(() => expect(updateClientRounds).toHaveBeenCalledWith(expect.objectContaining({ id: 'r1', result: ['W'] })));
    expect(calls[1].ops).toEqual([
      ['update', [{ result: ['W'], deck: 'zoroark', match_end_reason: null, turn_orders: ['2', '2'] }]],
      ['in', ['id', ['r1', 'r1-copy']]],
      ['eq', ['tournament', tournament.id]],
      ['select', []],
      ['returns', []],
    ]);
  });

  it('a round with a different deck under the same number is edited on its own', async () => {
    responses.push({ data: prodPattern.filter(r => r.round_num === 3), error: null });
    responses.push({ data: [{ ...prodPattern[5], result: ['W'] }], error: null });
    render(<TournamentRoundEdit {...editProps} editedRoundNumber={3} existingRound={prodPattern[5]} />);

    fireEvent.click(screen.getByText('won'));
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Update round' })); });

    await waitFor(() => expect(editProps.updateClientRounds).toHaveBeenCalled());
    expect(calls[1].ops[1]).toEqual(['in', ['id', ['r3-other-deck']]]);
  });
});
