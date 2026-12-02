// Account creation: only POST /api/register may create users, and it accepts
// only username, password, and email. Storage is mocked; data is synthetic.

import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";

const store = vi.hoisted(() => ({
  sessionStore: null as any,
  getUserByUsername: vi.fn(),
  createUser: vi.fn(),
  getUser: vi.fn(),
}));
vi.mock("./storage", async () => {
  const session = (await import("express-session")).default;
  store.sessionStore = new session.MemoryStore();
  return { storage: store };
});
vi.mock("./utils/portfolioDemo", () => ({
  PORTFOLIO_DEMO_USERNAME: "demo",
  portfolioDemoProfile: {},
  seedPortfolioDemoData: vi.fn(),
}));

let server: Server;
let base = "";

beforeAll(async () => {
  process.env.SESSION_SECRET = "test-secret";
  const express = (await import("express")).default;
  const { setupAuth } = await import("./auth");
  const app = express();
  app.use(express.json());
  setupAuth(app);
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((r) => server.once("listening", () => r()));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  server.closeAllConnections();
  await new Promise<void>((r) => server.close(() => r()));
});

beforeEach(() => {
  store.getUserByUsername.mockReset().mockResolvedValue(undefined);
  store.createUser.mockReset().mockImplementation(async (u: any) => ({ id: 7, ...u }));
  store.getUser.mockReset();
});

const post = (path: string, body: unknown) =>
  fetch(base + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: base },
    body: JSON.stringify(body),
  });

describe("POST /api/register", () => {
  it("stores only username, email, and a hashed password", async () => {
    const res = await post("/api/register", {
      username: "synthetic_user",
      password: "correct-horse",
      email: "synthetic@example.test",
      id: 1,
      authProvider: "replit",
      replitUserId: "abc",
      insuranceProvider: "injected",
    });
    expect(res.status).toBe(201);
    expect(store.createUser).toHaveBeenCalledTimes(1);
    const saved = store.createUser.mock.calls[0][0];
    expect(Object.keys(saved).sort()).toEqual(["email", "password", "username"]);
    expect(saved.username).toBe("synthetic_user");
    expect(saved.password).not.toBe("correct-horse");
    expect(saved.password).toMatch(/^[0-9a-f]+\.[0-9a-f]+$/);

    const body = await res.json();
    expect(body).not.toHaveProperty("password");
  });

  it("applies the sign-up form's rules", async () => {
    expect((await post("/api/register", { username: "ab", password: "123456" })).status).toBe(400);
    expect((await post("/api/register", { username: "abc", password: "12345" })).status).toBe(400);
    expect((await post("/api/register", { username: "abc", password: "123456", email: "nope" })).status).toBe(400);
    expect((await post("/api/register", {})).status).toBe(400);
    expect(store.createUser).not.toHaveBeenCalled();
  });

  it("email is optional", async () => {
    expect((await post("/api/register", { username: "abc", password: "123456" })).status).toBe(201);
  });

  it("refuses a username that's taken", async () => {
    store.getUserByUsername.mockResolvedValue({ id: 3, username: "taken" });
    expect((await post("/api/register", { username: "taken", password: "123456" })).status).toBe(400);
    expect(store.createUser).not.toHaveBeenCalled();
  });
});
