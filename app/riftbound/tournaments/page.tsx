import { notFound, redirect } from 'next/navigation';
import { fetchPreferredGames } from '@/components/user-data.utils';
import { RIFTBOUND } from '@/lib/riftbound-access';
import { createClient } from '@/utils/supabase/server';
import { RiftboundTournaments } from './RiftboundTournaments';

export const dynamic = 'force-dynamic';

export default async function RiftboundTournamentsPage() {
  if (process.env.VERCEL_ENV === 'production') notFound();
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const [games, access] = await Promise.all([
    fetchPreferredGames(user.id),
    supabase.rpc('has_feature_access', { feature_key: RIFTBOUND }),
  ]);
  if (!games.includes(RIFTBOUND) || access.error || access.data !== true) {
    redirect('/preferences');
  }

  return <RiftboundTournaments />;
}
