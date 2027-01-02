/**
 * @jest-environment node
 */
import { GET as callbackGET } from "@/app/auth/callback/route";
import { POST as confirmPOST } from "@/app/auth/confirm/verify/route";
import { config as middlewareConfig } from "@/middleware";

const mockExchangeCodeForSession = jest.fn();
const mockVerifyOtp = jest.fn();
const mockGetUser = jest.fn();
const createClientCalls: unknown[][] = [];

jest.mock("../../utils/supabase/server", () => ({
  createClient: (...args: unknown[]) => {
    createClientCalls.push(args);
    return {
      auth: {
        exchangeCodeForSession: (...inner: unknown[]) =>
          mockExchangeCodeForSession(...inner),
        verifyOtp: (...inner: unknown[]) => mockVerifyOtp(...inner),
        getUser: (...inner: unknown[]) => mockGetUser(...inner),
      },
    };
  },
}));

// Simulates production behind the proxy, where route handlers see the
// internal deployment host instead of the public domain.
const INTERNAL_ORIGIN = "https://training-court.vercel.app";
const CONFIGURED_APEX = "https://trainingcourt.app";
const CANONICAL = "https://www.trainingcourt.app";
const EXPIRED = CANONICAL + "/forgot-password?error=link_expired";

const requestOnHost = (url: string, host: string, init: RequestInit = {}) => {
  const request = new Request(url, init);
  const headers = new Headers(request.headers);
  headers.set("x-forwarded-host", host);
  headers.set("x-forwarded-proto", "https");
  return new Request(request, { headers });
};

describe("auth email link routes", () => {
  it("refreshes the recovery session on /reset-password", () => {
    expect(middlewareConfig.matcher).toContain("/reset-password/:path*");
  });

  const originalEnvironment = process.env;
  let consoleError: jest.SpyInstance;

  beforeEach(() => {
    process.env = {
      ...originalEnvironment,
      NEXT_PUBLIC_SITE_URL: CONFIGURED_APEX + "/",
    };
    delete process.env.VERCEL_URL;
    delete process.env.VERCEL_ENV;
    mockExchangeCodeForSession.mockReset();
    mockVerifyOtp.mockReset();
    mockGetUser.mockReset();
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });
    createClientCalls.length = 0;
    consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleError.mockRestore();
  });

  afterAll(() => {
    process.env = originalEnvironment;
  });

  describe("/auth/callback", () => {
    it("redirects to the canonical site after a successful code exchange", async () => {
      mockExchangeCodeForSession.mockResolvedValue({ error: null });

      const response = await callbackGET(
        new Request(INTERNAL_ORIGIN + "/auth/callback?code=abc&next=/reset-password"),
      );

      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe(CANONICAL + "/reset-password");
      expect(createClientCalls[0]?.[0]).toBe(response);
    });

    it("keeps the code exchange on www when the apex site URL is configured", async () => {
      mockExchangeCodeForSession.mockImplementation(async () => {
        const response = createClientCalls[0]?.[0] as Response & {
          cookies: { set: (name: string, value: string) => void };
        };
        response.cookies.set("sb-access-token", "recovered-session");
        return { error: null };
      });

      const response = await callbackGET(
        requestOnHost(
          INTERNAL_ORIGIN + "/auth/callback?code=abc&next=/reset-password",
          "www.trainingcourt.app",
        ),
      );

      expect(response.headers.get("location")).toBe(CANONICAL + "/reset-password");
      expect(response.cookies.get("sb-access-token")?.value).toBe("recovered-session");
      expect(createClientCalls[0]?.[0]).toBe(response);
    });

    it("redirects to the expired-link page when the exchange returns an error", async () => {
      mockExchangeCodeForSession.mockResolvedValue({
        error: { code: "flow_state_not_found", message: "invalid flow state", status: 404 },
      });

      const response = await callbackGET(
        new Request(INTERNAL_ORIGIN + "/auth/callback?code=abc&next=/reset-password"),
      );

      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe(EXPIRED);
      expect(createClientCalls[0]?.[0]).not.toBe(response);
    });

    it("redirects to the expired-link page instead of a 500 when the exchange throws", async () => {
      mockExchangeCodeForSession.mockRejectedValue(
        Object.assign(new Error("invalid request: both auth code and code verifier should be non-empty"), {
          code: "validation_failed",
          status: 400,
        }),
      );

      const response = await callbackGET(
        new Request(INTERNAL_ORIGIN + "/auth/callback?code=abc&next=/reset-password"),
      );

      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe(EXPIRED);
    });

    it("redirects to the expired-link page when Supabase returns error params", async () => {
      const response = await callbackGET(
        new Request(
          INTERNAL_ORIGIN +
            "/auth/callback?error=access_denied&error_code=otp_expired&next=/reset-password",
        ),
      );

      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe(EXPIRED);
      expect(mockExchangeCodeForSession).not.toHaveBeenCalled();
    });

    it("does not follow an external next path", async () => {
      mockExchangeCodeForSession.mockResolvedValue({ error: null });

      const response = await callbackGET(
        new Request(
          INTERNAL_ORIGIN + "/auth/callback?code=abc&next=https://evil.example",
        ),
      );

      expect(response.headers.get("location")).toBe(CANONICAL + "/home");
    });

    it("falls back to the request origin on localhost when no site URL is configured", async () => {
      delete process.env.NEXT_PUBLIC_SITE_URL;
      delete process.env.NEXT_PUBLIC_BASE_URL;
      mockExchangeCodeForSession.mockRejectedValue(new Error("boom"));

      const response = await callbackGET(
        new Request("http://localhost:3000/auth/callback?code=abc"),
      );

      expect(response.headers.get("location")).toBe(
        "http://localhost:3000/forgot-password?error=link_expired",
      );
    });

    it("falls back to www.trainingcourt.app in production when no site URL is configured", async () => {
      delete process.env.NEXT_PUBLIC_SITE_URL;
      delete process.env.NEXT_PUBLIC_BASE_URL;
      mockExchangeCodeForSession.mockResolvedValue({ error: null });

      const response = await callbackGET(
        new Request(INTERNAL_ORIGIN + "/auth/callback?code=abc&next=/reset-password"),
      );

      expect(response.headers.get("location")).toBe(
        "https://www.trainingcourt.app/reset-password",
      );
    });
  });

  describe("POST /auth/confirm/verify", () => {
    const postConfirm = (
      fields: Record<string, string> | null,
      url = INTERNAL_ORIGIN + "/auth/confirm/verify",
    ) => {
      if (!fields) {
        return new Request(url, {
          method: "POST",
          body: "not-a-form",
          headers: { "content-type": "text/plain" },
        });
      }

      return new Request(url, {
        method: "POST",
        body: new URLSearchParams(fields),
      });
    };

    it("verifies a recovery token once and redirects to /reset-password on the canonical site", async () => {
      mockVerifyOtp.mockResolvedValue({ error: null });

      const response = await confirmPOST(
        postConfirm({
          token_hash: "hash123",
          type: "recovery",
          next: "/reset-password",
        }),
      );

      expect(mockVerifyOtp).toHaveBeenCalledWith({
        token_hash: "hash123",
        type: "recovery",
      });
      expect(mockVerifyOtp).toHaveBeenCalledTimes(1);
      expect(response.status).toBe(303);
      expect(response.headers.get("location")).toBe(CANONICAL + "/reset-password");
      // Session cookies are written onto the same redirect the browser follows.
      expect(createClientCalls[0]?.[0]).toBe(response);
      expect(mockGetUser).not.toHaveBeenCalled();
    });

    it("stays on www and keeps the session cookie when the configured site URL is the apex", async () => {
      mockVerifyOtp.mockImplementation(async () => {
        const response = createClientCalls[0]?.[0] as Response & {
          cookies: { set: (name: string, value: string) => void };
        };
        response.cookies.set("sb-access-token", "recovery-session");
        return { error: null };
      });

      const response = await confirmPOST(
        requestOnHost(
          INTERNAL_ORIGIN + "/auth/confirm/verify",
          "www.trainingcourt.app",
          {
            method: "POST",
            body: new URLSearchParams({
              token_hash: "hash123",
              type: "recovery",
              next: "/reset-password",
            }),
          },
        ),
      );

      const location = response.headers.get("location");
      expect(response.status).toBe(303);
      expect(location).toBe(CANONICAL + "/reset-password");
      expect(new URL(location!).host).toBe("www.trainingcourt.app");
      expect(response.cookies.get("sb-access-token")?.value).toBe("recovery-session");
      expect(createClientCalls[0]?.[0]).toBe(response);
    });

    it("stays on the apex when that is the host that handled the request", async () => {
      mockVerifyOtp.mockResolvedValue({ error: null });

      const response = await confirmPOST(
        requestOnHost(
          INTERNAL_ORIGIN + "/auth/confirm/verify",
          "trainingcourt.app",
          {
            method: "POST",
            body: new URLSearchParams({
              token_hash: "hash123",
              type: "recovery",
              next: "/reset-password",
            }),
          },
        ),
      );

      expect(response.headers.get("location")).toBe(
        CONFIGURED_APEX + "/reset-password",
      );
    });

    it("does not follow a spoofed forwarded host", async () => {
      mockVerifyOtp.mockResolvedValue({ error: null });

      const response = await confirmPOST(
        requestOnHost(
          INTERNAL_ORIGIN + "/auth/confirm/verify",
          "evil.example",
          {
            method: "POST",
            body: new URLSearchParams({
              token_hash: "hash123",
              type: "recovery",
              next: "/reset-password",
            }),
          },
        ),
      );

      const location = response.headers.get("location") ?? "";
      expect(location).toBe(CANONICAL + "/reset-password");
      expect(location).not.toContain("evil.example");
    });

    it("defaults a recovery confirmation to /reset-password when next is missing", async () => {
      mockVerifyOtp.mockResolvedValue({ error: null });

      const response = await confirmPOST(
        postConfirm({ token_hash: "hash123", type: "recovery" }),
      );

      expect(response.headers.get("location")).toBe(CANONICAL + "/reset-password");
    });

    it("defaults signup, email, and magic link confirmations to /home", async () => {
      mockVerifyOtp.mockResolvedValue({ error: null });

      for (const type of ["signup", "email", "magiclink", "invite"]) {
        mockVerifyOtp.mockClear();
        const response = await confirmPOST(
          postConfirm({ token_hash: "hash123", type }),
        );

        expect(mockVerifyOtp).toHaveBeenCalledWith({
          token_hash: "hash123",
          type,
        });
        expect(response.headers.get("location")).toBe(CANONICAL + "/home");
      }
    });

    it("sends a completed email change to Preferences", async () => {
      mockVerifyOtp.mockResolvedValue({
        data: { user: { id: "user-1" }, session: { access_token: "token" } },
        error: null,
      });

      const response = await confirmPOST(
        postConfirm({ token_hash: "hash123", type: "email_change" }),
      );

      expect(mockVerifyOtp).toHaveBeenCalledWith({
        token_hash: "hash123",
        type: "email_change",
      });
      expect(response.headers.get("location")).toBe(
        CANONICAL + "/preferences?email_change=done",
      );
    });

    it("asks for the other link when only one of two email change links is confirmed", async () => {
      // Secure email change: Supabase accepts the first link without a session.
      mockVerifyOtp.mockResolvedValue({
        data: {
          user: { msg: "Confirmation link accepted. Please proceed to confirm link sent to the other email", code: 200 },
          session: null,
        },
        error: null,
      });

      const response = await confirmPOST(
        postConfirm({ token_hash: "hash123", type: "email_change" }),
      );

      expect(response.headers.get("location")).toBe(
        CANONICAL + "/preferences?email_change=confirm-other",
      );
    });

    it("sends an expired email change link to Preferences, not the password reset page", async () => {
      mockVerifyOtp.mockResolvedValue({
        data: { user: null, session: null },
        error: { message: "Email link is invalid or has expired", status: 403, code: "otp_expired" },
      });

      const response = await confirmPOST(
        postConfirm({ token_hash: "hash123", type: "email_change" }),
      );

      expect(response.headers.get("location")).toBe(
        CANONICAL + "/preferences?email_change=link-expired",
      );
      expect(mockGetUser).not.toHaveBeenCalled();
    });

    it("does not follow an external, protocol-relative, or encoded next path", async () => {
      mockVerifyOtp.mockResolvedValue({ error: null });

      for (const next of [
        "https://evil.example",
        "//evil.example/phish",
        "/\\evil.example",
        "/%2f%2fevil.example",
        "/reset-password%0d%0aSet-Cookie:%20a=b",
      ]) {
        const response = await confirmPOST(
          postConfirm({ token_hash: "hash123", type: "recovery", next }),
        );

        expect(response.headers.get("location")).toBe(CANONICAL + "/reset-password");
      }
    });

    it("keeps a safe relative next path, including a query string", async () => {
      mockVerifyOtp.mockResolvedValue({ error: null });

      const response = await confirmPOST(
        postConfirm({
          token_hash: "hash123",
          type: "signup",
          next: "/home?welcome=1",
        }),
      );

      expect(response.headers.get("location")).toBe(CANONICAL + "/home?welcome=1");
    });

    it("redirects to the expired-link page when verification returns an error and no session exists", async () => {
      mockVerifyOtp.mockResolvedValue({
        error: { code: "otp_expired", message: "Email link is invalid or has expired", status: 403 },
      });

      const response = await confirmPOST(
        postConfirm({
          token_hash: "used-token",
          type: "recovery",
          next: "/reset-password",
        }),
      );

      expect(response.status).toBe(303);
      expect(response.headers.get("location")).toBe(EXPIRED);
      expect(mockGetUser).toHaveBeenCalledTimes(1);
      expect(response).not.toBe(createClientCalls[0]?.[0]);
      expect(JSON.stringify(consoleError.mock.calls)).not.toContain("used-token");
    });

    it("sends a repeat recovery submit to /reset-password when a session is already active", async () => {
      mockVerifyOtp.mockResolvedValue({
        error: { code: "otp_expired", message: "Email link is invalid or has expired", status: 403 },
      });
      mockGetUser.mockResolvedValue({
        data: { user: { id: "user-from-earlier-verify" } },
        error: null,
      });

      const response = await confirmPOST(
        postConfirm({
          token_hash: "used-token",
          type: "recovery",
          next: "/home",
        }),
      );

      expect(response.status).toBe(303);
      expect(response.headers.get("location")).toBe(CANONICAL + "/reset-password");
      expect(response).toBe(createClientCalls[0]?.[0]);
    });

    it("does not skip the expired-link page for a non-recovery confirm that already has a session", async () => {
      mockVerifyOtp.mockResolvedValue({
        error: { code: "otp_expired", message: "Email link is invalid or has expired", status: 403 },
      });
      mockGetUser.mockResolvedValue({
        data: { user: { id: "already-signed-in" } },
        error: null,
      });

      const response = await confirmPOST(
        postConfirm({ token_hash: "used-token", type: "signup", next: "/home" }),
      );

      expect(response.headers.get("location")).toBe(EXPIRED);
      expect(mockGetUser).not.toHaveBeenCalled();
    });

    it("redirects to the expired-link page instead of a 500 when verification throws", async () => {
      mockVerifyOtp.mockRejectedValue(new Error("network down"));

      const response = await confirmPOST(
        postConfirm({ token_hash: "hash123", type: "recovery" }),
      );

      expect(response.status).toBe(303);
      expect(response.headers.get("location")).toBe(EXPIRED);
    });

    it("uses an existing recovery session when verification throws", async () => {
      mockVerifyOtp.mockRejectedValue(new Error("network down"));
      mockGetUser.mockResolvedValue({
        data: { user: { id: "user-from-earlier-verify" } },
        error: null,
      });

      const response = await confirmPOST(
        postConfirm({ token_hash: "hash123", type: "recovery", next: "/reset-password" }),
      );

      expect(response.headers.get("location")).toBe(CANONICAL + "/reset-password");
      expect(response).toBe(createClientCalls.at(-1)?.[0]);
    });

    it("redirects to the expired-link page when the token or type is missing or invalid", async () => {
      const bodies: Record<string, string>[] = [
        {},
        { token_hash: "hash123" },
        { type: "recovery" },
        { token_hash: "   ", type: "recovery" },
        { token_hash: "hash123", type: "not-a-type" },
        { token_hash: "hash123", type: "Recovery" },
      ];

      for (const fields of bodies) {
        mockVerifyOtp.mockClear();
        const response = await confirmPOST(postConfirm(fields));

        expect(response.status).toBe(303);
        expect(response.headers.get("location")).toBe(EXPIRED);
        expect(mockVerifyOtp).not.toHaveBeenCalled();
      }
    });

    it("redirects to the expired-link page when the body is not a form", async () => {
      const response = await confirmPOST(postConfirm(null));

      expect(response.status).toBe(303);
      expect(response.headers.get("location")).toBe(EXPIRED);
      expect(mockVerifyOtp).not.toHaveBeenCalled();
    });
  });
});
