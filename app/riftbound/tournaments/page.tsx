import { RiftboundTournaments } from './RiftboundTournaments';

// This shell contains no player data. Like the other tournament pages, let
// useGameGuard wait for the current browser session, preferences and access.
// A server redirect can outlive a signed-out visit in the Next router cache.
// The cards endpoint verifies the caller independently and history uses RLS.
export default function RiftboundTournamentsPage() {
  return <RiftboundTournaments preview={process.env.VERCEL_ENV !== 'production'} />;
}
