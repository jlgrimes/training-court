import { type NextRequest } from "next/server";
import { updateSession } from "@/utils/supabase/middleware";

export async function middleware(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  // Refresh sessions only where server-side authorization or RLS-backed data is
  // used. Public marketing pages and framework/static requests skip Supabase.
  // `/auth/confirm` and `/auth/confirm/verify` are public: this middleware only
  // refreshes a session cookie and does not require anyone to already be signed in.
  // `/reset-password` reads that recovery session on the server. Without a
  // refresh here, a Server Component cannot persist a rotated cookie.
  matcher: [
    '/admin/:path*',
    '/api/:path*',
    '/auth/:path*',
    '/friend-request/:path*',
    '/home/:path*',
    '/logs/:path*',
    '/pocket/:path*',
    '/preferences/:path*',
    '/ptcg/:path*',
    '/reset-password/:path*',
    '/stats/:path*',
    '/tournaments/:path*',
  ],
};
