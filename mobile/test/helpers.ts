import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { fake } from './fake-supabase';
import { nav } from './nav';

export const press = async (el: Parameters<typeof fireEvent.press>[0]) => {
  await act(async () => {
    fireEvent.press(el);
  });
};
export const pressLabel = async (label: string | RegExp) => press(await screen.findByLabelText(label));
export const pressText = async (text: string | RegExp) => press(await screen.findByText(text));
export const type = async (el: Parameters<typeof fireEvent.changeText>[0], value: string) => {
  await act(async () => {
    fireEvent.changeText(el, value);
  });
};
export const waitForRoute = (pathname: string) => waitFor(() => expect(nav.top.pathname).toBe(pathname));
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
