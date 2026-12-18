/**
 * @jest-environment node
 */
import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

const cookieSet = jest.fn();

jest.mock("next/headers", () => ({
  cookies: () => ({
    getAll: () => [{ name: "sb-refresh", value: "existing" }],
    set: cookieSet,
  }),
}));

jest.mock("@supabase/ssr", () => ({
  createServerClient: (
    _url: string,
    _key: string,
    options: {
      cookies: {
        getAll: () => { name: string; value: string }[];
        setAll: (
          cookies: { name: string; value: string; options?: Record<string, unknown> }[],
        ) => void;
      };
    },
  ) => {
    options.cookies.setAll([
      {
        name: "sb-access-token",
        value: "new-session",
        options: { path: "/", httpOnly: true, sameSite: "lax", secure: true },
      },
    ]);
    return { cookies: options.cookies.getAll() };
  },
}));

describe("createClient session cookies", () => {
  beforeEach(() => {
    cookieSet.mockReset();
  });

  it("writes session cookies onto the redirect response", () => {
    const response = NextResponse.redirect(
      "https://trainingcourt.app/reset-password",
      303,
    );

    createClient(response);

    expect(response.cookies.get("sb-access-token")?.value).toBe("new-session");
    expect(cookieSet).not.toHaveBeenCalled();
  });

  it("falls back to the Next cookie store when no redirect response is passed", () => {
    createClient();

    expect(cookieSet).toHaveBeenCalledWith(
      "sb-access-token",
      "new-session",
      expect.objectContaining({ httpOnly: true, path: "/" }),
    );
  });
});
