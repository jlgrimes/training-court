/** @jest-environment node */
import { GET } from '../../app/api/admin/riftbound-catalog/route';
import { isUserAnAdmin } from '../../components/admin/admin.utils';
import { createClient } from '../../utils/supabase/server';
import { createAdminClient } from '../../utils/supabase/admin';
import { inspectCatalog } from '../../lib/riftbound-catalog';

jest.mock('../../components/admin/admin.utils', () => ({ isUserAnAdmin: jest.fn() }));
jest.mock('../../utils/supabase/server', () => ({ createClient: jest.fn() }));
jest.mock('../../utils/supabase/admin', () => ({ createAdminClient: jest.fn() }));

const originalFetch = global.fetch;
const originalKey = process.env.RIOT_API_KEY;
const getUser = jest.fn();
const select = jest.fn();
const request = jest.fn();

beforeEach(() => {
  jest.resetAllMocks();
  global.fetch = request;
  process.env.RIOT_API_KEY = 'fixture-only';
  (createClient as jest.Mock).mockReturnValue({ auth: { getUser } });
  (isUserAnAdmin as jest.Mock).mockReturnValue(true);
  (createAdminClient as jest.Mock).mockReturnValue({ from: () => ({ select }) });
  getUser.mockResolvedValue({ data: { user: { id: 'admin' } }, error: null });
  select.mockResolvedValue({ count: 0, error: null });
});

afterEach(() => {
  global.fetch = originalFetch;
  if (originalKey === undefined) delete process.env.RIOT_API_KEY;
  else process.env.RIOT_API_KEY = originalKey;
});

it('checks identity and admin status before using server credentials', async () => {
  getUser.mockResolvedValueOnce({ data: { user: null } });
  expect((await GET()).status).toBe(401);
  (isUserAnAdmin as jest.Mock).mockReturnValue(false);
  expect((await GET()).status).toBe(403);
  expect(createAdminClient).not.toHaveBeenCalled();
  expect(request).not.toHaveBeenCalled();
});

it('distinguishes missing tables from empty tables without a Riot key', async () => {
  delete process.env.RIOT_API_KEY;
  select.mockResolvedValueOnce({ error: { message: 'private details' } });
  const response = await GET();
  expect(response.status).toBe(503);
  expect(await response.json()).toMatchObject({
    error: 'riot_key_missing', database: { riftbound_cards: null, riftbound_archetypes: 0 },
  });
  expect(request).not.toHaveBeenCalled();
});

it('checks the seven tables and returns only a summary of official catalog data', async () => {
  request.mockResolvedValue(Response.json({ sets: [{ cards: [
    { type: 'Legend', name: 'private example', media: [{ url: 'private url' }] },
    { type: 'Battlefield', art: { fullURL: 'private url' } },
  ] }] }));
  const response = await GET();
  expect(response.status).toBe(200);
  expect(response.headers.get('Cache-Control')).toContain('no-store');
  expect(select).toHaveBeenCalledTimes(7);
  expect(select).toHaveBeenCalledWith('*', { count: 'exact', head: true });
  expect(request).toHaveBeenCalledWith('https://americas.api.riotgames.com/riftbound/content/v1/contents?locale=en',
    expect.objectContaining({ redirect: 'error', cache: 'no-store',
      headers: expect.objectContaining({ 'X-Riot-Token': 'fixture-only' }) }));
  const body = await response.json();
  expect(body.riot.catalog).toMatchObject({
    sets: 1, cards: 2, legends: 1, battlefields: 1, withArt: 1, withMedia: 1,
  });
  expect(JSON.stringify(body)).not.toMatch(/private|fixture-only/);
});

it('does not echo upstream errors or treat empty responses as a working catalog', async () => {
  request.mockResolvedValueOnce(new Response('fixture-only', { status: 403 }));
  const denied = await GET();
  expect(denied.status).toBe(502);
  expect((await denied.json()).riot).toEqual({ status: 403, catalog: null });
  request.mockRejectedValueOnce(new Error('fixture-only'));
  expect(await (await GET()).text()).not.toContain('fixture-only');
  request.mockResolvedValueOnce(Response.json({ sets: [] }));
  expect((await GET()).status).toBe(502);
  expect(inspectCatalog({ cards: [{ type: 'legend' }] }).legends).toBe(1);
});
