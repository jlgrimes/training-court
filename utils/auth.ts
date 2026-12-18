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

const REDIRECT_BASE = "https://trainingcourt.app";

const hasControlCharacter = (value: string) =>
  /[\u0000-\u001F\u007F]/.test(value);

/**
 * Allow only same-origin relative paths. Rejects absolute URLs, protocol-relative
 * paths (`//host`), backslash tricks, encoded `//`, and control characters so a
 * `next` query param cannot be an open redirect.
 */
export const getSafeRedirectPath = (
  requestedPath: string | null,
  fallbackPath = "/home",
) => {
  if (!requestedPath) {
    return fallbackPath;
  }

  const candidate = requestedPath.trim();
  if (
    !candidate.startsWith("/") ||
    candidate.startsWith("//") ||
    candidate.includes("\\") ||
    hasControlCharacter(candidate)
  ) {
    return fallbackPath;
  }

  let url: URL;
  try {
    url = new URL(candidate, REDIRECT_BASE);
  } catch {
    return fallbackPath;
  }

  if (url.origin !== REDIRECT_BASE) {
    return fallbackPath;
  }

  let decodedPathname: string;
  try {
    decodedPathname = decodeURIComponent(url.pathname);
  } catch {
    return fallbackPath;
  }

  if (
    !decodedPathname.startsWith("/") ||
    decodedPathname.startsWith("//") ||
    decodedPathname.includes("\\") ||
    hasControlCharacter(decodedPathname)
  ) {
    return fallbackPath;
  }

  return `${url.pathname}${url.search}${url.hash}`;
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
 * Rebuild the URL the browser actually requested. Route handlers and pages
 * behind the production proxy see an internal host, so callers should pass
 * this into `getAuthRedirectBaseUrl` rather than redirecting to it directly.
 */
export const getRequestUrlFromHeaders = (
  headerStore: { get(name: string): string | null },
  pathname = "/",
) => {
  const host = (
    headerStore.get("x-forwarded-host") ??
    headerStore.get("host") ??
    "localhost:3000"
  )
    .split(",")[0]
    .trim();
  const forwardedProto = headerStore
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim();
  const proto =
    forwardedProto ||
    (host.startsWith("localhost") || host.startsWith("127.0.0.1")
      ? "http"
      : "https");
  const path = pathname.startsWith("/") ? pathname : `/${pathname}`;

  return new URL(`${proto}://${host}${path}`);
};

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
