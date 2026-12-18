/**
 * @jest-environment node
 *
 * Uses the real `@supabase/ssr` server client. `fetch` is stubbed with a
 * GoTrue recovery `/verify` response so this test fails if session cookies
 * are not written for the PASSWORD_RECOVERY event.
 */
import { POST as confirmPOST } from "@/app/auth/confirm/verify/route";
import { GET as callbackGET } from "@/app/auth/callback/route";

const SUPABASE_URL = "https://projectref.supabase.co";
const AUTH_COOKIE_NAME = "sb-projectref-auth-token";
const REFRESH_TOKEN = "recovery-refresh-token";
const INTERNAL_ORIGIN = "https://training-court.vercel.app";
const CANONICAL = "https://www.trainingcourt.app";

const cookieStoreSet = jest.fn();

jest.mock("next/headers", () => ({
  cookies: () => ({
    getAll: () => [],
    set: (...args: unknown[]) => cookieStoreSet(...args),
  }),
}));

const sessionBody = () => ({
  access_token: "recovery-access-token",
  refresh_token: REFRESH_TOKEN,
  expires_in: 3600,
  token_type: "bearer",
  user: {
    id: "user-1",
    aud: "authenticated",
    role: "authenticated",
    email: "player@example.com",
  },
});

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const decodeSessionCookie = (cookies: { name: string; value: string }[]) => {
  const chunks = cookies
    .filter((cookie) => cookie.name === AUTH_COOKIE_NAME || cookie.name.startsWith(`${AUTH_COOKIE_NAME}.`))
    .filter((cookie) => cookie.value)
    .sort((left, right) => left.name.localeCompare(right.name));

  expect(chunks.length).toBeGreaterThan(0);

  const encoded = chunks.map((cookie) => cookie.value).join("");
  const payload = encoded.startsWith("base64-") ? encoded.slice("base64-".length) : encoded;
  return JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
    refresh_token?: string;
    access_token?: string;
  };
};

describe("recovery session cookies", () => {
  const originalEnv = process.env;
  const originalFetch = globalThis.fetch;
  let consoleError: jest.SpyInstance;

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      NEXT_PUBLIC_SUPABASE_URL: SUPABASE_URL,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "test-anon-key",
      NEXT_PUBLIC_SITE_URL: "https://trainingcourt.app/",
    };
    cookieStoreSet.mockReset();
    consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/auth/v1/verify") || url.includes("/auth/v1/token")) {
        return jsonResponse(sessionBody());
      }
      throw new Error(`Unexpected fetch: ${url}`);
    }) as typeof fetch;
  });

  afterEach(() => {
    consoleError.mockRestore();
    globalThis.fetch = originalFetch;
    process.env = originalEnv;
  });

  const postRecovery = () => {
    const body = new URLSearchParams({
      token_hash: "hash123",
      type: "recovery",
      next: "/reset-password",
    });
    return new Request(INTERNAL_ORIGIN + "/auth/confirm/verify", {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        "x-forwarded-host": "www.trainingcourt.app",
        "x-forwarded-proto": "https",
      },
      body,
    });
  };

  it("sets the Supabase auth cookie on the recovery verify redirect", async () => {
    const response = await confirmPOST(postRecovery());

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe(CANONICAL + "/reset-password");

    const setCookie = response.headers.getSetCookie();
    expect(setCookie.some((header) => header.includes(`${AUTH_COOKIE_NAME}`))).toBe(true);

    const session = decodeSessionCookie(response.cookies.getAll());
    expect(session.refresh_token).toBe(REFRESH_TOKEN);
    expect(session.access_token).toBe("recovery-access-token");
    expect(cookieStoreSet).not.toHaveBeenCalled();

    const verifyCall = (globalThis.fetch as jest.Mock).mock.calls.find(([url]) =>
      String(url).includes("/auth/v1/verify"),
    );
    expect(verifyCall).toBeTruthy();
    expect(JSON.parse(String(verifyCall[1].body))).toEqual(
      expect.objectContaining({ token_hash: "hash123", type: "recovery" }),
    );
  });

  it("sets the Supabase auth cookie for a non-recovery confirmation", async () => {
    const response = await confirmPOST(
      new Request(INTERNAL_ORIGIN + "/auth/confirm/verify", {
        method: "POST",
        headers: {
          "content-type": "application/x-www-form-urlencoded",
          "x-forwarded-host": "www.trainingcourt.app",
          "x-forwarded-proto": "https",
        },
        body: new URLSearchParams({
          token_hash: "hash123",
          type: "signup",
          next: "/home",
        }),
      }),
    );

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe(CANONICAL + "/home");
    expect(decodeSessionCookie(response.cookies.getAll()).refresh_token).toBe(REFRESH_TOKEN);
    expect(cookieStoreSet).not.toHaveBeenCalled();
  });

  it("sets the Supabase auth cookie when a PKCE recovery code is exchanged", async () => {
    const response = await callbackGET(
      new Request(INTERNAL_ORIGIN + "/auth/callback?code=auth-code&next=/reset-password", {
        headers: {
          "x-forwarded-host": "www.trainingcourt.app",
          "x-forwarded-proto": "https",
        },
      }),
    );

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(CANONICAL + "/reset-password");

    const session = decodeSessionCookie(response.cookies.getAll());
    expect(session.refresh_token).toBe(REFRESH_TOKEN);
    expect(response.headers.getSetCookie().some((header) => header.includes(AUTH_COOKIE_NAME))).toBe(true);
    expect(cookieStoreSet).not.toHaveBeenCalled();
  });
});
