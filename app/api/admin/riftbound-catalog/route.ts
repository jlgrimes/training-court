import { isUserAnAdmin } from '@/components/admin/admin.utils';
import { previewRiotCatalog } from '@/lib/riftbound-catalog';
import { createAdminClient } from '@/utils/supabase/admin';
import { createClient } from '@/utils/supabase/server';

export const dynamic = 'force-dynamic';

function reply(status: number, body: object) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

export async function GET() {
  try {
    const { data: { user }, error } = await createClient().auth.getUser();
    if (error || !user) return reply(401, { error: 'unauthenticated' });
    if (!isUserAnAdmin(user.id)) return reply(403, { error: 'forbidden' });

    const admin = createAdminClient();
    const tables = ['riftbound_cards', 'riftbound_card_printings', 'riftbound_card_localizations',
      'riftbound_archetypes', 'riftbound_tournaments', 'riftbound_tournament_rounds', 'riftbound_tournament_games'];
    const checks = await Promise.all(tables.map(async table => {
      const { count, error } = await admin.from(table).select('*', { head: true, count: 'exact' });
      return [table, error ? null : count] as const;
    }));
    const database = Object.fromEntries(checks);
    const key = process.env.RIOT_API_KEY?.trim();
    if (!key) return reply(503, { database, error: 'riot_key_missing' });
    try {
      const riot = await previewRiotCatalog(key);
      return reply(riot.catalog?.cards ? 200 : 502, { database, riot });
    } catch {
      return reply(502, { database, error: 'riot_request_failed' });
    }
  } catch {
    return reply(503, { error: 'admin_unavailable' });
  }
}
