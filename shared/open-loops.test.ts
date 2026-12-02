import { describe, it, expect } from "vitest";
import { isOverdue, sortForToday, isActive } from "./open-loops";

const NOW = new Date(2026, 11, 2, 15, 0); // Dec 2, 2026, 3pm local

describe("isOverdue", () => {
  it("is true only for active loops due before today", () => {
    expect(isOverdue({ id: 1, status: "open", dueDate: new Date(2026, 11, 1, 12) }, NOW)).toBe(true);
    expect(isOverdue({ id: 1, status: "waiting", dueDate: new Date(2026, 10, 20) }, NOW)).toBe(true);
  });
  it("is false for today, the future, no date, or closed loops", () => {
    expect(isOverdue({ id: 1, status: "open", dueDate: new Date(2026, 11, 2, 9) }, NOW)).toBe(false);
    expect(isOverdue({ id: 1, status: "open", dueDate: new Date(2026, 11, 9) }, NOW)).toBe(false);
    expect(isOverdue({ id: 1, status: "open", dueDate: null }, NOW)).toBe(false);
    expect(isOverdue({ id: 1, status: "resolved", dueDate: new Date(2026, 0, 1) }, NOW)).toBe(false);
  });
  it("accepts ISO strings from the API", () => {
    expect(isOverdue({ id: 1, status: "open", dueDate: "2026-11-30T17:00:00.000Z" }, NOW)).toBe(true);
  });
});

describe("sortForToday", () => {
  it("puts overdue first, then nearest due, then undated by most recent update", () => {
    const loops = [
      { id: 1, status: "open", dueDate: null, updatedAt: new Date(2026, 11, 1) },
      { id: 2, status: "open", dueDate: new Date(2026, 11, 10), updatedAt: null },
      { id: 3, status: "open", dueDate: new Date(2026, 10, 25), updatedAt: null },
      { id: 4, status: "resolved", dueDate: new Date(2026, 10, 1), updatedAt: null },
      { id: 5, status: "waiting", dueDate: new Date(2026, 11, 4), updatedAt: null },
      { id: 6, status: "open", dueDate: null, updatedAt: new Date(2026, 11, 2) },
    ];
    expect(sortForToday(loops, NOW).map((l) => l.id)).toEqual([3, 5, 2, 6, 1]);
  });
  it("drops closed loops", () => {
    expect(isActive({ status: "dropped" })).toBe(false);
    expect(sortForToday([{ id: 1, status: "dropped" }], NOW)).toEqual([]);
  });
});
