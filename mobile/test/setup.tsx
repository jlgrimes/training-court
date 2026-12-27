/* Global mocks for the integration suite. See test/fake-supabase.ts and test/app.tsx. */
jest.mock('@/lib/env', () => ({ env: { supabaseUrl: 'https://abcdefgh.supabase.co', supabaseAnonKey: 'anon-test-key', webUrl: 'https://www.trainingcourt.app' }, isSupabaseConfigured: true }));
jest.mock('@/lib/supabase', () => ({ supabase: require('./fake-supabase').fake }));
jest.mock('expo-router', () => require('./mocks/expo-router'));
jest.mock('@/ui/choice-picker', () => ({ ChoicePicker: require('./mocks/native-controls').ChoicePicker }));
jest.mock('@/ui/date-field', () => ({ DateField: require('./mocks/native-controls').DateField }));
jest.mock('@/ui/native-segmented', () => ({ NativeSegmented: require('./mocks/native-controls').NativeSegmented }));
jest.mock('@/features/native-list', () => ({ NativeList: require('./mocks/native-controls').NativeList }));
jest.mock('react-native-reanimated', () => require('./mocks/reanimated'));
// Native sprites measure their source image (measure-image.ts), which the jest-expo image loader mock can't answer.
jest.mock('@/ui/pixel-sprite-native', () => {
  const { View } = require('react-native');
  return { spriteFit: () => 1, PixelSprite: ({ size, style }: { size: number; style?: object }) => <View style={[{ width: size, height: size }, style]} /> };
});
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-clipboard', () => ({
  hasStringAsync: jest.fn(async () => false),
  getStringAsync: jest.fn(async () => ''),
  setStringAsync: jest.fn(async () => true),
  isPasteButtonAvailable: false,
  ClipboardPasteButton: () => null,
}));
jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(async () => undefined),
  notificationAsync: jest.fn(async () => undefined),
  impactAsync: jest.fn(async () => undefined),
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
}));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn(async () => ({})), WebBrowserPresentationStyle: { PAGE_SHEET: 'pageSheet' } }));

// Pokédex list for the deck picker (fetched from the network in the app).
const POKEDEX = ['dragapult', 'drakloak', 'dreepy', 'gardevoir', 'charizard', 'pidgeot', 'raging-bolt', 'ogerpon', 'gholdengo', 'lugia', 'archeops', 'pikachu'];
beforeEach(async () => {
  await require('@react-native-async-storage/async-storage').clear();
  jest.clearAllMocks();
  (globalThis as any).fetch = jest.fn(async (url: string) => {
    const body = String(url).includes('/api/pokedex') ? { pokedex: POKEDEX.map((n) => 'https://r2.limitlesstcg.net/pokemon/gen9/' + n + '.png') } : {};
    return { ok: true, status: 200, json: async () => body, text: async () => JSON.stringify(body) };
  });
});
