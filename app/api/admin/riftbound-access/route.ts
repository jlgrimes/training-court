import { isUserAnAdmin } from '@/components/admin/admin.utils';
import { isChange, isMode, PAGE_SIZE, RIFTBOUND } from '@/lib/riftbound-access';
import { createAdminClient } from '@/utils/supabase/admin';
import { createClient } from '@/utils/supabase/server';

export const dynamic = 'force-dynamic';

function reply(status: number, body: unknown = {}) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

async function withAdmin(run: (admin: ReturnType<typeof createAdminClient>) => Promise<Response>) {
  try {
    const { data: { user }, error } = await createClient().auth.getUser();
    if (error || !user) return reply(401);
    if (!isUserAnAdmin(user.id)) return reply(403);
    return await run(createAdminClient());
  } catch {
    return reply(503);
  }
}

export async function GET(request: Request) {
  return withAdmin(async admin => {
    const page = Number(new URL(request.url).searchParams.get('page') ?? 0);
    if (!Number.isSafeInteger(page) || page < 0 || page > 1000000) return reply(400);
    const start = page * PAGE_SIZE;
    const [release, grants] = await Promise.all([
      admin.from('feature_releases').select('mode').eq('feature', RIFTBOUND).single(),
      admin.from('feature_access').select('user_id').eq('feature', RIFTBOUND)
        .order('granted_at', { ascending: false }).order('user_id').range(start, start + PAGE_SIZE),
    ]);
    if (release.error || grants.error || !isMode(release.data?.mode) || !grants.data) return reply(503);
    return reply(200, {
      mode: release.data.mode,
      userIds: grants.data.slice(0, PAGE_SIZE).map(row => row.user_id),
      hasMore: grants.data.length > PAGE_SIZE,
    });
  });
}

export async function POST(request: Request) {
  return withAdmin(async admin => {
    // Require a same-origin JSON mutation. Never trust an admin ID or feature key from the body.
    if (request.headers.get('origin') !== new URL(request.url).origin ||
        request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') {
      return reply(403);
    }
    const change: unknown = await request.json().catch(() => null);
    if (!isChange(change)) return reply(400);

    if (change.action === 'mode') {
      const { error } = await admin.from('feature_releases').update({ mode: change.mode })
        .eq('feature', RIFTBOUND).select('mode').single();
      return reply(error ? 503 : 200);
    }

    const row = { feature: RIFTBOUND, user_id: change.userId };
    if (change.action === 'revoke') {
      const { error } = await admin.from('feature_access').delete().match(row);
      return reply(error ? 503 : 200);
    }

    const { error } = await admin.from('feature_access').insert(row);
    if (error?.code === '23503') return reply(404);
    // Repeating a grant after a lost response is safe.
    return reply(error && error.code !== '23505' ? 503 : 200);
  });
}
