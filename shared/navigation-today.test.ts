import { describe, it, expect } from "vitest";
import { NAV_SECTIONS, sectionForPath } from "./navigation";
import { chooseNextStep } from "./today";

describe("navigation", () => {
  it("has exactly the six planned destinations in order", () => {
    expect(NAV_SECTIONS.map((s) => s.label)).toEqual(["Today", "My Health", "Insights", "Care", "Access", "Support"]);
  });

  it.each([
    ["/", "today"],
    ["/today", "today"],
    ["/dashboard", "today"],
    ["/track?tab=log", "health"],
    ["/log-history", "health"],
    ["/transplant", "health"],
    ["/documents", "health"],
    ["/insights", "insights"],
    ["/trends", "insights"],
    ["/care", "care"],
    ["/loops", "care"],
    ["/chat", "care"],
    ["/access", "access"],
    ["/journal", "support"],
    ["/education/", "support"],
  ])("%s belongs to %s", (path, section) => {
    expect(sectionForPath(path)).toBe(section);
  });

  it("doesn't match on a shared prefix alone", () => {
    expect(sectionForPath("/logout")).toBeNull();
    expect(sectionForPath("/profile")).toBeNull();
  });

  it("every old bottom-nav destination is still reachable from a section", () => {
    for (const old of ["/track", "/journal", "/education", "/transplant"]) {
      expect(sectionForPath(old)).not.toBeNull();
    }
  });
});

describe("Today's suggested next step", () => {
  const NOW = new Date(2026, 11, 2, 15, 0);

  it("suggests the most overdue follow-up first", () => {
    const step = chooseNextStep({
      now: NOW,
      lastReadingAt: NOW,
      loops: [
        { id: 1, title: "Dietitian referral", status: "open", dueDate: new Date(2026, 10, 28) },
        { id: 2, title: "Insurance renewal form", status: "waiting", dueDate: new Date(2026, 10, 20) },
      ],
    });
    expect(step.kind).toBe("follow-up");
    expect(step.title).toBe("Follow up: Insurance renewal form");
    expect(step.detail).toContain("1 more is also past due");
  });

  it("suggests logging when nothing has been logged today", () => {
    expect(chooseNextStep({ now: NOW, loops: [], lastReadingAt: new Date(2026, 11, 1, 20) }).kind).toBe("log");
    expect(chooseNextStep({ now: NOW, loops: [], lastReadingAt: null }).kind).toBe("log");
  });

  it("says you're caught up otherwise — no streaks or nagging", () => {
    const step = chooseNextStep({ now: NOW, loops: [], lastReadingAt: new Date(2026, 11, 2, 8) });
    expect(step.kind).toBe("rest");
    expect(step.title).not.toMatch(/streak|missed|behind/i);
  });

  it("ignores closed and not-yet-due loops", () => {
    const step = chooseNextStep({
      now: NOW,
      lastReadingAt: NOW,
      loops: [
        { id: 1, title: "Old", status: "resolved", dueDate: new Date(2026, 0, 1) },
        { id: 2, title: "Later", status: "open", dueDate: new Date(2026, 11, 20) },
      ],
    });
    expect(step.kind).toBe("rest");
  });
});
