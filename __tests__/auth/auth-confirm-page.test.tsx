import React from "react";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import ConfirmPage, { generateMetadata } from "@/app/auth/confirm/page";

const mockVerifyOtp = jest.fn();

jest.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw Object.assign(new Error("NEXT_REDIRECT"), { location: url });
  },
}));

jest.mock("next/headers", () => ({
  headers: () => ({
    get: (name: string) => {
      const values: Record<string, string> = {
        host: "training-court.vercel.app",
        "x-forwarded-host": "www.trainingcourt.app",
        "x-forwarded-proto": "https",
      };
      return values[name] ?? null;
    },
  }),
}));

jest.mock("next/image", () => ({
  __esModule: true,
  default: (props: { alt: string }) => <img alt={props.alt} />,
}));

jest.mock("gt-react", () => ({
  T: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useGT: () => (message: string) => message,
}));

jest.mock("../../utils/supabase/server", () => ({
  createClient: () => ({
    auth: {
      verifyOtp: (...args: unknown[]) => mockVerifyOtp(...args),
    },
  }),
}));

const SITE = "https://trainingcourt.app";
const EXPIRED = "https://www.trainingcourt.app/forgot-password?error=link_expired";

function captureRedirect(renderPage: () => void) {
  try {
    renderPage();
  } catch (error) {
    return error as Error & { location?: string };
  }

  throw new Error("expected redirect");
}

describe("GET /auth/confirm", () => {
  const originalEnvironment = process.env;
  let consoleError: jest.SpyInstance;

  beforeEach(() => {
    process.env = { ...originalEnvironment, NEXT_PUBLIC_SITE_URL: SITE + "/" };
    mockVerifyOtp.mockReset();
    consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleError.mockRestore();
  });

  afterAll(() => {
    process.env = originalEnvironment;
  });

  it("renders a recovery confirmation button and does not redeem the token", () => {
    render(
      <ConfirmPage
        searchParams={{
          token_hash: "hash123",
          type: "recovery",
          next: "/reset-password",
        }}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Reset your password" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Click below to choose a new password."),
    ).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Training Court" })).toBeInTheDocument();

    const button = screen.getByRole("button", { name: "Continue" });
    const form = button.closest("form");
    expect(form).toHaveAttribute("method", "post");
    expect(form).toHaveAttribute("action", "/auth/confirm/verify");
    expect(form?.querySelector('input[name="token_hash"]')).toHaveValue("hash123");
    expect(form?.querySelector('input[name="type"]')).toHaveValue("recovery");
    expect(form?.querySelector('input[name="next"]')).toHaveValue("/reset-password");
    expect(button).toHaveClass("w-full");
    expect(mockVerifyOtp).not.toHaveBeenCalled();
  });

  it.each([
    ["signup", "Confirm your email", "Click below to finish creating your account.", "/home"],
    ["email", "Confirm your email", "Click below to finish creating your account.", "/home"],
    ["magiclink", "Sign in to Training Court", "Click below to finish signing in.", "/home"],
    ["invite", "Accept your invite", "Click below to join Training Court.", "/home"],
    ["email_change", "Confirm your new email", "Click below to finish updating your email.", "/preferences?email_change=done"],
  ] as const)("renders %s confirmation copy without calling verifyOtp", (type, title, description, next) => {
    render(
      <ConfirmPage
        searchParams={{
          token_hash: "hash123",
          type,
        }}
      />,
    );

    expect(screen.getByRole("heading", { name: title })).toBeInTheDocument();
    expect(screen.getByText(description)).toBeInTheDocument();
    expect(document.querySelector('input[name="next"]')).toHaveValue(next);
    expect(mockVerifyOtp).not.toHaveBeenCalled();
  });

  it("stores a sanitized next path in the form", () => {
    render(
      <ConfirmPage
        searchParams={{
          token_hash: "hash123",
          type: "recovery",
          next: "https://evil.example/phish",
        }}
      />,
    );

    expect(document.querySelector('input[name="next"]')).toHaveValue("/reset-password");
    expect(document.body).not.toHaveTextContent("evil.example");
    expect(mockVerifyOtp).not.toHaveBeenCalled();
  });

  it("redirects to the expired-link page when the token or type is missing", () => {
    for (const searchParams of [
      {},
      { token_hash: "hash123" },
      { type: "recovery" },
      { token_hash: "   ", type: "recovery" },
      { token_hash: "hash123", type: "not-a-type" },
    ]) {
      const error = captureRedirect(() => {
        ConfirmPage({ searchParams });
      });

      expect(error.location).toBe(EXPIRED);
    }

    expect(mockVerifyOtp).not.toHaveBeenCalled();
  });

  it("redirects error params without consuming or logging the token", () => {
    const error = captureRedirect(() => {
      ConfirmPage({
        searchParams: {
          token_hash: "hash123",
          type: "recovery",
          error: "access_denied",
          error_code: "otp_expired",
        },
      });
    });

    expect(error.location).toBe(EXPIRED);
    expect(mockVerifyOtp).not.toHaveBeenCalled();
    expect(JSON.stringify(consoleError.mock.calls)).not.toContain("hash123");
    expect(JSON.stringify(consoleError.mock.calls)).toContain("otp_expired");
  });

  it("sends a failed email change link to Preferences, not the password reset page", () => {
    const error = captureRedirect(() => {
      ConfirmPage({
        searchParams: {
          token_hash: "hash123",
          type: "email_change",
          error: "access_denied",
          error_code: "otp_expired",
        },
      });
    });

    expect(error.location).toBe(
      "https://www.trainingcourt.app/preferences?email_change=link-expired",
    );
    expect(mockVerifyOtp).not.toHaveBeenCalled();
  });

  it("keeps confirmation links out of search indexes", () => {
    expect(
      generateMetadata({
        searchParams: { type: "recovery", token_hash: "hash123" },
      }),
    ).toMatchObject({
      title: "Reset your password",
      robots: { index: false, follow: false },
    });
  });
});
