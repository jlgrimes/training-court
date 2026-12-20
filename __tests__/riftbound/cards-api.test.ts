/** @jest-environment node */
import { GET, POST } from '../../app/api/riftbound/cards/route';
import { isUserAnAdmin } from '../../components/admin/admin.utils';
import { createAdminClient } from '../../utils/supabase/admin';
import { createClient } from '../../utils/supabase/server';
import { tournamentCatalog } from '../../lib/riftbound-scans.server';

jest.mock('next/cache', () => ({ unstable_cache: (fn: unknown) => fn }));
jest.mock('../../components/admin/admin.utils', () => ({ isUserAnAdmin: jest.fn() }));
jest.mock('../../components/user-data.utils', () => ({ fetchPreferredGames: async () => ['riftbound'] }));
jest.mock('../../utils/supabase/server', () => ({ createClient: jest.fn() }));
jest.mock('../../utils/supabase/admin', () => ({ createAdminClient: jest.fn() }));
jest.mock('../../lib/riftbound-scans.server', () => ({ tournamentCatalog: jest.fn() }));

const post = (origin = 'https://preview.example') => POST(new Request('https://preview.example/api/riftbound/cards',
  { method: 'POST', headers: { origin, 'X-Riftbound-Action': 'import' } }));
const auth = jest.fn();
const rpc = jest.fn();
const tables: string[] = [];
const getLegends = jest.fn();

beforeEach(() => {
  jest.resetAllMocks();
  tables.length = 0;
  auth.mockResolvedValue({ data: { user: { id: 'u' } } });
  rpc.mockResolvedValue({ data: true });
  (isUserAnAdmin as jest.Mock).mockReturnValue(true);
  (createClient as jest.Mock).mockReturnValue({ auth: { getUser: auth }, rpc,
    from: () => ({ select: () => ({ throwOnError: getLegends }) }) });
  getLegends.mockResolvedValue({ data: [] });
  (createAdminClient as jest.Mock).mockReturnValue({ from: (t: string) => ({
    upsert: () => ({ throwOnError: async () => { tables.push(t); } }),
  }) });
  (tournamentCatalog as jest.Mock).mockResolvedValue([{ id: 'one', code: 'A-01', type: 'legend' }]);
});

it('refuses cross-origin requests, unauthenticated reads and unprivileged imports', async () => {
  expect((await post('https://other.example')).status).toBe(403);
  auth.mockResolvedValueOnce({ data: { user: null } });
  expect((await GET()).status).toBe(401);
  (isUserAnAdmin as jest.Mock).mockReturnValue(false);
  expect((await post()).status).toBe(403);
  rpc.mockResolvedValueOnce({ data: false });
  expect((await GET()).status).toBe(403);
  expect(createAdminClient).not.toHaveBeenCalled();
  expect(tournamentCatalog).not.toHaveBeenCalled();
});

it('never seeds on read and stops before archetypes if a batch fails', async () => {
  expect((await GET()).status).toBe(200);
  expect(createAdminClient).not.toHaveBeenCalled();
  (createAdminClient as jest.Mock).mockReturnValueOnce({ from: () => ({
    upsert: () => ({ throwOnError: async () => { throw Error('db'); } }),
  }) });
  expect((await post()).status).toBe(503);
  expect(tables).toEqual([]);
  await post();
  expect(tables).toEqual(['riftbound_cards', 'riftbound_card_printings', 'riftbound_card_localizations', 'riftbound_archetypes']);
});
