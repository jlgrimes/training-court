import { getResetEmailErrorFromError } from "@/utils/auth-errors";

describe("getResetEmailErrorFromError", () => {
  it("maps the per-address cooldown and keeps the seconds to wait", () => {
    expect(
      getResetEmailErrorFromError({
        status: 429,
        code: "over_email_send_rate_limit",
        message: "For security purposes, you can only request this after 37 seconds.",
      }),
    ).toEqual({ message: "reset-email-cooldown", retryAfterSeconds: 37 });
  });

  it("maps the cooldown from the message alone when no status is available", () => {
    expect(
      getResetEmailErrorFromError({
        message: "For security purposes, you can only request this after 1 second.",
      }),
    ).toEqual({ message: "reset-email-cooldown", retryAfterSeconds: 1 });
    expect(
      getResetEmailErrorFromError({
        status: 429,
        code: "over_email_send_rate_limit",
        message: "For security purposes, you can only request this after 0 seconds.",
      }),
    ).toEqual({ message: "reset-email-cooldown", retryAfterSeconds: 0 });
  });

  it("maps the hourly email cap to a try-again-later message", () => {
    expect(
      getResetEmailErrorFromError({
        status: 429,
        code: "over_email_send_rate_limit",
        message: "email rate limit exceeded",
      }),
    ).toEqual({ message: "reset-email-rate-limited" });
    expect(
      getResetEmailErrorFromError({ status: 429, message: "Request rate limit reached" }),
    ).toEqual({ message: "reset-email-rate-limited" });
  });

  it("maps an invalid email address", () => {
    expect(
      getResetEmailErrorFromError({
        status: 400,
        code: "validation_failed",
        message: "Unable to validate email address: invalid format",
      }),
    ).toEqual({ message: "invalid-email" });
  });

  it("falls back to the generic failure for anything else", () => {
    expect(
      getResetEmailErrorFromError({
        status: 500,
        code: "unexpected_failure",
        message: "Error sending recovery email",
      }),
    ).toEqual({ message: "reset-email-failed" });
    expect(getResetEmailErrorFromError({})).toEqual({ message: "reset-email-failed" });
  });
});
