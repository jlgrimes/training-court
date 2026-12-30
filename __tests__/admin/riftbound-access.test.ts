/** @jest-environment node */
import { GET, POST } from '../../app/api/admin/riftbound-access/route';
import { createAdminClient } from '../../utils/supabase/admin';
import { createClient } from '../../utils/supabase/server';
import { isUserAnAdmin } from '../../components/admin/admin.utils';

jest.mock('../../utils/supabase/admin', () => ({ createAdminClient: jest.fn() }));
jest.mock('../../utils/supabase/server', () => ({ createClient: jest.fn() }));
jest.mock('../../components/admin/admin.utils', () => ({ isUserAnAdmin: jest.fn() }));

const origin = 'https://trainingcourt.app';
const url = origin + '/api/admin/riftbound-access';
const userId = '00000000-0000-4000-8000-000000000001';
const getUser = jest.fn();
const insert = jest.fn();
const match = jest.fn();
const single = jest.fn();
const range = jest.fn();
const query = {
  insert, match, single, range,
  delete: jest.fn().mockReturnThis(),
  update: jest.fn().mockReturnThis(),
  eq: jest.fn().mockReturnThis(),
  select: jest.fn().mockReturnThis(),
  order: jest.fn().mockReturnThis(),
};
const from = jest.fn().mockReturnValue(query);

function post(body: unknown, source = origin) {
  return POST(new Request(url, {
    method: 'POST',
    headers: { origin: source, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }));
}

beforeEach(() => {
  jest.clearAllMocks();
  (createClient as jest.Mock).mockReturnValue({ auth: { getUser } });
  getUser.mockResolvedValue({ data: { user: { id: 'admin' } }, error: null });
  (isUserAnAdmin as jest.Mock).mockReturnValue(true);
  (createAdminClient as jest.Mock).mockReturnValue({ from });
  insert.mockResolvedValue({ error: null });
  match.mockResolvedValue({ error: null });
  single.mockResolvedValue({ data: { mode: 'invited' }, error: null });
  range.mockResolvedValue({ data: [{ user_id: userId }], error: null });
});

it('rejects anonymous and non-admin requests before opening a privileged client', async () => {
  getUser.mockResolvedValueOnce({ data: { user: null } });
  expect((await GET(new Request(url))).status).toBe(401);
  (isUserAnAdmin as jest.Mock).mockReturnValue(false);
  expect((await GET(new Request(url))).status).toBe(403);
  expect((await post({ action: 'grant', userId, admin: true })).status).toBe(403);
  expect(createAdminClient).not.toHaveBeenCalled();
});

it('requires same-origin JSON, valid IDs and known actions and modes', async () => {
  expect((await post({ action: 'mode', mode: 'all' }, 'https://example.org')).status).toBe(403);
  expect((await POST(new Request(url, { method: 'POST', headers: { origin } }))).status).toBe(403);
  for (const body of [null, { action: 'grant', userId: 'bad' }, { action: 'mode', mode: 'public' }, { action: 'delete' }]) {
    expect((await post(body)).status).toBe(400);
  }
  expect(from).not.toHaveBeenCalled();
});

it('returns only a private page of Riftbound grant IDs', async () => {
  const response = await GET(new Request(url + '?page=1'));
  expect(response.headers.get('cache-control')).toContain('no-store');
  expect(await response.json()).toEqual({ mode: 'invited', userIds: [userId], hasMore: false });
  expect(range).toHaveBeenCalledWith(10, 20);
  expect(query.eq).toHaveBeenCalledWith('feature', 'riftbound');
});

it('scopes every write to Riftbound and handles retries and absent accounts', async () => {
  const payload = { action: 'grant', userId, feature: 'another-feature' };
  expect((await post(payload)).status).toBe(200);
  expect(insert).toHaveBeenCalledWith({ feature: 'riftbound', user_id: userId });
  insert.mockResolvedValueOnce({ error: { code: '23505' } });
  expect((await post(payload)).status).toBe(200);
  insert.mockResolvedValueOnce({ error: { code: '23503' } });
  expect((await post(payload)).status).toBe(404);
  expect((await post({ action: 'revoke', userId })).status).toBe(200);
  expect(match).toHaveBeenCalledWith({ user_id: userId, feature: 'riftbound' });
  expect((await post({ action: 'mode', mode: 'invited' })).status).toBe(200);
  expect(query.update).toHaveBeenCalledWith({ mode: 'invited' });
  expect(query.eq).toHaveBeenCalledWith('feature', 'riftbound');
});

it('fails closed without exposing server configuration', async () => {
  (createAdminClient as jest.Mock).mockImplementationOnce(() => { throw new Error('private detail'); });
  const response = await GET(new Request(url));
  expect(response.status).toBe(503);
  expect(await response.text()).not.toContain('private detail');
});
