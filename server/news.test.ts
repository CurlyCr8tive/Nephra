// Kidney news: RSS items are filtered to kidney topics, and the fallback shown
// when every source fails contains no invented headlines or dates.
import { describe, it, expect, vi, afterEach } from "vitest";

afterEach(() => {
  vi.restoreAllMocks();
  vi.resetModules();
});

const rss = (titles: string[]) =>
  `<rss><channel>${titles
    .map((t, i) => `<item><title>${t}</title><link>https://example.test/${i}</link><description>${t}</description><pubDate>Tue, 01 Dec 2026 00:00:00 GMT</pubDate></item>`)
    .join("")}</channel></rss>`;

describe("RSS feeds", () => {
  it("keep only kidney items from feeds that cover other topics", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      new Response(rss(["New dialysis study (synthetic)", "Weight-loss surgery in teens (synthetic)", "CKD screening update (synthetic)"])),
    );
    vi.spyOn(console, "log").mockImplementation(() => {});
    const { fetchRSSFeeds } = await import("./rss-feed-service");
    const titles = (await fetchRSSFeeds()).map((a) => a.title);
    expect(titles.some((t) => /dialysis/.test(t))).toBe(true);
    expect(titles.some((t) => /CKD/.test(t))).toBe(true);
    expect(titles.some((t) => /Weight-loss/.test(t))).toBe(false);
  });
});

describe("news fallback", () => {
  it("lists real news pages without invented headlines or dates", async () => {
    vi.doMock("./perplexity-news-service", () => ({ fetchPerplexityNews: async () => [] }));
    vi.doMock("./rss-feed-service", () => ({ fetchRSSFeeds: async () => [] }));
    vi.doMock("./pubmed-service", () => ({ fetchPubMedArticles: async () => [] }));
    vi.spyOn(console, "log").mockImplementation(() => {});
    const { fetchLatestKidneyNews } = await import("./news-scraper");
    const items = await fetchLatestKidneyNews(10, true);
    expect(items.length).toBeGreaterThan(0);
    for (const a of items) {
      expect(a.sourceType).toBe("curated");
      expect(a.date).toBe("Updated regularly");
      expect(a.link).toMatch(/^https:\/\/(www\.)?(niddk\.nih\.gov|kidney\.org|kidneyfund\.org|unos\.org|cms\.gov)\//);
    }
  });
});

describe("PubMed filter", () => {
  it("drops animal and veterinary studies", async () => {
    const { isHumanPatientResearch } = await vi.importActual<typeof import("./pubmed-service")>("./pubmed-service");
    expect(isHumanPatientResearch({ title: "Survival in dogs with azotemia", journal: "J Vet Intern Med" })).toBe(false);
    expect(isHumanPatientResearch({ title: "Kidney fibrosis in mice", journal: "Adv Sci" })).toBe(false);
    expect(isHumanPatientResearch({ title: "Kidney outcomes in the All of Us cohort", journal: "Eur J Clin Invest" })).toBe(true);
  });
});
