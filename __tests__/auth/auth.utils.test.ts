/**
 * @jest-environment node
 */
import {
  getAuthRedirectBaseUrl,
  getAuthRequestUrl,
  getSafeRedirectPath,
  getSiteUrl,
} from "@/utils/auth";

describe("auth URL utilities", () => {
  const originalEnvironment = process.env;

  beforeEach(() => {
    process.env = { ...originalEnvironment };
    delete process.env.NEXT_PUBLIC_SITE_URL;
    delete process.env.NEXT_PUBLIC_BASE_URL;
    delete process.env.NEXT_PUBLIC_VERCEL_URL;
    delete process.env.VERCEL_URL;
    delete process.env.VERCEL_ENV;
  });

  afterAll(() => {
    process.env = originalEnvironment;
  });

  it("uses a configured canonical site URL without a trailing slash", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://trainingcourt.app/";

    expect(getSiteUrl()).toBe("https://trainingcourt.app");
  });

  it("defaults to the local app URL during local development", () => {
    expect(getSiteUrl()).toBe("http://localhost:3000");
  });

  it("allows only application-relative redirect paths", () => {
    expect(getSafeRedirectPath("/reset-password")).toBe("/reset-password");
    expect(getSafeRedirectPath("/reset-password?next=https://evil.example")).toBe(
      "/reset-password?next=https://evil.example",
    );
    expect(getSafeRedirectPath("https://example.com/reset")).toBe("/home");
    expect(getSafeRedirectPath("//example.com/reset")).toBe("/home");
    expect(getSafeRedirectPath("/\\evil.example")).toBe("/home");
    expect(getSafeRedirectPath("///evil.example")).toBe("/home");
    expect(getSafeRedirectPath("/%2f%2fevil.example")).toBe("/home");
    expect(getSafeRedirectPath("/reset-password%0d%0aSet-Cookie:%20a=b")).toBe("/home");
    expect(getSafeRedirectPath("/foo/../reset-password")).toBe("/reset-password");
    expect(getSafeRedirectPath("/home", "/reset-password")).toBe("/home");
    expect(getSafeRedirectPath("https://evil.example", "/reset-password")).toBe(
      "/reset-password",
    );
  });

  it("keeps an auth redirect on www when the configured site URL is the apex", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://trainingcourt.app/";

    const request = new Request("https://training-court.vercel.app/auth/confirm/verify", {
      headers: {
        "x-forwarded-host": "www.trainingcourt.app",
        "x-forwarded-proto": "https",
        host: "training-court.vercel.app",
      },
    });

    expect(getAuthRequestUrl(request).origin).toBe("https://www.trainingcourt.app");
    expect(getAuthRedirectBaseUrl(getAuthRequestUrl(request))).toBe(
      "https://www.trainingcourt.app",
    );
  });

  it("stays on the apex when the browser requested the apex", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://www.trainingcourt.app";

    const request = new Request("https://training-court.vercel.app/auth/confirm/verify", {
      headers: {
        "x-forwarded-host": "trainingcourt.app",
        "x-forwarded-proto": "https",
      },
    });

    expect(getAuthRedirectBaseUrl(getAuthRequestUrl(request))).toBe(
      "https://trainingcourt.app",
    );
  });

  it("does not redirect the internal deployment host to the apex or to vercel.app", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://trainingcourt.app";
    process.env.VERCEL_URL = "training-court.vercel.app";
    process.env.VERCEL_ENV = "production";

    const request = new Request(
      "https://training-court.vercel.app/auth/confirm/verify?token_hash=abc",
    );

    expect(getAuthRedirectBaseUrl(getAuthRequestUrl(request))).toBe(
      "https://www.trainingcourt.app",
    );
    expect(getAuthRequestUrl(request).search).toBe("?token_hash=abc");
  });

  it("ignores a spoofed forwarded host", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://trainingcourt.app";

    const request = new Request("https://training-court.vercel.app/reset-password", {
      headers: {
        "x-forwarded-host": "evil.example",
        "x-forwarded-proto": "https",
      },
    });

    expect(getAuthRedirectBaseUrl(getAuthRequestUrl(request))).toBe(
      "https://www.trainingcourt.app",
    );
  });

  it("keeps local auth redirects on the local origin", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://trainingcourt.app";

    const request = new Request("http://localhost:3000/auth/callback?code=abc");

    expect(getAuthRedirectBaseUrl(getAuthRequestUrl(request))).toBe(
      "http://localhost:3000",
    );
  });

  it("stays on a preview deployment host", () => {
    process.env.VERCEL_ENV = "preview";
    process.env.VERCEL_URL = "training-court-git-reset.vercel.app";
    process.env.NEXT_PUBLIC_SITE_URL = "https://trainingcourt.app";

    const request = new Request(
      "https://training-court-git-reset.vercel.app/auth/confirm/verify",
      {
        headers: {
          "x-forwarded-host": "training-court-git-reset.vercel.app",
          "x-forwarded-proto": "https",
        },
      },
    );

    expect(getAuthRedirectBaseUrl(getAuthRequestUrl(request))).toBe(
      "https://training-court-git-reset.vercel.app",
    );
  });
});
