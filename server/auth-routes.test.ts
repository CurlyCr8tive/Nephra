// Integration tests: every route that touches user data must refuse signed-out
// requests (401) and requests for another user's records (403).
//
// The database, storage layer, and Supabase are mocked, so these tests never
// touch a real database. All data is synthetic.

import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";

vi.mock("./db", () => ({ db: {}, pool: { connect: vi.fn() } }));

vi.mock("./supabase-service", async () => {
  const fn = () => vi.fn(async () => ({ data: [], error: null }));
  // Chainable fake query builder that resolves to an empty result when awaited.
  const query: any = new Proxy(
    {},
    {
      get: (_t, prop) =>
        prop === "then"
          ? (resolve: (v: unknown) => void) => resolve({ data: [], error: null })
          : () => query,
    },
  );
  return {
    supabase: { from: () => query },
    checkSupabaseConnection: fn(),
    getJournalEntries: fn(),
    saveJournalEntry: fn(),
    getHealthLogs: fn(),
    saveHealthLog: fn(),
    getChatHistory: fn(),
    saveChatLog: fn(),
    getEducationArticles: fn(),
    searchEducationArticles: fn(),
    default: {},
  };
});

vi.mock("./storage", async () => {
  const session = (await import("express-session")).default;
  const calls: string[] = [];
  const storage: any = new Proxy(
    { sessionStore: new session.MemoryStore() },
    {
      get(target: any, prop: string) {
        if (prop in target) return target[prop];
        if (prop === "then") return undefined;
        return async () => {
          calls.push(prop);
          return [];
        };
      },
    },
  );
  return { storage, updateHealthMetrics: async () => ({}), __calls: calls };
});

const ME = 101; // synthetic signed-in user
const OTHER = 202; // synthetic other user

let server: Server;
let base = "";

beforeAll(async () => {
  process.env.SESSION_SECRET = "test-secret";
  // Never call real AI providers from tests: fake keys fail fast at the provider.
  process.env.OPENAI_API_KEY = "test-key";
  for (const k of ["PERPLEXITY_API_KEY", "ANTHROPIC_API_KEY", "GEMINI_API_KEY", "GOOGLE_API_KEY"]) delete process.env[k];
  const express = (await import("express")).default;
  const { registerRoutes } = await import("./routes");
  const app = express();
  app.use(express.json());
  // Test-only sign-in: the header names the signed-in user.
  app.use((req: any, _res, next) => {
    const id = req.get("x-test-user");
    if (id) req.user = { id: Number(id), username: `synthetic${id}` };
    next();
  });
  server = await registerRoutes(app);
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", () => r()));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  server.closeAllConnections();
  await new Promise<void>((r) => server.close(() => r()));
});

function call(method: string, path: string, opts: { user?: number; body?: unknown } = {}) {
  const headers: Record<string, string> = { Origin: base, "Content-Type": "application/json" };
  if (opts.user) headers["x-test-user"] = String(opts.user);
  return fetch(base + path, {
    method,
    headers,
    body: method === "GET" ? undefined : JSON.stringify(opts.body ?? {}),
  });
}

// [method, path] for every route that reads or writes a user's data.
const PROTECTED: [string, string][] = [
  ["POST", "/api/health-metrics"],
  ["GET", `/api/health-metrics/${OTHER}`],
  ["POST", "/api/emotional-check-in"],
  ["GET", `/api/emotional-check-in/${OTHER}`],
  ["GET", `/api/medication-reminders/${OTHER}`],
  ["POST", "/api/ai-chat"],
  ["GET", `/api/ai-chat/${OTHER}`],
  ["GET", `/api/transplant-progress/${OTHER}`],
  ["POST", "/api/transplant-progress"],
  ["PUT", "/api/transplant-progress/1"],
  ["POST", "/api/journal-entries"],
  ["POST", "/api/estimate-gfr"],
  ["POST", "/api/evidence-health-info"],
  ["POST", "/api/explain-medical-terms"],
  ["POST", "/api/log-health"],
  ["GET", `/api/log-health/${OTHER}`],
  ["POST", "/api/direct-health-log"],
  ["GET", "/api/health-alerts"],
  ["POST", "/api/health-alerts"],
  ["POST", "/api/ksls/calculate"],
  ["GET", `/api/ksls/history/${OTHER}`],
  ["POST", "/api/enhanced-journal/process"],
  ["POST", "/api/enhanced-journal/follow-up"],
  ["POST", "/api/ai/chat"],
  ["POST", "/api/ai/journal/process"],
  ["POST", "/api/ai/journal/save"],
  ["GET", "/api/supabase/health-logs"],
  ["GET", "/api/supabase/journal-entries"],
  ["POST", "/api/supabase/journal-entries"],
  ["GET", "/api/supabase/chat-history"],
  ["POST", "/api/objects/upload"],
  ["POST", "/api/education-resources"],
  ["GET", "/api/open-loops"],
  ["POST", "/api/open-loops"],
  ["PATCH", "/api/open-loops/1"],
  ["DELETE", "/api/open-loops/1"],
  ["PUT", "/api/me/preferences"],
];

describe("signed-out requests are refused", () => {
  it.each(PROTECTED)("%s %s → 401", async (method, path) => {
    const res = await call(method, path);
    expect(res.status).toBe(401);
  });
});

describe("signed-in users cannot reach another user's records", () => {
  const OTHER_USER_READS = PROTECTED.filter(
    ([m, p]) => m === "GET" && p.endsWith(`/${OTHER}`),
  );

  it.each(OTHER_USER_READS)("%s %s as another user → 403", async (method, path) => {
    const res = await call(method, path, { user: ME });
    expect(res.status).toBe(403);
  });

  it.each(OTHER_USER_READS.map(([m, p]) => [m, p.replace(`/${OTHER}`, `/${ME}`)]))(
    "%s %s as the owner is allowed",
    async (method, path) => {
      const res = await call(method, path, { user: ME });
      expect([401, 403]).not.toContain(res.status);
    },
  );

  it("ai-chat POST naming another user's id → 403", async () => {
    const res = await call("POST", "/api/ai-chat", {
      user: ME,
      body: { userId: OTHER, userMessage: "hello" },
    });
    expect(res.status).toBe(403);
  });

  it("/api/ai/* body naming another user's id → 403", async () => {
    const res = await call("POST", "/api/ai/journal/save", {
      user: ME,
      body: { userId: OTHER, content: "synthetic entry" },
    });
    expect(res.status).toBe(403);
  });

  it("education content can't be created by a non-admin", async () => {
    const res = await call("POST", "/api/education-resources", { user: ME, body: {} });
    expect(res.status).toBe(403);
  });
});

describe("public endpoints stay public", () => {
  it.each([
    ["GET", "/api/status/health"],
    ["GET", "/api/transplant-steps"],
    ["GET", "/api/education-resources"],
  ])("%s %s is reachable signed out", async (method, path) => {
    const res = await call(method, path);
    expect([401, 403]).not.toContain(res.status);
  });
});

describe("safety rules run server-side on every write", () => {
  it("crisis text in chat returns 988/911 guidance even if the AI call fails", async () => {
    const res = await call("POST", "/api/ai-chat", {
      user: ME,
      body: { userMessage: "I don't want to live anymore" },
    });
    expect(res.headers.get("x-nephra-safety")).toContain("crisis-language");
    const body = await res.json();
    expect(body.safetyFlags?.[0]?.id).toBe("crisis-language");
    expect(body.safetyFlags[0].resources.map((r: any) => r.href)).toContain("tel:988");
  });

  it("a crisis BP reading is flagged on save", async () => {
    const res = await call("POST", "/api/health-metrics", {
      user: ME,
      body: { systolicBP: 190, diastolicBP: 110 },
    });
    expect(res.headers.get("x-nephra-safety")).toContain("bp-crisis");
  });

  it("guidance is attached even to a refused (signed-out) request", async () => {
    const res = await call("POST", "/api/ai/journal/process", { body: { content: "I want to kill myself" } });
    expect(res.status).toBe(401);
    expect(res.headers.get("x-nephra-safety")).toContain("crisis-language");
  });

  it("ordinary text sets no safety header", async () => {
    const res = await call("POST", "/api/ai-chat", { user: ME, body: { userMessage: "what is creatinine?" } });
    expect(res.headers.get("x-nephra-safety")).toBeNull();
  });
});

describe("account creation", () => {
  it("POST /api/users no longer exists (accounts come only from /api/register)", async () => {
    const res = await call("POST", "/api/users", { body: { username: "synthetic", password: "x" } });
    expect(res.status).toBe(404);
  });
});
