import type { AuthError } from "@supabase/supabase-js";

export const getSiteUrl = () => {
  const configuredUrl =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_BASE_URL;

  if (configuredUrl) {
    return configuredUrl.replace(/\/$/, "");
  }

  const vercelUrl =
    process.env.NEXT_PUBLIC_VERCEL_URL ||
    process.env.VERCEL_URL;

  if (vercelUrl) {
    return `https://${vercelUrl}`.replace(/\/$/, "");
  }

  return "http://localhost:3000";
};

export const getSafeRedirectPath = (
  requestedPath: string | null,
  fallbackPath = "/home",
) => {
  if (
    requestedPath &&
    requestedPath.startsWith("/") &&
    !requestedPath.startsWith("//")
  ) {
    return requestedPath;
  }

  return fallbackPath;
};

export const logAuthError = (operation: string, error: AuthError) => {
  console.error(`Supabase auth error during ${operation}:`, {
    code: error.code,
    message: error.message,
    status: error.status,
  });
};

const PRODUCTION_SITE_URL = "https://www.trainingcourt.app";

const isLocalHostname = (hostname: string) =>
  hostname === "localhost" ||
  hostname === "127.0.0.1" ||
  hostname === "[::1]" ||
  hostname.endsWith(".localhost");

/**
 * Canonical origin for redirects issued by the auth route handlers.
 *
 * The request URL cannot be trusted for this: in production the site is served
 * through a proxy, so route handlers see the internal deployment host
 * (training-court.vercel.app) instead of the public domain, and redirecting
 * there drops the session cookies that were set on trainingcourt.app.
 *
 * Order: NEXT_PUBLIC_SITE_URL / NEXT_PUBLIC_BASE_URL, then the request origin
 * when it is local (so `next dev` keeps working without extra config),
 * otherwise the production site.
 */
export const getAuthRedirectBaseUrl = (requestUrl: URL) => {
  const configuredUrl =
    process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_BASE_URL;

  if (configuredUrl) {
    return configuredUrl.replace(/\/$/, "");
  }

  if (isLocalHostname(requestUrl.hostname)) {
    return requestUrl.origin;
  }

  return PRODUCTION_SITE_URL;
};
