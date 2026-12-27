import { Asset } from 'expo-media-library';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { requestPermissionsAsync, saveToLibraryAsync } from 'expo-media-library/legacy';
import * as Sharing from 'expo-sharing';
import { Alert, Platform, Share } from 'react-native';

import { demoSource } from '@/data/demo-source';
import { TournamentShareCard } from '@/features/tournaments/share-card';
import { TournamentPreview } from '@/features/tournaments/tournament-preview';

jest.mock('expo-media-library/legacy', () => ({ requestPermissionsAsync: jest.fn(), saveToLibraryAsync: jest.fn() }));
jest.mock('expo-media-library', () => ({ Asset: { create: jest.fn() } }));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));
it('renders all 15 rounds and the footer in the Portland screenshot', async () => {
  const event = await demoSource.getTournament('demo-t-3', 'ptcg');
  if (!event) throw new Error('Missing Portland demo');
  expect(event.rounds).toHaveLength(15);
  await render(<TournamentShareCard {...event} />);
  for (let i = 1; i < 15; i++) expect(screen.getByText(String(i))).toBeOnTheScreen();
  expect(screen.getAllByText('15')).toHaveLength(2); // Header count and final row.
  expect(screen.getByText('trainingcourt.app')).toBeOnTheScreen();
});

const uri = 'file:///tmp/rounds.png';
const open = () => render(<TournamentPreview uri={uri} title="Cup" onClose={jest.fn()} />);

jest.mock('react-native-reanimated', () => ({ ...jest.requireActual('../test/mocks/reanimated'), useReducedMotion: () => true }));

afterEach(() => { jest.restoreAllMocks(); jest.clearAllMocks(); });

it('previews the full PNG without opening the share sheet or asking for access', async () => {
  const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.dismissedAction, activityType: undefined });
  await open();
  expect(screen.getByLabelText('Cup').props.source.uri).toBe(uri);
  expect(share).not.toHaveBeenCalled();
  expect(Sharing.shareAsync).not.toHaveBeenCalled();
  expect(requestPermissionsAsync).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText('Share'));
  if (Platform.OS === 'ios') expect(share).toHaveBeenCalledWith({ url: uri });
  else expect(Sharing.shareAsync).toHaveBeenCalledWith(uri, expect.objectContaining({ mimeType: 'image/png' }));
});

it('saves the displayed file once, with add-only access on iOS', async () => {
  jest.mocked(requestPermissionsAsync).mockResolvedValue({ granted: true } as Awaited<ReturnType<typeof requestPermissionsAsync>>);
  await open();
  await fireEvent.press(screen.getByText('Save to Photos'));
  if (Platform.OS === 'ios') {
    expect(requestPermissionsAsync).toHaveBeenCalledWith(true);
    expect(saveToLibraryAsync).toHaveBeenCalledWith(uri);
  } else expect(Asset.create).toHaveBeenCalledWith(uri);
  expect(screen.getByText('Saved')).toBeOnTheScreen();
});

if (Platform.OS === 'ios') it('keeps sharing available after Photos access is denied', async () => {
  jest.mocked(requestPermissionsAsync).mockResolvedValue({ granted: false } as Awaited<ReturnType<typeof requestPermissionsAsync>>);
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await open();
  await fireEvent.press(screen.getByText('Save to Photos'));
  expect(saveToLibraryAsync).not.toHaveBeenCalled();
  expect(alert).toHaveBeenCalled();
  expect(screen.getByText('Share')).toBeEnabled();
});

it('reports a save or share only once it really happened', async () => {
  const onSaved = jest.fn();
  const onShared = jest.fn();
  jest.mocked(requestPermissionsAsync).mockResolvedValue({ granted: true } as Awaited<ReturnType<typeof requestPermissionsAsync>>);
  const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.dismissedAction, activityType: undefined });
  await render(<TournamentPreview uri={uri} title="Cup" onClose={jest.fn()} onSaved={onSaved} onShared={onShared} />);
  if (Platform.OS === 'ios') {
    await fireEvent.press(screen.getByText('Share'));
    expect(onShared).not.toHaveBeenCalled();
    share.mockResolvedValue({ action: Share.sharedAction, activityType: undefined });
  }
  await fireEvent.press(screen.getByText('Share'));
  expect(onShared).toHaveBeenCalledTimes(1);
  expect(onSaved).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText('Save to Photos'));
  expect(onSaved).toHaveBeenCalledTimes(1);
});
