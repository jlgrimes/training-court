/**
 * @jest-environment node
 */
import { GET as callbackGET } from "@/app/auth/callback/route";
import { GET as confirmGET } from "@/app/auth/confirm/route";

const mockExchangeCodeForSession = jest.fn();
const mockVerifyOtp = jest.fn();

jest.mock("../../utils/supabase/server", () => ({
  createClient: () => ({
    auth: {
      exchangeCodeForSession: (...args: unknown[]) =>
        mockExchangeCodeForSession(...args),
      verifyOtp: (...args: unknown[]) => mockVerifyOtp(...args),
    },
  }),
}));

// Simulates production behind the proxy, where route handlers see the
// internal deployment host instead of the public domain.
const INTERNAL_ORIGIN = "https://training-court.vercel.app";
const SITE = "https://trainingcourt.app";
const EXPIRED = SITE + "/forgot-password?error=link_expired";

describe("auth email link routes", () => {
  const originalEnvironment = process.env;
  let consoleError: jest.SpyInstance;

  beforeEach(() => {
    process.env = { ...originalEnvironment, NEXT_PUBLIC_SITE_URL: SITE + "/" };
    mockExchangeCodeForSession.mockReset();
    mockVerifyOtp.mockReset();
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
      expect(response.headers.get("location")).toBe(SITE + "/reset-password");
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

      expect(response.headers.get("location")).toBe(SITE + "/home");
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

  describe("/auth/confirm", () => {
    it("verifies a recovery token_hash and redirects to /reset-password on the canonical site", async () => {
      mockVerifyOtp.mockResolvedValue({ error: null });

      const response = await confirmGET(
        new Request(
          INTERNAL_ORIGIN +
            "/auth/confirm?token_hash=hash123&type=recovery&next=/reset-password",
        ),
      );

      expect(mockVerifyOtp).toHaveBeenCalledWith({
        token_hash: "hash123",
        type: "recovery",
      });
      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe(SITE + "/reset-password");
    });

    it("defaults to /reset-password when next is missing", async () => {
      mockVerifyOtp.mockResolvedValue({ error: null });

      const response = await confirmGET(
        new Request(INTERNAL_ORIGIN + "/auth/confirm?token_hash=hash123&type=recovery"),
      );

      expect(response.headers.get("location")).toBe(SITE + "/reset-password");
    });

    it("redirects to the expired-link page when verification returns an error", async () => {
      mockVerifyOtp.mockResolvedValue({
        error: { code: "otp_expired", message: "Email link is invalid or has expired", status: 403 },
      });

      const response = await confirmGET(
        new Request(
          INTERNAL_ORIGIN +
            "/auth/confirm?token_hash=used&type=recovery&next=/reset-password",
        ),
      );

      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe(EXPIRED);
    });

    it("redirects to the expired-link page instead of a 500 when verification throws", async () => {
      mockVerifyOtp.mockRejectedValue(new Error("network down"));

      const response = await confirmGET(
        new Request(INTERNAL_ORIGIN + "/auth/confirm?token_hash=x&type=recovery"),
      );

      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe(EXPIRED);
    });

    it("redirects to the expired-link page when the token is missing", async () => {
      const response = await confirmGET(new Request(INTERNAL_ORIGIN + "/auth/confirm"));

      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe(EXPIRED);
      expect(mockVerifyOtp).not.toHaveBeenCalled();
    });
  });
});
