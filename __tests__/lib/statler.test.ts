import { fetchStatlerList, iconsToSpriteNames, parseStatlerCode, StatlerError } from '@/lib/statler';

const jsonResponse = (status: number, body: unknown) =>
  ({ ok: status >= 200 && status < 300, status, json: async () => body }) as unknown as Response;

const okBody = (overrides: Record<string, unknown> = {}) => ({
  code: 'pult-5vq',
  url: 'https://statler.gg/lists/pult-5vq',
  archetype: {
    name: 'Dragapult ex',
    slug: 'dragapult-ex',
    icons: ['https://r2.limitlesstcg.net/pokemon/gen9/dragapult.png'],
  },
  player: null,
  event: null,
  totals: { pokemon: 10, trainer: 40, energy: 10, cards: 60 },
  cards: [],
  ...overrides,
});

describe('parseStatlerCode', () => {
  it.each([
    ['pult-5vq', 'pult-5vq'],
    ['  pult-5vq \n', 'pult-5vq'],
    ['PULT-5VQ', 'pult-5vq'],
    ['https://statler.gg/lists/pult-5vq', 'pult-5vq'],
    ['http://www.statler.gg/lists/pult-5vq/', 'pult-5vq'],
    ['statler.gg/lists/pult-5vq', 'pult-5vq'],
    ['https://statler.gg/lists/pult-5vq?ref=share#cards', 'pult-5vq'],
    ['https%3A%2F%2Fstatler.gg%2Flists%2Fpult-5vq', 'pult-5vq'],
    ['  https://statler.gg/lists/Pult-5VQ  ', 'pult-5vq'],
  ])('extracts the code from %p', (input, expected) => {
    expect(parseStatlerCode(input)).toBe(expected);
  });

  it.each([
    [''],
    ['   '],
    [null],
    [undefined],
    ['https://example.com/lists/pult-5vq'],
    ['https://statler.gg/'],
    ['https://statler.gg/lists/'],
    ['https://statler.gg/lists/bad code!'],
    ['not a code'],
    ['pult_5vq'],
    ['%E0%A4%A'],
  ])('rejects %p', (input) => {
    expect(parseStatlerCode(input as string | null | undefined)).toBeNull();
  });
});

describe('iconsToSpriteNames', () => {
  it('maps sprite URL filenames to sprite names', () => {
    expect(
      iconsToSpriteNames([
        'https://r2.limitlesstcg.net/pokemon/gen9/dragapult.png',
        'https://r2.limitlesstcg.net/pokemon/gen9/dusknoir.png',
      ]),
    ).toEqual(['dragapult', 'dusknoir']);
  });

  it('keeps hyphenated forms, lowercases, ignores query strings', () => {
    expect(
      iconsToSpriteNames([
        'https://r2.limitlesstcg.net/pokemon/gen9/Ursaluna-Bloodmoon.png?v=2',
        'https://r2.limitlesstcg.net/pokemon/gen9/rayquaza-mega.png',
      ]),
    ).toEqual(['ursaluna-bloodmoon', 'rayquaza-mega']);
  });

  it('dedupes, caps at 2, and skips junk entries', () => {
    expect(
      iconsToSpriteNames([
        'https://x/gen9/a.png',
        'https://x/gen9/a.png',
        42,
        'https://x/gen9/not a sprite.png',
        'https://x/gen9/b.png',
        'https://x/gen9/c.png',
      ]),
    ).toEqual(['a', 'b']);
  });

  it('returns [] for non-arrays', () => {
    expect(iconsToSpriteNames(undefined)).toEqual([]);
    expect(iconsToSpriteNames('x')).toEqual([]);
  });
});

describe('fetchStatlerList', () => {
  it('fetches the API with the parsed code and returns the deck in the stored format', async () => {
    const fetchMock = jest.fn().mockResolvedValue(jsonResponse(200, okBody({
      archetype: {
        name: 'Dragapult ex',
        slug: 'dragapult-ex',
        icons: [
          'https://r2.limitlesstcg.net/pokemon/gen9/dragapult.png',
          'https://r2.limitlesstcg.net/pokemon/gen9/dusknoir.png',
        ],
      },
    })));

    const result = await fetchStatlerList('https://statler.gg/lists/pult-5vq', fetchMock);

    expect(fetchMock).toHaveBeenCalledWith('https://statler.gg/api/v1/lists/pult-5vq', expect.anything());
    expect(result).toEqual({ code: 'pult-5vq', archetypeName: 'Dragapult ex', deck: 'dragapult,dusknoir' });
  });

  it('falls back to the slug when there are no icons', async () => {
    const fetchMock = jest.fn().mockResolvedValue(jsonResponse(200, okBody({
      archetype: { name: 'Dragapult ex', slug: 'dragapult-ex', icons: [] },
    })));
    await expect(fetchStatlerList('pult-5vq', fetchMock)).resolves.toMatchObject({ deck: 'dragapult' });
  });

  it('rejects invalid input without calling the API', async () => {
    const fetchMock = jest.fn();
    await expect(fetchStatlerList('nope nope', fetchMock)).rejects.toMatchObject({ kind: 'invalid_input' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([404, 400])('reports not_found for a %i response', async (status) => {
    const fetchMock = jest.fn().mockResolvedValue(jsonResponse(status, { error: 'not_found', message: 'nope' }));
    await expect(fetchStatlerList('pult-5vq', fetchMock)).rejects.toMatchObject({ kind: 'not_found' });
  });

  it('reports not_found when a 200 body carries an error', async () => {
    const fetchMock = jest.fn().mockResolvedValue(jsonResponse(200, { error: 'not_found', message: 'nope' }));
    await expect(fetchStatlerList('pult-5vq', fetchMock)).rejects.toBeInstanceOf(StatlerError);
  });

  it('reports a network error when fetch throws or the server fails', async () => {
    await expect(fetchStatlerList('pult-5vq', jest.fn().mockRejectedValue(new TypeError('Failed to fetch'))))
      .rejects.toMatchObject({ kind: 'network' });
    await expect(fetchStatlerList('pult-5vq', jest.fn().mockResolvedValue(jsonResponse(500, {}))))
      .rejects.toMatchObject({ kind: 'network' });
  });

  it('reports invalid_response for unparsable bodies or missing archetype', async () => {
    const badJson = { ok: true, status: 200, json: async () => { throw new Error('bad json'); } } as unknown as Response;
    await expect(fetchStatlerList('pult-5vq', jest.fn().mockResolvedValue(badJson)))
      .rejects.toMatchObject({ kind: 'invalid_response' });
    await expect(fetchStatlerList('pult-5vq', jest.fn().mockResolvedValue(jsonResponse(200, okBody({ archetype: null })))))
      .rejects.toMatchObject({ kind: 'invalid_response' });
  });
});
