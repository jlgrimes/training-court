import Cookies from 'js-cookie';
import React from 'react';
import '@testing-library/jest-dom';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { trackEvent } from '../../lib/analytics';
import { AddBattleLogInput } from '../../components/battle-logs/BattleLogInput/AddBattleLogInput';
import { BattleLogDeleteButton } from '../../components/battle-logs/BattleLogDisplay/BattleLogEdit/BattleLogDeleteButton';
import { Notes } from '../../components/battle-logs/Notes/Notes';
import { TournamentDeleteDialog } from '../../components/tournaments/TournamentContainer/TournamentDeleteDialog';
import { TournamentEditDialog } from '../../components/tournaments/TournamentContainer/TournamentEditDialog';
import { TournamentNotesDialog } from '../../components/tournaments/TournamentContainer/TournamentNotesDialog';
import TournamentRoundEdit from '../../components/tournaments/AddTournamentRound/TournamentRoundEdit';
import { POCKET_TOURNAMENT_CONFIG, PTCG_TOURNAMENT_CONFIG } from '../../components/tournaments/utils/tournament-game-config';
import { logText } from '../../components/battle-logs/utils/testing-files/identityFixture';

// Every query resolves to mockResult, whatever chain of calls built it.
let mockResult: { data: unknown; error: unknown };
jest.mock('../../utils/supabase/client', () => ({
  createClient: () => {
    const query: any = new Proxy({}, {
      get: (_target, key) => key === 'then'
        ? (resolve: (value: unknown) => void) => resolve(mockResult)
        : () => query,
    });
    return { from: () => query };
  },
}));
jest.mock('../../lib/analytics', () => ({ trackEvent: jest.fn() }));
jest.mock('@vercel/analytics', () => ({ track: jest.fn() }));
jest.mock('recoil', () => ({ useSetRecoilState: () => jest.fn(), atom: (value: unknown) => value }));
jest.mock('gt-react', () => ({ T: ({ children }: any) => children, useGT: () => (text: string) => text }));
const mockToast = jest.fn();
jest.mock('../../components/ui/use-toast', () => ({ useToast: () => ({ toast: mockToast }) }));
jest.mock('../../components/archetype/AddArchetype/AddArchetype', () => ({
  AddArchetype: ({ setArchetype }: any) => <button onClick={() => setArchetype('charizard')}>Pick deck</button>,
}));
jest.mock('../../components/ptcg/deckbuilder/DecklistSelect', () => ({ DecklistSelect: () => null }));
jest.mock('../../components/tournaments/AddTournamentRound/RoundResultInput', () => ({
  RoundResultInput: ({ setResult }: any) => <button onClick={() => setResult(['W'])}>Win</button>,
}));

const sent = () => jest.mocked(trackEvent).mock.calls;
const ok = { data: { id: 'saved' }, error: null };
const failed = { data: null, error: { message: 'private database message' } };
const press = async (name: string | RegExp) => act(async () => { fireEvent.click(screen.getByRole('button', { name })); });

beforeAll(() => {
  // jsdom has no crypto.randomUUID; the round editor uses it for retry-safe insert ids.
  if (!globalThis.crypto.randomUUID) {
    Object.defineProperty(globalThis.crypto, 'randomUUID', { value: () => '00000000-0000-4000-8000-000000000001' });
  }
});
beforeEach(() => {
  mockResult = ok;
  jest.mocked(trackEvent).mockClear();
  // jsdom can't follow the redirects some actions finish with.
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

describe('battle logs', () => {
  const paste = (text: string) => fireEvent.paste(screen.getByPlaceholderText('Paste PTCGL log here'), { clipboardData: { getData: () => text } });
  const renderInput = () => render(<AddBattleLogInput userData={{ id: 'owner', live_screen_name: 'Gregamilenko' } as any} />);

  it('marks subsequent locked imports without sending the deck or extra events', async () => {
    Cookies.remove('ptcg-log-archetype-owner');
    renderInput();
    paste(logText);
    fireEvent.click(screen.getAllByText('Pick deck')[0]);
    await press('Lock this deck');
    expect(JSON.parse(Cookies.get('ptcg-log-archetype-owner')!)).toEqual({ archetype: 'charizard', decklistId: null });
    await press('Confirm');
    paste(logText);
    await press('Confirm');
    expect(sent()).toEqual([
      ['log_import_opened'], ['battle_log_imported', { locked: true }],
      ['log_import_opened'], ['battle_log_imported', { locked: true }],
    ]);
    Cookies.remove('ptcg-log-archetype-owner');
  });

  it('counts an import once it is saved', async () => {
    renderInput();
    paste(logText);
    await press('Confirm');
    expect(sent()).toEqual([['log_import_opened'], ['battle_log_imported']]);
  });

  it('counts a failed save, without the error text', async () => {
    mockResult = failed;
    renderInput();
    paste(logText);
    await press('Confirm');
    expect(sent()).toEqual([['log_import_opened'], ['battle_log_save_failed']]);
  });

  it('counts text that is not a battle log', () => {
    renderInput();
    paste('not a battle log');
    expect(sent()).toEqual([['log_import_opened'], ['battle_log_parse_failed']]);
  });

  it.each([[ok, [['battle_log_deleted']]], [failed, []]])('counts a delete only when it worked', async (result, events) => {
    mockResult = result;
    render(<BattleLogDeleteButton isEditing logId="secret" />);
    fireEvent.click(screen.getByRole('button'));
    await press('Yes, delete');
    expect(sent()).toEqual(events);
  });

  it.each([[ok, [['battle_log_notes_saved']]], [failed, []]])('counts saved notes only when it worked', async (result, events) => {
    mockResult = result;
    render(<Notes logId="secret" serverLoadedNotes={null} />);
    await press('Open notes');
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'private note' } });
    await press('Save');
    expect(sent()).toEqual(events);
  });
});

describe('tournaments', () => {
  const game = { game: 'pokemon-tcg' };

  it.each([[ok, 1], [failed, 0]])('counts an edit only when it saved', async (result, saves) => {
    mockResult = result;
    render(<TournamentEditDialog tournamentId="secret" tournamentName="Private cup" tournamentCategory={null} tournamentPlacement={null}
      tournamentDateRange={{ from: new Date(2026, 11, 1), to: new Date(2026, 11, 1) }} tournamentFormat={null} tournamentDeck={null}
      tournamentDecklistId={null} user={{ id: 'owner' } as import('@supabase/supabase-js').User} updateClientTournament={jest.fn()} config={PTCG_TOURNAMENT_CONFIG} />);
    fireEvent.click(screen.getByRole('button'));
    await press('Save changes');
    expect(sent()).toEqual(Array(saves).fill(['tournament_edited', game]));
  });

  it.each([[ok, [['tournament_deleted', { game: 'pokemon-pocket' }]]], [failed, []]])('counts a delete only when it worked', async (result, events) => {
    mockResult = result;
    render(<TournamentDeleteDialog tournamentId="secret" tournamentName="Private cup" config={POCKET_TOURNAMENT_CONFIG} />);
    fireEvent.click(screen.getByRole('button'));
    await press('Yes, delete');
    expect(sent()).toEqual(events);
  });

  it('counts autosaved notes once per visit', async () => {
    mockResult = { data: { notes: '' }, error: null };
    render(<TournamentNotesDialog tournamentId="secret" tournamentName="Private cup" tournamentNotes={null} config={PTCG_TOURNAMENT_CONFIG} />);
    await press('Open notes');
    for (const value of ['private', 'private note']) {
      fireEvent.change(screen.getByRole('textbox'), { target: { value } });
      await act(async () => { await new Promise((resolve) => setTimeout(resolve, 1300)); });
    }
    await press('Save');
    expect(sent()).toEqual([['tournament_notes_saved', game]]);
  }, 15_000);

  const round = { id: 'round', round_num: 1, result: ['L'], deck: 'gardevoir', turn_orders: ['1'], match_end_reason: null } as any;
  const renderRound = (props: object) => render(<TournamentRoundEdit editing setEditing={jest.fn()} tournamentId="secret" userId="owner"
    editedRoundNumber={1} updateClientRounds={jest.fn()} {...props} />);

  it.each([
    ['a new round', {}, 'Add round', ok, ['tournament_round_added'], 'pokemon-tcg'],
    ['a Pocket round', { roundsTableName: 'pocket_tournament_rounds' }, 'Add round', ok, ['tournament_round_added'], 'pokemon-pocket'],
    ['an edited round', { existingRound: round }, 'Update round', ok, ['tournament_round_edited'], 'pokemon-tcg'],
    ['a round that failed to save', {}, 'Add round', failed, [], 'pokemon-tcg'],
  ])('counts %s', async (_name, props, button, result, events, gameId) => {
    mockResult = result;
    renderRound(props);
    await press('Pick deck');
    await press('Win');
    await press(button);
    await waitFor(() => expect(sent()).toEqual(events.map((event) => [event, { game: gameId }])));
  });

  it('counts a deleted round', async () => {
    renderRound({ existingRound: round, onDeleted: jest.fn() });
    await press('Delete round');
    await press('Yes, delete');
    expect(sent()).toEqual([['tournament_round_deleted', game]]);
  });
});
