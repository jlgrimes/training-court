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
const APEX_HOST = "trainingcourt.app";
const CANONICAL_HOST = "www.trainingcourt.app";

const isLocalHostname = (hostname: string) =>
  hostname === "localhost" ||
  hostname === "127.0.0.1" ||
  hostname === "[::1]" ||
  hostname.endsWith(".localhost");

const isProductionAlias = (hostname: string) =>
  hostname === APEX_HOST || hostname === CANONICAL_HOST;

const deploymentHostname = () => {
  const raw = process.env.VERCEL_URL || "";
  return raw.replace(/^https?:\/\//, "").split("/")[0]?.split(":")[0] ?? "";
};

// Preview deployments are requested directly on their vercel.app host. The
// production deployment host is only the proxy in front of www, so a redirect
// there would strand the session cookie on a different origin.
const isPreviewDeploymentHost = (hostname: string) => {
  if (process.env.VERCEL_ENV !== "preview") return false;
  const deployment = deploymentHostname();
  return (
    Boolean(deployment) &&
    hostname === deployment &&
    hostname.endsWith(".vercel.app")
  );
};

const isBrowserAuthHost = (hostname: string) =>
  isLocalHostname(hostname) ||
  isProductionAlias(hostname) ||
  isPreviewDeploymentHost(hostname);

const hostnameOf = (host: string) => {
  const trimmed = host.trim();
  if (trimmed.startsWith("[")) {
    const end = trimmed.indexOf("]");
    return end === -1 ? trimmed : trimmed.slice(0, end + 1);
  }
  return trimmed.split(":")[0] ?? trimmed;
};

const firstHeaderValue = (value: string | null) =>
  value?.split(",")[0]?.trim() || null;

/**
 * Origin to use when the browser host is not itself a safe auth host.
 * The configured apex (`https://trainingcourt.app`) 308s to www. Redirecting
 * a www response there is a cross-origin Location, and browsers drop
 * SameSite=Lax session cookies set on that response.
 */
const canonicalAuthOrigin = () => {
  const configured =
    process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_BASE_URL;

  if (!configured) return PRODUCTION_SITE_URL;

  try {
    const url = new URL(configured);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return PRODUCTION_SITE_URL;
    }
    if (url.hostname === APEX_HOST) return PRODUCTION_SITE_URL;
    return url.origin;
  } catch {
    return PRODUCTION_SITE_URL;
  }
};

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

const authUrlForHost = (
  headerStore: { get(name: string): string | null },
  host: string,
  path: string,
) =>
  getRequestUrlFromHeaders(
    {
      get(name: string) {
        if (name === "x-forwarded-host" || name === "host") return host;
        return headerStore.get(name);
      },
    },
    path,
  );

/**
 * Browser-facing URL for an auth route. Prefers `x-forwarded-host` when it is
 * a host the browser actually uses (www, the apex, localhost, or this preview
 * deployment). The internal `*.vercel.app` host seen on `request.url` is not
 * used in production: session cookies are stored on the public host.
 */
export const getAuthRequestUrlFromHeaders = (
  headerStore: { get(name: string): string | null },
  path = "/",
  fallbackUrl?: URL,
) => {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const candidates = [
    firstHeaderValue(headerStore.get("x-forwarded-host")),
    firstHeaderValue(headerStore.get("host")),
    fallbackUrl?.host ?? null,
  ];

  for (const candidate of candidates) {
    if (!candidate || !isBrowserAuthHost(hostnameOf(candidate))) continue;
    return authUrlForHost(headerStore, candidate, normalizedPath);
  }

  return new URL(`${canonicalAuthOrigin()}${normalizedPath}`);
};

export const getAuthRequestUrl = (request: Request) => {
  const current = new URL(request.url);
  return getAuthRequestUrlFromHeaders(
    request.headers,
    `${current.pathname}${current.search}`,
    current,
  );
};

/**
 * Origin for redirects issued by the auth route handlers.
 *
 * Must be the same origin that handled the request. `verifyOtp` writes
 * host-only session cookies onto the redirect response; browsers ignore
 * `Set-Cookie` when `Location` is a different origin. Production serves
 * `www.trainingcourt.app` (the apex 308s there), so a Location of
 * `https://trainingcourt.app/...` drops the recovery session.
 */
export const getAuthRedirectBaseUrl = (requestUrl: URL) => {
  if (isBrowserAuthHost(requestUrl.hostname)) {
    return requestUrl.origin;
  }

  return canonicalAuthOrigin();
};
