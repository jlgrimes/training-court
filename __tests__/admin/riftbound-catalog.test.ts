/** @jest-environment node */
import { GET } from '../../app/api/admin/riftbound-catalog/route';
import { isUserAnAdmin } from '../../components/admin/admin.utils';
import { createClient } from '../../utils/supabase/server';
import { createAdminClient } from '../../utils/supabase/admin';
import { normalizeCatalog } from '../../lib/riftbound-catalog';
import { createCatalogLoader } from '../../lib/openrift.server';
const req = new Request('https://trainingcourt.app/api/admin/riftbound-catalog');

jest.mock('../../components/admin/admin.utils', () => ({ isUserAnAdmin: jest.fn() }));
jest.mock('../../utils/supabase/server', () => ({ createClient: jest.fn() }));
jest.mock('../../utils/supabase/admin', () => ({ createAdminClient: jest.fn() }));

const originalFetch = global.fetch;
const getUser = jest.fn();
const select = jest.fn();
const request = jest.fn();

beforeEach(() => {
  jest.resetAllMocks();
  global.fetch = request;
  (createClient as jest.Mock).mockReturnValue({ auth: { getUser } });
  (isUserAnAdmin as jest.Mock).mockReturnValue(true);
  (createAdminClient as jest.Mock).mockReturnValue({ from: () => ({ select }) });
  getUser.mockResolvedValue({ data: { user: { id: 'admin' } }, error: null });
  select.mockResolvedValue({ count: 0, error: null });
});

afterEach(() => {
  global.fetch = originalFetch;
});

it('checks identity and admin status before using server credentials', async () => {
  getUser.mockResolvedValueOnce({ data: { user: null } });
  expect((await GET(req)).status).toBe(401);
  (isUserAnAdmin as jest.Mock).mockReturnValue(false);
  expect((await GET(req)).status).toBe(403);
  expect(createAdminClient).not.toHaveBeenCalled();
  expect(request).not.toHaveBeenCalled();
});

const fixture = {
  sets: [{ id: 's', slug: 'SET' }],
  cards: {
    l: { slug: 'legend', types: ['Legend'], name: 'Example', domains: ['Mind'] },
    b: { slug: 'field', types: ['Battlefield'], name: 'Example field', domains: [] },
  },
  printings: {
    a: { cardId: 'l', setId: 's', shortCode: 'SET-001', language: 'EN', images: [{ imageId: 'art' }] },
    alt: { cardId: 'l', setId: 's', shortCode: 'SET-002', language: 'FR', printedName: 'Exemple' },
    f: { cardId: 'b', setId: 's', shortCode: 'SET-003', language: 'EN' },
  },
};

it('keeps alternate art and languages together without duplicating archetypes', () => {
  const result = normalizeCatalog(fixture);
  expect(result.archetypes).toEqual([{ legend_card_id: 'openrift:l' }]);
  expect(result.summary).toMatchObject({ legends: 1, battlefields: 1, cards: 2, printings: 3 });
  expect(result.localizations[1]).toMatchObject({ locale: 'fr', name: 'Exemple' });
  expect(result.printings[0].collector_number).toBe('001');
  expect(result.printings[0].thumbnail_url).toBe('https://openrift.app/media/cards/art-240w.webp');
  expect(() => normalizeCatalog({ ...fixture, sets: [] })).toThrow();
  expect(() => normalizeCatalog({ ...fixture, printings: {} })).toThrow();
});

it('deduplicates requests and does not forward credentials to OpenRift', async () => {
  request.mockResolvedValueOnce(Response.json(fixture));
  const load = createCatalogLoader();
  await Promise.all([load(), load()]);
  await load();
  expect(request).toHaveBeenCalledTimes(1);
  expect(request.mock.calls[0][0]).toBe('https://openrift.app/api/v1/catalog');
  expect(Object.keys(request.mock.calls[0][1].headers).sort()).toEqual(['Accept', 'User-Agent']);
});

it('previews the catalog with count-only database queries', async () => {
  request.mockResolvedValueOnce(Response.json(fixture));
  const response = await GET(req);
  expect(response.status).toBe(200);
  expect(response.headers.get('Cache-Control')).toContain('no-store');
  expect(select).toHaveBeenCalledTimes(7);
  expect(select).toHaveBeenCalledWith('*', { count: 'exact', head: true });
  expect((await response.json()).catalog.legends).toBe(1);
});


it('keeps shared faces distinct and stores each side of double-sided printings', () => {
  const front = { ...fixture.printings.a, faceId: 'shared' };
  const back = { ...fixture.printings.f, language: 'SC' };
  const result = normalizeCatalog({ ...fixture, printings: { x: front, y: { ...front, side2: back } } });
  expect(result.printings.map(row => row.id)).toEqual(['openrift:x:1', 'openrift:y:1', 'openrift:y:2']);
  expect(result.printings[2].card_id).toBe('openrift:b');
  expect(result.summary.languages).toEqual(['en', 'zh-Hans']);
});

it('prefers a translated name over a higher ranked printing with no translation', () => {
  const alt = { ...fixture.printings.alt, canonicalRank: 2 };
  const blank = { ...alt, printedName: null, canonicalRank: 1 };
  const result = normalizeCatalog({ ...fixture, printings: { ...fixture.printings, alt, blank } });
  expect(result.summary.choices[0].names.fr).toBe('Exemple');
});
