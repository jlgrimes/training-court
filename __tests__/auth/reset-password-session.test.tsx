import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import ResetPassword from "../../app/reset-password/page";
import { ResetPasswordClient } from "../../app/reset-password/ResetPasswordClient";

const mockGetUser = jest.fn();
const mockPush = jest.fn();
const mockUpdateUser = jest.fn();
const mockSignOut = jest.fn();

jest.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw Object.assign(new Error("NEXT_REDIRECT"), { location: url });
  },
  useRouter: () => ({
    push: mockPush,
    replace: jest.fn(),
    refresh: jest.fn(),
    back: jest.fn(),
    forward: jest.fn(),
    prefetch: jest.fn(),
  }),
}));

jest.mock("gt-react", () => ({
  T: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useGT: () => (message: string) => message,
}));

jest.mock("../../utils/supabase/server", () => ({
  createClient: () => ({
    auth: {
      getUser: (...args: unknown[]) => mockGetUser(...args),
    },
  }),
}));

jest.mock("../../utils/supabase/client", () => ({
  createClient: () => ({
    auth: {
      updateUser: (...args: unknown[]) => mockUpdateUser(...args),
      signOut: (...args: unknown[]) => mockSignOut(...args),
    },
  }),
}));

async function redirectLocation(run: () => Promise<unknown>) {
  try {
    await run();
  } catch (error) {
    return (error as { location?: string }).location;
  }

  throw new Error("expected redirect");
}

describe("reset-password session handoff", () => {
  let consoleError: jest.SpyInstance;

  beforeEach(() => {
    mockGetUser.mockReset();
    mockPush.mockReset();
    mockUpdateUser.mockReset();
    mockSignOut.mockReset();
    consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleError.mockRestore();
  });

  it("exchanges a code on the same host before showing the form", async () => {
    const location = await redirectLocation(() =>
      ResetPassword({ searchParams: { code: "abc/def" } }),
    );

    expect(location).toBe("/auth/callback?code=abc%2Fdef&next=/reset-password");
    expect(mockGetUser).not.toHaveBeenCalled();
  });

  it("renders the new password form when the recovery session is present", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: "user-1" } },
      error: null,
    });

    render(await ResetPassword({ searchParams: {} }));

    expect(screen.getByRole("button", { name: "Reset Password" })).toBeInTheDocument();
    expect(screen.getByText("New Password")).toBeInTheDocument();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("does not bounce a server-verified session when client auth state is empty", async () => {
    render(<ResetPasswordClient />);

    await act(async () => {});

    expect(mockPush).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Reset Password" })).toBeInTheDocument();
  });

  it("sends a missing recovery session to the invalid-link page", async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });

    const location = await redirectLocation(() => ResetPassword({ searchParams: {} }));

    expect(location).toBe("/forgot-password?message=invalid-reset-link");
  });

  it("sends a failed session lookup to the invalid-link page instead of a 500", async () => {
    mockGetUser.mockRejectedValue(new Error("network down"));

    const location = await redirectLocation(() => ResetPassword({ searchParams: {} }));

    expect(location).toBe("/forgot-password?message=invalid-reset-link");
  });

  it("updates the password with the recovery session and returns to login", async () => {
    mockUpdateUser.mockResolvedValue({ error: null });
    mockSignOut.mockResolvedValue({ error: null });

    render(<ResetPasswordClient />);
    const [password, confirmation] = screen.getAllByPlaceholderText("********");
    fireEvent.change(password, { target: { value: "new-password" } });
    fireEvent.change(confirmation, { target: { value: "new-password" } });

    await act(async () => {
      fireEvent.submit(screen.getByRole("button", { name: "Reset Password" }).closest("form")!);
    });

    expect(mockUpdateUser).toHaveBeenCalledWith({ password: "new-password" });
    expect(mockSignOut).toHaveBeenCalledWith({ scope: "local" });
    expect(mockPush).toHaveBeenCalledWith("/login?message=password-reset-success");
    expect(mockPush).not.toHaveBeenCalledWith(
      "/forgot-password?message=invalid-reset-link",
    );
  });
});
