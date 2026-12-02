// /api/me/preferences: auth and validation. Storage is mocked; data is synthetic.

import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";

const store = vi.hoisted(() => ({ updateUser: vi.fn() }));
vi.mock("./storage", () => ({ storage: store }));

let server: Server;
let base = "";

beforeAll(async () => {
  const express = (await import("express")).default;
  const router = (await import("./preferences-router")).default;
  const app = express();
  app.use(express.json());
  app.use((req: any, _res, next) => {
    const id = req.get("x-test-user");
    req.isAuthenticated = () => !!id;
    if (id) req.user = { id: Number(id) };
    next();
  });
  app.use("/api/me/preferences", router);
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((r) => server.once("listening", () => r()));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/me/preferences`;
});

afterAll(async () => {
  server.closeAllConnections();
  await new Promise<void>((r) => server.close(() => r()));
});

beforeEach(() => store.updateUser.mockReset());

const put = (body: unknown, user?: number) =>
  fetch(base, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...(user ? { "x-test-user": String(user) } : {}) },
    body: JSON.stringify(body),
  });

describe("preferences API", () => {
  it("requires sign-in", async () => {
    expect((await put({ energyMode: "essential" })).status).toBe(401);
    expect(store.updateUser).not.toHaveBeenCalled();
  });

  it("saves a valid energy mode for the signed-in user only", async () => {
    store.updateUser.mockResolvedValue({ id: 101, energyMode: "essential" });
    const res = await put({ energyMode: "essential" }, 101);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ energyMode: "essential" });
    expect(store.updateUser).toHaveBeenCalledWith(101, { energyMode: "essential" });
  });

  it("rejects unknown modes and any other profile fields", async () => {
    expect((await put({ energyMode: "turbo" }, 101)).status).toBe(400);
    expect((await put({ energyMode: "standard", insuranceProvider: "x" }, 101)).status).toBe(400);
    expect((await put({ energyMode: "standard", id: 202 }, 101)).status).toBe(400);
    expect(store.updateUser).not.toHaveBeenCalled();
  });
});
