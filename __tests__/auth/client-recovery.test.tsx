import { act, fireEvent, render, screen } from '@testing-library/react';
import { RecoilRoot, useRecoilValue } from 'recoil';
import { ClientAuthProvider } from '@/app/recoil/providers/ClientAuthProvider';
import { RealtimeProvider } from '@/app/recoil/providers/RealtimeProvider';
import { userDataAtom, sessionAtom } from '@/app/recoil/atoms/user';
import { battleLogsAtom, type BattleLogListRecord } from '@/app/recoil/atoms/battle-logs';
import { AuthRecovery } from '@/components/auth/AuthRecovery';
import { useGameGuard, usePreferredGames } from '@/hooks/useGameGuard';
import { useAuthGuard } from '@/hooks/useAuthGuard';
import { useOwnedLogWriter } from '@/hooks/logs/useOwnedLogWriter';
import Login from '@/app/login/page';

const mockGet = jest.fn();
const mockRead = jest.fn();
const mockUnsubscribe = jest.fn();
const mockPush = jest.fn();
const mockChannel = jest.fn();
let emit: (event: string, value: ReturnType<typeof session> | null) => void;
let deliver: (payload: unknown) => void;
let write: ReturnType<typeof useOwnedLogWriter>;

jest.mock('next/navigation', () => ({
  usePathname: () => '/home',
  useRouter: () => ({ push: mockPush, replace: mockPush }),
}));
jest.mock('../../app/login/LoginPageClient', () => ({ LoginPageClient: () => <p>Login form</p> }));
jest.mock('../../lib/analytics', () => ({ identifyAnalyticsUser: jest.fn() }));
jest.mock('gt-react', () => ({ T: ({ children }: { children: string }) => children }));
jest.mock('../../utils/supabase/client', () => ({
  createClient: () => ({
    auth: {
      getSession: mockGet,
      onAuthStateChange: (fn: typeof emit) => {
        emit = fn;
        return { data: { subscription: { unsubscribe: mockUnsubscribe } } };
      },
    },
    from: () => ({
      select() { return this; },
      eq() { return this; },
      abortSignal() { return this; },
      maybeSingle: mockRead,
    }),
    channel: mockChannel,
    removeChannel: jest.fn(),
  }),
}));

const session = (id: string, token = id) => ({ user: { id }, access_token: token });
const restored = (id: string) => ({ data: { session: session(id) }, error: null });
const profile = (id: string, game = 'pokemon-tcg', language = 'en') =>
  ({ data: { id, preferred_games: [game], app_language: language } });
const stall = () => new Promise(() => {});

function Dashboard() {
  const { user, loading } = useAuthGuard();
  const games = usePreferredGames();
  const data = useRecoilValue(userDataAtom);
  const token = useRecoilValue(sessionAtom);
  const logs = useRecoilValue(battleLogsAtom);
  write = useOwnedLogWriter(user?.id);
  if (!user || loading || games.loading) return null;
  return <div>{[user.id, token, games.preferredGames.join(','), data?.app_language, logs.length].join('/')}</div>;
}

function TcgPage() {
  const { user, loading } = useGameGuard('pokemon-tcg');
  return user && !loading ? <div>TCG widget</div> : null;
}

function mount(page = <Dashboard />) {
  return render(
    <RecoilRoot>
      <ClientAuthProvider>
        <RealtimeProvider>
          <AuthRecovery />
          {page}
        </RealtimeProvider>
      </ClientAuthProvider>
    </RecoilRoot>
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers({ doNotFake: ['queueMicrotask'] });
  mockGet.mockImplementation(stall);
  mockRead.mockResolvedValue(profile('A'));
  mockChannel.mockImplementation(() => ({
    on: (_type: string, _filter: unknown, fn: typeof deliver) => {
      deliver = fn;
      return { subscribe: jest.fn() };
    },
  }));
});

afterEach(() => jest.useRealTimers());

it.each(['login', 'home'])('recovers a stalled %s and ignores the previous attempt', async route => {
  let complete!: (result: unknown) => void;
  mockGet.mockReturnValueOnce(new Promise(resolve => { complete = resolve; }))
    .mockResolvedValueOnce({ data: { session: null } });
  mount(route === 'login' ? <Login searchParams={{}} /> : <Dashboard />);
  const obsolete = emit;
  expect(document.body.textContent).toBe('');
  await act(() => jest.advanceTimersByTimeAsync(10000));
  expect(screen.getByRole('link').getAttribute('href')).toBe('/login?recover=1');
  expect(mockPush).not.toHaveBeenCalled();
  await act(async () => { fireEvent.click(screen.getByText('Try again')); });
  expect(mockUnsubscribe).toHaveBeenCalledTimes(1);
  await act(async () => { complete(restored('A')); obsolete('SIGNED_IN', session('A')); });
  expect(mockRead).not.toHaveBeenCalled();
  expect(screen.queryByRole('alert')).toBeNull();
  if (route === 'login') expect(screen.getByText('Login form')).toBeTruthy();
  else expect(mockPush).toHaveBeenCalledWith('/login');
});

it('accepts an alternate session after rejection and ignores a delayed profile from A', async () => {
  let finish!: (result: unknown) => void;
  mockGet.mockRejectedValueOnce(new Error('offline'));
  mockRead.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }))
    .mockResolvedValueOnce(profile('B', 'pokemon-pocket', 'ja'));
  mount();
  await act(async () => { emit('INITIAL_SESSION', session('A')); });
  await act(async () => {
    emit('SIGNED_IN', session('A'));
  });
  expect(mockRead).toHaveBeenCalledTimes(1);
  await act(async () => { emit('SIGNED_IN', session('B')); });
  await act(async () => { finish(profile('A')); });
  expect(screen.getByText('B/B/pokemon-pocket/ja/0')).toBeTruthy();
  expect(mockChannel).not.toHaveBeenCalled();
});

it('replaces an obsolete read on token rotation and rechecks a resumed tab', async () => {
  let finish!: (result: unknown) => void;
  mockGet.mockResolvedValueOnce(restored('A'));
  mockRead.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }))
    .mockResolvedValueOnce(profile('A', 'pokemon-pocket', 'ja'));
  mount();
  await act(async () => {});
  await act(async () => { emit('TOKEN_REFRESHED', session('A', 'new')); });
  await act(async () => { finish(profile('A')); });
  expect(screen.getByText('A/new/pokemon-pocket/ja/0')).toBeTruthy();
  mockGet.mockResolvedValueOnce({ data: { session: null } });
  await act(async () => { window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); });
  expect(document.body.textContent).toBe('');
  expect(mockPush).toHaveBeenCalledWith('/login');
});

it('isolates cached rows, late imports and realtime when switching to a Pocket-only player', async () => {
  mockGet.mockResolvedValueOnce(restored('A'));
  mount();
  await act(async () => {});
  const oldWriter = write;
  const event = { eventType: 'INSERT', new: { id: 'one', user: 'A' } };
  act(() => deliver(event));
  expect(screen.getByText('A/A/pokemon-tcg/en/1')).toBeTruthy();
  mockRead.mockResolvedValueOnce(profile('B', 'pokemon-pocket', 'fr'));
  await act(async () => { emit('SIGNED_IN', session('B')); });
  act(() => { deliver(event); oldWriter([event.new as BattleLogListRecord]); });
  expect(screen.getByText('B/B/pokemon-pocket/fr/0')).toBeTruthy();
  expect(mockChannel).toHaveBeenCalledTimes(1);
  act(() => emit('SIGNED_OUT', null));
  expect(document.body.textContent).toBe('');
  expect(mockPush).toHaveBeenCalledWith('/login');
});

it('blocks disabled games during redirect', async () => {
  mockGet.mockResolvedValueOnce(restored('A'));
  mockRead.mockResolvedValueOnce(profile('A', 'pokemon-pocket'));
  mount(<TcgPage />);
  await act(async () => {});
  expect(mockPush).toHaveBeenCalledWith('/preferences');
  expect(screen.queryByText('TCG widget')).toBeNull();
  expect(mockChannel).not.toHaveBeenCalled();
});

it('separates stalled and denied reads from a missing row and retries on reconnect', async () => {
  mockGet.mockResolvedValueOnce(restored('A'));
  mockRead.mockImplementationOnce(stall).mockResolvedValueOnce({ error: { code: '42501' } })
    .mockResolvedValueOnce({ data: null });
  mount();
  await act(() => jest.advanceTimersByTimeAsync(12001));
  expect(screen.getByText(/load your profile/)).toBeTruthy();
  await act(async () => { fireEvent.click(screen.getByText('Try again')); });
  expect(screen.getByText(/load your profile/)).toBeTruthy();
  expect(mockPush).not.toHaveBeenCalled();
  await act(async () => { window.dispatchEvent(new Event('online')); });
  expect(screen.getByText('A/A///0')).toBeTruthy();
  expect(mockGet).toHaveBeenCalledTimes(1);
});
