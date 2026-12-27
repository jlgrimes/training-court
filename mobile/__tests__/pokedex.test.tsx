import { dehydrate, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { shouldSaveQuery, usePokedex, useRefreshPokedexOnLaunch } from '@/features/deck-picker/pokedex';

const DAY = 86_400_000;
const sprite = (n: string) => `https://r2.limitlesstcg.net/pokemon/gen9/${n}.png`;
const realFetch = global.fetch;
const mockFetch = jest.fn();
let client: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
const response = (pokedex: string[]) => ({ ok: true, json: async () => ({ pokedex, code: 200 }) });
const saved = () => client.getQueryData(['pokedex']);

beforeEach(() => {
  mockFetch.mockReset();
  global.fetch = mockFetch as unknown as typeof fetch;
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(() => {
  client.clear();
  global.fetch = realFetch;
});

it('reads names from Limitless and website sprite URLs', async () => {
  mockFetch.mockResolvedValue(response([sprite('dragapult'), '/assets/sprites/crushing-hammer.png']));
  const { result } = await renderHook(() => usePokedex(), { wrapper });
  await waitFor(() => expect(result.current.data).toEqual(['dragapult', 'crushing-hammer']));
});

it('refreshes even a recently saved list on launch, once the first screen is ready', async () => {
  client.setQueryData(['pokedex'], ['dragapult']);
  mockFetch.mockResolvedValue(response([sprite('dragapult'), sprite('new-mon')]));
  const { rerender } = await renderHook(({ ready }: { ready: boolean }) => useRefreshPokedexOnLaunch(ready), { wrapper, initialProps: { ready: false } });
  expect(mockFetch).not.toHaveBeenCalled();
  await rerender({ ready: true });
  await waitFor(() => expect(saved()).toEqual(['dragapult', 'new-mon']));
  await rerender({ ready: true });
  expect(mockFetch).toHaveBeenCalledTimes(1);
});

it('shows the saved list while a day-old one refreshes', async () => {
  client.setQueryData(['pokedex'], ['dragapult'], { updatedAt: Date.now() - DAY - 1 });
  let finish!: (r: unknown) => void;
  mockFetch.mockReturnValue(new Promise((resolve) => (finish = resolve)));
  const { result } = await renderHook(() => usePokedex(), { wrapper });
  await waitFor(() => expect(mockFetch).toHaveBeenCalledTimes(1));
  expect(result.current.data).toEqual(['dragapult']);
  finish(response([sprite('dragapult'), sprite('new-mon')]));
  await waitFor(() => expect(result.current.data).toEqual(['dragapult', 'new-mon']));
});

it('keeps the saved list when the launch refresh fails', async () => {
  client.setQueryData(['pokedex'], ['dragapult']);
  mockFetch.mockRejectedValue(new Error('offline'));
  await renderHook(() => useRefreshPokedexOnLaunch(true), { wrapper });
  await waitFor(() => expect(client.getQueryState(['pokedex'])?.status).toBe('error'));
  expect(saved()).toEqual(['dragapult']);
  // Still written to the device, so the next launch isn't blank.
  const { queries } = dehydrate(client, { shouldDehydrateQuery: shouldSaveQuery });
  expect(queries.map((q) => q.state.data)).toEqual([['dragapult']]);
});
