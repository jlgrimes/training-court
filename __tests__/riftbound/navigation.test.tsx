import { act, render, screen, waitFor } from '@testing-library/react';
import { RecoilRoot, useRecoilCallback } from 'recoil';
import { SWRConfig } from 'swr';
import { useRouter } from 'next/navigation';
import type { User } from '@supabase/supabase-js';
import { authLoadingAtom, userAtom, userDataAtom, userDataLoadingAtom, type UserData } from '../../app/recoil/atoms/user';
import RiftboundTournamentsPage from '../../app/riftbound/tournaments/page';
import { createClient } from '../../utils/supabase/client';
import { catalog, history } from '../../app/riftbound/tournaments/data';

jest.mock('next/navigation', () => ({ useRouter: jest.fn() }));
jest.mock('gt-react', () => ({ T: ({ children }: { children: React.ReactNode }) => children }));
jest.mock('../../utils/supabase/client', () => ({ createClient: jest.fn() }));
jest.mock('../../app/riftbound/tournaments/data', () => ({
  catalog: jest.fn(), history: jest.fn(), today: () => '2026-12-19',
}));

const router = { push: jest.fn() };
const rpc = jest.fn();
let session: (userId?: string) => void;

function SessionControl() {
  session = useRecoilCallback(({ set }) => (userId?: string) => {
    set(userAtom, userId ? { id: userId } as User : null);
    set(authLoadingAtom, false);
    set(userDataAtom, userId ? { id: userId, preferred_games: ['riftbound'] } as UserData : null);
    set(userDataLoadingAtom, false);
  });
  return null;
}

function visit() {
  const cache = new Map();
  const tree = (show: boolean) => (
    <RecoilRoot>
      <SWRConfig value={{ provider: () => cache, revalidateOnFocus: false }}>
        <SessionControl />
        {show && <RiftboundTournamentsPage />}
      </SWRConfig>
    </RecoilRoot>
  );
  const view = render(tree(true));
  return (show: boolean) => view.rerender(tree(show));
}

beforeEach(() => {
  jest.resetAllMocks();
  // jsdom does not implement the browser UUID API used by the new event form.
  Object.defineProperty(global.crypto, 'randomUUID', { configurable: true, value: () => 'test-event' });
  (useRouter as jest.Mock).mockReturnValue(router);
  (createClient as jest.Mock).mockReturnValue({ rpc });
  rpc.mockResolvedValue({ data: true, error: null });
  (catalog as jest.Mock).mockResolvedValue({ cards: [], archetypes: {}, admin: true });
  (history as jest.Mock).mockResolvedValue([]);
});

it('can return to the same route after signing in without reusing the signed-out redirect', async () => {
  const showPage = visit();
  expect(router.push).not.toHaveBeenCalled();
  expect(catalog).not.toHaveBeenCalled();
  act(() => session());
  expect(router.push).toHaveBeenCalledWith('/login');
  expect(history).not.toHaveBeenCalled();
  showPage(false);
  router.push.mockClear();
  act(() => session('invited'));
  showPage(true);
  await screen.findByRole('heading', { name: 'Riftbound Tournaments' });
  await screen.findByRole('heading', { name: 'New tournament' });
  expect(history).toHaveBeenCalledWith('invited');
  expect(router.push).not.toHaveBeenCalled();
});

it('waits for restored access and sends a revoked player to preferences without loading data', async () => {
  let finish!: (result: { data: boolean }) => void;
  rpc.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  visit();
  act(() => session('revoked'));
  expect(router.push).not.toHaveBeenCalled();
  expect(catalog).not.toHaveBeenCalled();
  await act(async () => finish({ data: false }));
  await waitFor(() => expect(router.push).toHaveBeenCalledWith('/preferences'));
  expect(history).not.toHaveBeenCalled();
  expect(catalog).not.toHaveBeenCalled();
});
