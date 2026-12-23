import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { fake } from './fake-supabase';
import { nav } from './nav';

export const press = async (el: Parameters<typeof fireEvent.press>[0]) => {
  await act(async () => {
    fireEvent.press(el);
  });
};
// A busy machine can take over a second (the default wait) to open a sheet.
const SLOW = { timeout: 8000 };
export const pressLabel = async (label: string | RegExp) => press(await screen.findByLabelText(label, {}, SLOW));
export const pressText = async (text: string | RegExp) => press(await screen.findByText(text, {}, SLOW));
export const type = async (el: Parameters<typeof fireEvent.changeText>[0], value: string) => {
  await act(async () => {
    fireEvent.changeText(el, value);
  });
};
export const waitForRoute = (pathname: string) => waitFor(() => expect(nav.top.pathname).toBe(pathname), SLOW);
export const writesTo = (table: string, op?: 'insert' | 'update' | 'delete') => fake.writes.filter((w) => w.table === table && (!op || w.op === op));

/** Deck picker sheet: search each name, tap its cell, then Done. Returns to the previous screen. */
export async function pickDeck(...names: string[]) {
  await waitForRoute('/deck-picker');
  for (const n of names) {
    await type(await screen.findByPlaceholderText(/Search Pokémon/), n);
    const cells = await screen.findAllByText(new RegExp('^' + n.replace(/-/g, ' ') + '$', 'i'));
    await press(cells[cells.length - 1]);
  }
  await pressText('Done');
}

/** Log detail sizes its replay from the page's measured height; the test renderer never lays out, so fake it. */
export async function layoutLogDetail(height = 640) {
  const body = await screen.findByTestId('log-detail-body', {}, { timeout: 8000 });
  await act(async () => {
    fireEvent(body, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 360, height } } });
  });
}

/** The log's more menu: an action sheet on iOS, a dialog on Android. Pick an option by index (0 Edit decks, 1 Notes). */
export function chooseFromActionSheet(index: number) {
  const { ActionSheetIOS, Alert } = require('react-native');
  const sheet = jest.spyOn(ActionSheetIOS, 'showActionSheetWithOptions').mockImplementation((...args: unknown[]) => (args[1] as (i: number) => void)(index));
  // The Android dialog lists Cancel first, then the same options.
  const dialog = jest.spyOn(Alert, 'alert').mockImplementation((...args: unknown[]) => (args[2] as { onPress?: () => void }[])[index + 1]?.onPress?.());
  return {
    mockRestore() {
      sheet.mockRestore();
      dialog.mockRestore();
    },
  };
}
