/**
 * "Update ready" prompt: shows once expo-updates reports a downloaded update, restarts into it,
 * and Later hides it for that update.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { UpdatePrompt } from '@/features/update-prompt';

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

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };
const mount = () => render(<SafeAreaProvider initialMetrics={metrics}><UpdatePrompt /></SafeAreaProvider>);

beforeEach(() => {
  mockState.isUpdatePending = false;
  mockState.downloadedUpdate = undefined;
  mockReload.mockClear();
});

describe('update prompt', () => {
  it('stays hidden until an update has downloaded', async () => {
    await mount();
    expect(screen.queryByText('Update ready')).toBeNull();
  });

  it('offers a restart into the downloaded update', async () => {
    mockState.isUpdatePending = true;
    mockState.downloadedUpdate = { type: 'new', updateId: 'u1', createdAt: new Date(), manifest: {} };
    await mount();
    expect(screen.getByText('Update ready')).toBeTruthy();
    expect(screen.getByText('Restart to get the latest version.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Restart'));
    expect(mockReload).toHaveBeenCalledTimes(1);
  });

  it('Later hides it for that update, and a newer update shows it again', async () => {
    mockState.isUpdatePending = true;
    mockState.downloadedUpdate = { type: 'new', updateId: 'u1', createdAt: new Date(), manifest: {} };
    const view = await mount();
    await fireEvent.press(screen.getByLabelText('Later'));
    expect(screen.queryByText('Update ready')).toBeNull();
    expect(mockReload).not.toHaveBeenCalled();
    mockState.downloadedUpdate = { type: 'new', updateId: 'u2', createdAt: new Date(), manifest: {} };
    await view.rerender(<SafeAreaProvider initialMetrics={metrics}><UpdatePrompt /></SafeAreaProvider>);
    expect(screen.getByText('Update ready')).toBeTruthy();
  });
});
