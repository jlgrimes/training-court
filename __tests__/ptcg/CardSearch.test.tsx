import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { SWRConfig } from 'swr';
import { CardSearch } from '../../components/card-search/CardSearch';
import { CardLanguageContext } from '../../components/ptcg/card-language-context';

jest.mock('../../components/ui/scroll-area', () => ({ ScrollArea: 'div' }));

jest.mock('gt-react', () => ({
  T: ({ children }: { children: React.ReactNode }) => children,
  useGT: () => (text: string) => text,
}));

const originalFetch = global.fetch;
afterEach(() => { global.fetch = originalFetch; });

it('browses artwork in pages, localizes scans and resets the offset on search', async () => {
  const cards = Array.from({ length: 31 }, (_, index) => ({
    id: String(index), name: 'Card ' + index, imageUrl: 'scan-' + index,
    metadata: { setCode: 'SVI', number: String(index) },
  }));
  const request = jest.fn(async (url: string) => {
    const params = new URL(url, 'https://example.org').searchParams;
    const offset = Number(params.get('offset'));
    const results = params.get('query') ? cards.slice(1, 2) : cards;
    return { ok: true, json: async () => ({ totalMatched: results.length,
      cards: results.slice(offset, offset + Number(params.get('limit'))) }) };
  });
  global.fetch = request as unknown as typeof fetch;
  const select = jest.fn();
  const preview = jest.fn();
  render(<SWRConfig value={{ provider: () => new Map() }}>
    <CardLanguageContext.Provider value="ja">
      <CardSearch game="pokemon-tcg" mode="artwork" onSelect={select} onPreview={preview} />
    </CardLanguageContext.Provider>
  </SWRConfig>);
  const first = await screen.findByAltText('Card 0');
  expect(first.getAttribute('src')).toContain('/card-art?lang=ja');
  expect(screen.getAllByRole('img')).toHaveLength(30);
  fireEvent.contextMenu(first);
  expect(preview).toHaveBeenCalledWith(cards[0]);
  fireEvent.click(await screen.findByRole('button', { name: 'Load more' }));
  fireEvent.click(await screen.findByAltText('Card 30'));
  expect(select).toHaveBeenCalledWith(cards[30]);
  expect(screen.getAllByRole('img')).toHaveLength(31);
  expect(screen.queryByText('Load more')).toBeNull();
  fireEvent.change(screen.getByPlaceholderText('Search by name'), { target: { value: 'Card 1' } });
  fireEvent.click(screen.getByRole('button', { name: 'Search cards' }));
  await waitFor(() => expect(screen.getAllByRole('img')).toHaveLength(1));
  expect(request.mock.calls.map(([url]) => new URL(url, 'https://example.org').searchParams.get('offset')))
    .toEqual(['0', '30', '0']);
});

it('uses separate pages and scan rendering when switching games', async () => {
  const request = jest.fn(async (url: string) => {
    const pocket = url.startsWith('/api/pocket/');
    return { ok: true, json: async () => ({ totalMatched: 1, cards: [{
      id: '001', name: pocket ? 'Pocket' : 'TCG', imageUrl: pocket ? 'pocket.webp' : 'physical.webp',
      metadata: { setCode: 'A1', number: '001' },
    }] }) };
  });
  global.fetch = request as unknown as typeof fetch;
  const cache = new Map();
  const picker = (game: 'pokemon-tcg' | 'pokemon-pocket') =>
    <SWRConfig value={{ provider: () => cache }}>
      <CardLanguageContext.Provider value="ja">
        <CardSearch game={game} mode="artwork" onSelect={jest.fn()} onPreview={jest.fn()} />
      </CardLanguageContext.Provider>
    </SWRConfig>;
  const { rerender } = render(picker('pokemon-tcg'));
  await screen.findByAltText('TCG');
  rerender(picker('pokemon-pocket'));
  expect((await screen.findByAltText('Pocket')).getAttribute('src')).toBe('pocket.webp');
  const scan = screen.getByAltText('Pocket');
  fireEvent.error(scan);
  expect(scan.getAttribute('src')).toContain('/pocket/A1/A1_001_EN.png');
  expect(screen.queryByAltText('TCG')).toBeNull();
  expect(request.mock.calls[1][0]).toContain('/api/pocket/cards/search?limit=30&offset=0&lang=ja');
});
