/**
 * Updates are quiet: no banner, just an "Update now" row in Profile once expo-updates reports a
 * downloaded update. Tapping it restarts into the update.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { UpdateChecker, UpdateNowRow } from '@/features/app-update';
import { takeUpdateRestart } from '@/lib/update-restart';

const mockState: { isUpdatePending: boolean; downloadedUpdate?: unknown; isRestarting: boolean } = { isUpdatePending: false, isRestarting: false };
const mockReload = jest.fn(async () => undefined);

jest.mock('expo-updates', () => ({
  isEnabled: true,
  UpdateInfoType: { NEW: 'new', ROLLBACK: 'rollback' },
  useUpdates: () => mockState,
  reloadAsync: () => mockReload(),
  checkForUpdateAsync: jest.fn(async () => ({ isAvailable: false })),
  fetchUpdateAsync: jest.fn(async () => ({ isNew: false })),
}));

const mount = () => render(<><UpdateChecker /><UpdateNowRow /></>);

beforeEach(() => {
  mockState.isUpdatePending = false;
  mockState.downloadedUpdate = undefined;
  mockReload.mockClear();
});

describe('app update', () => {
  it('stays hidden until an update has downloaded', async () => {
    await mount();
    expect(screen.queryByText('Update now')).toBeNull();
  });

  it('offers a restart into the downloaded update', async () => {
    mockState.isUpdatePending = true;
    mockState.downloadedUpdate = { type: 'new', updateId: 'u1', createdAt: new Date(), manifest: {} };
    await mount();
    expect(screen.getByText('Update now')).toBeTruthy();
    expect(screen.getByText('Restarts the app')).toBeTruthy();
    // The marker has to be saved before the reload, or the restart counts as another open.
    let marked = false;
    mockReload.mockImplementationOnce(async () => { marked = await takeUpdateRestart(); return undefined; });
    await fireEvent.press(screen.getByText('Update now'));
    await waitFor(() => expect(mockReload).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(marked).toBe(true));
  });

  it('a restart that fails leaves no marker behind', async () => {
    mockState.isUpdatePending = true;
    mockState.downloadedUpdate = { type: 'new', updateId: 'u1', createdAt: new Date(), manifest: {} };
    mockReload.mockRejectedValueOnce(new Error('could not reload'));
    await mount();
    await fireEvent.press(screen.getByText('Update now'));
    await waitFor(() => expect(mockReload).toHaveBeenCalledTimes(1));
    await waitFor(async () => expect(await AsyncStorage.getItem('tc.update-restart.v1')).toBeNull());
  });
});
