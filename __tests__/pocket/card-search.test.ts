/** @jest-environment node */

import { GET } from '../../app/api/pocket/cards/search/route';
import { artworkFor } from '../../components/profile-cards/season';

const originalFetch = global.fetch;
afterEach(() => { global.fetch = originalFetch; });

const cards = [
  { set: 'A1', number: 1, name: 'Bulbasaur' },
  { set: 'PROMO-A', number: 1, name: 'Potion' },
];
const search = async (params: string) => (await GET(new Request('https://example.org/?' + params))).json();

it('orders Pocket printings by release, handles promo scans and searches localized and English names', async () => {
  global.fetch = jest.fn(async (url: string) => Response.json(url.endsWith('sets.json') ? {
    sets: [{ code: 'A1', releaseDate: '2024-10-30' }, { code: 'PROMO-A', releaseDate: '2024-11-01' }],
  } : url.endsWith('cards.ja.min.json') ? [{ ...cards[0], name: 'フシギダネ' }] : cards)) as unknown as typeof fetch;
  const first = await search('limit=1');
  expect(first.totalMatched).toBe(2);
  expect(first.cards[0].imageUrl).toContain('/pocket/P-A/P-A_001_EN.png');
  expect((await search('limit=1&offset=1')).cards[0].id).toBe('A1-1');
  for (const query of ['フシギダネ', 'bulbasaur', 'a1-1']) {
    const result = await search('lang=ja&query=' + query);
    expect(result.cards.map((c: { name: string }) => c.name)).toEqual(['フシギダネ']);
  }
});

it('never substitutes TCG data if Pocket is unavailable', async () => {
  global.fetch = jest.fn().mockRejectedValue(new Error('offline'));
  expect((await GET(new Request('https://example.org/'))).status).toBe(503);
});

it('keeps legacy artwork on TCG only and isolates new game selections', () => {
  const legacy = { artwork: 'physical.png' };
  expect(artworkFor('pokemon-tcg', legacy)).toBe('physical.png');
  expect(artworkFor('pokemon-pocket', legacy)).toBeUndefined();
  const pocket = { artwork: 'scan.png', artworkCard: { id: 'A1-1', name: 'Bulbasaur', game: 'pokemon-pocket' as const } };
  expect(artworkFor('pokemon-pocket', pocket)).toBe('scan.png');
  expect(artworkFor('pokemon-tcg', pocket)).toBeUndefined();
});
