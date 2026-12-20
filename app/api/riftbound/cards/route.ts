import { unstable_cache } from 'next/cache';
import { isUserAnAdmin } from '@/components/admin/admin.utils';
import { fetchPreferredGames } from '@/components/user-data.utils';
import { createClient } from '@/utils/supabase/server';
import { createAdminClient } from '@/utils/supabase/admin';
import { tournamentCatalog } from '@/lib/riftbound-scans.server';
import { catalogRows } from '@/lib/riftbound-seed';
import { scanUrl, type PlayCard } from '@/lib/riftbound-scans';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const liveCatalog = unstable_cache(tournamentCatalog, ['riftbound-english-scans-v1'], { revalidate: 3600 });
const reply = (status: number, body: object = {}) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });

async function handle(importCards: boolean) {
  if (process.env.VERCEL_ENV === 'production') return reply(404);
  try {
    const db = createClient();
    const { data: { user }, error } = await db.auth.getUser();
    if (error || !user) return reply(401);
    const admin = isUserAnAdmin(user.id);
    if (importCards && !admin) return reply(403);
    const access = await db.rpc('has_feature_access', { feature_key: 'riftbound' });
    if (access.error || access.data !== true || !(await fetchPreferredGames(user.id)).includes('riftbound')) {
      return reply(403);
    }

    if (importCards) {
      // Ignore all client-supplied card data. Repeating a failed batch is safe.
      const rows = catalogRows(await liveCatalog());
      const service = createAdminClient();
      await service.from('riftbound_cards').upsert(rows.cards, { onConflict: 'id' }).throwOnError();
      await service.from('riftbound_card_printings').upsert(rows.printings, { onConflict: 'id' }).throwOnError();
      await service.from('riftbound_card_localizations').upsert(rows.translations,
        { onConflict: 'printing_id,locale' }).throwOnError();
      await service.from('riftbound_archetypes').upsert(rows.legends,
        { onConflict: 'legend_card_id', ignoreDuplicates: true }).throwOnError();
    }

    const { data: legends } = await db.from('riftbound_archetypes')
      .select('id,legend_card_id').throwOnError();
    const archetypes = Object.fromEntries((legends ?? []).map(row => [row.legend_card_id, row.id]));
    if (!legends?.length) return reply(200, { cards: await liveCatalog(), archetypes, admin });

    const { data: rows } = await db.from('riftbound_cards')
      .select('id,name,card_type,domains,attributes,riftbound_card_printings(id,image_url,thumbnail_url)')
      .in('card_type', ['legend', 'battlefield']).eq('is_active', true).throwOnError();
    const cards: PlayCard[] = [];
    for (const row of rows ?? []) {
      const code = row.attributes?.code;
      const scan = row.riftbound_card_printings?.find((p: { id: string }) => p.id === 'riot:' + code);
      const image = scanUrl(scan?.image_url);
      const thumbnail = scanUrl(scan?.thumbnail_url);
      if (!image || !thumbnail || !code) continue;
      cards.push({ id: row.id, name: row.name, type: row.card_type, domains: row.domains,
        champion: row.attributes.champion ?? '', code, image, thumbnail });
    }
    if (!cards.length) return reply(503);
    cards.sort((a, b) => (a.champion || a.name).localeCompare(b.champion || b.name));
    return reply(200, { cards, archetypes, admin });
  } catch {
    return reply(503);
  }
}

export function GET() {
  return handle(false);
}

export function POST(request: Request) {
  if (request.headers.get('origin') !== new URL(request.url).origin ||
      request.headers.get('x-riftbound-action') !== 'import') return reply(403);
  return handle(true);
}
