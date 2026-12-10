import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { RecoilRoot } from 'recoil';
import { SWRConfig } from 'swr';
import { userAtom } from '@/app/recoil/atoms/user';
import { LogPageClient } from '@/components/battle-logs/BattleLogDisplay/LogPageClient';
import { battleLogConcessionReported } from '@/components/battle-logs/utils/testing-files/battleLogConcessionReported';
import type { Database } from '@/database.types';
import { createClient } from '@/utils/supabase/client';

jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('gt-react', () => ({
  T: ({ children }: { children: React.ReactNode }) => children,
  useGT: () => (text: string) => text,
}));
jest.mock('../../utils/supabase/client', () => ({ createClient: jest.fn() }));
jest.mock('../../components/archetype/sprites/Sprite', () => ({ Sprite: () => null }));
jest.mock('../../components/battle-logs/Notes/Notes', () => ({ Notes: () => null }));
jest.mock('../../components/battle-logs/Replay/BattleLogReplayViewer', () => ({ BattleLogReplayViewer: () => null }));
jest.mock('../../components/battle-logs/BattleLogDisplay/BattleLogCarousel', () => ({ BattleLogCarousel: () => null }));

const mockToast = jest.fn();
jest.mock('../../components/ui/use-toast', () => ({ useToast: () => ({ toast: mockToast }) }));

const log: Database['public']['Tables']['logs']['Row'] = {
  id: 'log-1',
  user: 'owner',
  log: `${battleLogConcessionReported}\n\n`,
  created_at: '2026-12-07T00:00:00Z',
  archetype: null,
  opp_archetype: null,
  decklist_id: null,
  notes: null,
  result: 'W',
  turn_order: null,
  format: 'Standard',
};

function renderLog(userId: string) {
  render(
    <RecoilRoot initializeState={({ set }) => {
      set(userAtom, { id: userId, app_metadata: {}, user_metadata: {}, aud: '', created_at: '' });
    }}>
      <SWRConfig value={{ provider: () => new Map() }}>
        <LogPageClient logId={log.id} initialLog={log} />
      </SWRConfig>
    </RecoilRoot>
  );
}

beforeEach(() => {
  jest.clearAllMocks();
});

it('copies the exact saved text, including whitespace and lines omitted by the parser', async () => {
  const writeText = jest.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  renderLog('viewer');

  expect(screen.queryByRole('button', { name: 'Delete match' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Copy original log' }));

  expect(writeText).toHaveBeenCalledWith(log.log);
  await waitFor(() => expect(mockToast).toHaveBeenCalledWith({ title: 'Original log copied.' }));
});

it('requires confirmation and treats a zero-row deletion as a failure', async () => {
  const maybeSingle = jest.fn().mockResolvedValue({ data: null, error: null });
  const select = jest.fn().mockReturnValue({ maybeSingle });
  const byUser = jest.fn().mockReturnValue({ select });
  const byId = jest.fn().mockReturnValue({ eq: byUser });
  const remove = jest.fn().mockReturnValue({ eq: byId });
  const from = jest.fn().mockReturnValue({ delete: remove });
  (createClient as jest.Mock).mockReturnValue({ from });
  renderLog('owner');

  const trigger = screen.getByRole('button', { name: 'Delete match' });
  fireEvent.click(trigger);
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));
  expect(remove).not.toHaveBeenCalled();

  fireEvent.click(trigger);
  const dialog = screen.getByRole('dialog', { name: 'Delete match' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Delete match' }));

  await waitFor(() => expect(mockToast).toHaveBeenCalledWith({
    variant: 'destructive',
    title: 'Could not delete the match.',
  }));
  expect(from).toHaveBeenCalledWith('logs');
  expect(byId).toHaveBeenCalledWith('id', 'log-1');
  expect(byUser).toHaveBeenCalledWith('user', 'owner');
  expect(select).toHaveBeenCalledWith('id');
  expect(screen.getByRole('dialog', { name: 'Delete match' })).toBe(dialog);
});
