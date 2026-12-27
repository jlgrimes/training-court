/** @jest-environment node */
export {};

const calls: string[] = [];
let nameError: { message: string } | null = null;
const deleteUser = jest.fn(async () => {
  calls.push("delete sign-in");
  return { error: null };
});

jest.mock("../../utils/supabase/admin", () => ({ createAdminClient: () => ({ auth: { admin: { deleteUser: () => deleteUser() } } }) }));
jest.mock("../../utils/supabase/server", () => ({
  createClient: () => ({
    auth: { getUser: async () => ({ data: { user: { id: "player" } }, error: null }), signOut: async () => ({ error: null }) },
    from: (table: string) => {
      const run = (op: string) => ({
        eq: async (column: string, value: string) => {
          calls.push(`${op} ${table} ${column}=${value}`);
          return { error: table === "player_names" ? nameError : null };
        },
      });
      return { update: () => run("update"), delete: () => run("delete") };
    },
  }),
}));

const { POST } = require("../../app/api/account/delete/route") as typeof import("../../app/api/account/delete/route");

const request = () => POST(new Request("https://www.trainingcourt.app/api/account/delete", { method: "POST" }));

describe("account deletion", () => {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  beforeEach(() => {
    calls.length = 0;
    nameError = null;
    deleteUser.mockClear();
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test";
    jest.spyOn(console, "error").mockImplementation(() => undefined);
  });
  afterAll(() => {
    process.env.SUPABASE_SERVICE_ROLE_KEY = key;
  });

  it("removes the player's name before the sign-in", async () => {
    expect((await request()).status).toBe(200);
    expect(calls).toContain("delete player_names id=player");
    expect(calls.indexOf("delete player_names id=player")).toBeLessThan(calls.indexOf("delete sign-in"));
  });

  it("keeps the sign-in when the name can't be removed, so the player can try again", async () => {
    nameError = { message: "down" };
    expect((await request()).status).toBe(500);
    expect(deleteUser).not.toHaveBeenCalled();
  });
});
