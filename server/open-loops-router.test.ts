// Open loops API: ownership and validation. Storage is mocked; data is synthetic.

import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";

const store = vi.hoisted(() => ({
  getOpenLoops: vi.fn(),
  createOpenLoop: vi.fn(),
  updateOpenLoop: vi.fn(),
  deleteOpenLoop: vi.fn(),
}));
vi.mock("./storage", () => ({ storage: store }));

const ME = 101;
const OTHER = 202;
let server: Server;
let base = "";

beforeAll(async () => {
  const express = (await import("express")).default;
  const router = (await import("./open-loops-router")).default;
  const app = express();
  app.use(express.json());
  app.use((req: any, _res, next) => {
    const id = req.get("x-test-user");
    req.isAuthenticated = () => !!id;
    if (id) req.user = { id: Number(id) };
    next();
  });
  app.use("/api/open-loops", router);
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((r) => server.once("listening", () => r()));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  server.closeAllConnections();
  await new Promise<void>((r) => server.close(() => r()));
});

beforeEach(() => {
  for (const fn of Object.values(store)) fn.mockReset();
});

function call(method: string, path: string, opts: { user?: number; body?: unknown } = {}) {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (opts.user) headers["x-test-user"] = String(opts.user);
  return fetch(`${base}/api/open-loops${path}`, {
    method,
    headers,
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
}

describe("open loops API", () => {
  it.each([
    ["GET", ""],
    ["POST", ""],
    ["PATCH", "/1"],
    ["DELETE", "/1"],
  ])("%s signed out → 401", async (method, path) => {
    const res = await call(method, path, { body: method === "GET" || method === "DELETE" ? undefined : {} });
    expect(res.status).toBe(401);
    expect(Object.values(store).every((fn) => fn.mock.calls.length === 0)).toBe(true);
  });

  it("lists only the signed-in user's loops", async () => {
    store.getOpenLoops.mockResolvedValue([]);
    const res = await call("GET", "", { user: ME });
    expect(res.status).toBe(200);
    expect(store.getOpenLoops).toHaveBeenCalledWith(ME);
  });

  it("creates for the signed-in user even if the body names someone else", async () => {
    store.createOpenLoop.mockResolvedValue({ id: 1 });
    const res = await call("POST", "", {
      user: ME,
      body: { userId: OTHER, title: "Call insurance about prior authorization", category: "access" },
    });
    expect(res.status).toBe(201);
    expect(store.createOpenLoop).toHaveBeenCalledTimes(1);
    const [uid, data] = store.createOpenLoop.mock.calls[0];
    expect(uid).toBe(ME);
    expect(data).not.toHaveProperty("userId");
    expect(data).toMatchObject({ title: "Call insurance about prior authorization", category: "access", status: "open" });
  });

  it("rejects a missing title and unknown categories", async () => {
    expect((await call("POST", "", { user: ME, body: { title: "  " } })).status).toBe(400);
    expect((await call("POST", "", { user: ME, body: { title: "x", category: "billing" } })).status).toBe(400);
    expect(store.createOpenLoop).not.toHaveBeenCalled();
  });

  it("parses due dates", async () => {
    store.createOpenLoop.mockResolvedValue({ id: 1 });
    await call("POST", "", { user: ME, body: { title: "Lab results", dueDate: "2026-12-10T12:00:00.000Z" } });
    expect(store.createOpenLoop.mock.calls[0][1].dueDate).toBeInstanceOf(Date);
  });

  it("updates are scoped to the owner; another user's loop looks missing", async () => {
    store.updateOpenLoop.mockResolvedValue(undefined);
    const res = await call("PATCH", "/55", { user: ME, body: { status: "resolved", outcome: "Approved" } });
    expect(res.status).toBe(404);
    expect(store.updateOpenLoop).toHaveBeenCalledWith(ME, 55, { status: "resolved", outcome: "Approved" });
  });

  it("refuses to move a loop to another user", async () => {
    const res = await call("PATCH", "/55", { user: ME, body: { userId: OTHER } });
    expect(res.status).toBe(400);
    expect(store.updateOpenLoop).not.toHaveBeenCalled();
  });

  it("deletes only the owner's loop", async () => {
    store.deleteOpenLoop.mockResolvedValue(false);
    expect((await call("DELETE", "/55", { user: ME })).status).toBe(404);
    expect(store.deleteOpenLoop).toHaveBeenCalledWith(ME, 55);
    store.deleteOpenLoop.mockResolvedValue(true);
    expect((await call("DELETE", "/56", { user: ME })).status).toBe(204);
  });

  it("treats non-numeric ids as not found", async () => {
    expect((await call("PATCH", "/abc", { user: ME, body: {} })).status).toBe(404);
    expect((await call("DELETE", "/-1", { user: ME })).status).toBe(404);
  });
});
