import { isUserAnAdmin } from '@/components/admin/admin.utils';
import { loadCatalog } from '@/lib/openrift.server';
import { createAdminClient } from '@/utils/supabase/admin';
import { createClient } from '@/utils/supabase/server';

export const dynamic = 'force-dynamic';

function reply(status: number, body: object) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

export async function GET(request: Request) {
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
    try {
      const { catalog, version } = await loadCatalog();
      const { choices, ...counts } = catalog.summary;
      const summaryOnly = new URL(request.url).searchParams.has('summary');
      return reply(200, { database, version, catalog: { ...counts, ...(summaryOnly ? {} : { choices }) } });
    } catch (error) {
      const reason = error instanceof Error ? error.message : '';
      const fields = ['object','list','sets','setId','setSlug','slug','name','type','cardId','faceId','id',
        'unresolved_reference','duplicate_face','language','code','incomplete'];
      return reply(502, { database, error: fields.includes(reason) ? 'invalid_' + reason : 'openrift_unavailable' });
    }
  } catch {
    return reply(503, { error: 'admin_unavailable' });
  }
}
