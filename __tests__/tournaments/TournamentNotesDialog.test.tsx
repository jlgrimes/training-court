import { act, fireEvent, render, screen } from '@testing-library/react';
import { TournamentNotesDialog } from '../../components/tournaments/TournamentContainer/TournamentNotesDialog';
import { PTCG_TOURNAMENT_CONFIG } from '../../components/tournaments/utils/tournament-game-config';

const mockWrite = jest.fn();
const mockToast = jest.fn();
jest.mock('../../utils/supabase/client', () => ({
  createClient: () => ({ from: () => ({
    select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { notes: '' } }) }) }),
    update: mockWrite,
  }) }),
}));
jest.mock('../../lib/analytics', () => ({ trackEvent: jest.fn() }));
jest.mock('../../components/ui/use-toast', () => ({ useToast: () => ({ toast: mockToast }) }));

const press = async (name: string) => act(async () => { fireEvent.click(screen.getByRole('button', { name })); });
const edit = (value: string) => fireEvent.change(screen.getByRole('textbox'), { target: { value } });
const advance = async (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });
let finish: (value: { error: Error | null }) => void;

beforeEach(async () => {
  jest.useFakeTimers();
  mockWrite.mockReset().mockReturnValue({ eq: async () => ({ error: null }) })
    .mockReturnValueOnce({ eq: () => new Promise(resolve => { finish = resolve; }) });
  render(<TournamentNotesDialog tournamentId="cup" tournamentName="Cup" tournamentNotes={null} config={PTCG_TOURNAMENT_CONFIG} />);
  await press('Open notes');
  edit('first');
  await advance(1100);
  await press('Save');
});
afterEach(() => { jest.useRealTimers(); });

it('does not duplicate a slow manual save when its autosave timer comes due', async () => {
  await advance(200);
  expect(mockWrite).toHaveBeenCalledTimes(1);
  await act(async () => finish({ error: null }));
  expect(screen.queryByRole('textbox')).toBeNull();
});

it('keeps newer edits open and saves them after the older write finishes', async () => {
  edit('second');
  await advance(1300);
  expect(mockWrite).toHaveBeenCalledTimes(1);
  await act(async () => finish({ error: null }));
  expect(screen.getByText('Unsaved changes')).toBeTruthy();
  await advance(1200);
  expect(mockWrite.mock.calls).toEqual([[{ notes: 'first' }], [{ notes: 'second' }]]);
});

it('allows retry after failure without writing again on reopen', async () => {
  await act(async () => finish({ error: new Error('offline') }));
  expect(screen.getByText('Unsaved changes')).toBeTruthy();
  await press('Save');
  await press('Open notes');
  await advance(1500);
  expect(mockWrite).toHaveBeenCalledTimes(2);
});

it('restores the pending autosave once after a manual failure', async () => {
  mockWrite.mockReturnValueOnce({ eq: async () => ({ error: new Error('offline') }) });
  await act(async () => finish({ error: new Error('offline') }));
  await advance(1200);
  await advance(2400);
  expect(mockWrite).toHaveBeenCalledTimes(2);
  expect(screen.getByText('Unsaved changes')).toBeTruthy();
});

it('ignores a previous visit finishing after reopening', async () => {
  fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Escape' });
  await press('Open notes');
  edit('new visit');
  await act(async () => finish({ error: null }));
  expect(screen.getByText('Unsaved changes')).toBeTruthy();
  await advance(1200);
  expect(mockWrite).toHaveBeenLastCalledWith({ notes: 'new visit' });
});
