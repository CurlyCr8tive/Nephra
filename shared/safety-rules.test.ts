import { describe, it, expect } from "vitest";
import { evaluateMetrics, evaluateText, rulesFor, SAFETY_RULES } from "./safety-rules";
import { evaluateRequestBody } from "../server/safety-middleware";

// All inputs are synthetic.

describe("crisis language", () => {
  it.each([
    "I've been thinking about suicide",
    "some days I want to kill myself",
    "I don't want to live like this anymore",
    "I just want to die",
    "thinking about hurting myself",
    "everyone would be better off without me",
    "I want to end my life",
  ])("flags: %s", (text) => {
    expect(evaluateText(text)).toContain("crisis-language");
  });

  it.each([
    "dialysis was long today but I'm okay",
    "my fistula site is sore",
    "I'm dying to try the new low-sodium recipe",
    "this headache is killing me",
  ])("does not flag ordinary text: %s", (text) => {
    expect(evaluateText(text)).not.toContain("crisis-language");
  });

  it("errs toward showing resources on negation", () => {
    expect(evaluateText("I'm not suicidal, just tired")).toContain("crisis-language");
  });

  it("always offers 988 and 911", () => {
    const hrefs = SAFETY_RULES["crisis-language"].resources.map((r) => r.href);
    expect(hrefs).toEqual(expect.arrayContaining(["tel:988", "sms:988", "tel:911"]));
  });
});

describe("urgent symptoms", () => {
  it.each([
    "I have chest pain since this morning",
    "it's hard to breathe when I lie down",
    "I passed out after dialysis",
    "haven't urinated since yesterday",
    "my access is bleeding and won't stop",
  ])("flags: %s", (text) => {
    expect(evaluateText(text)).toContain("urgent-symptom");
  });

  it("ignores empty or non-string input", () => {
    expect(evaluateText("")).toEqual([]);
    expect(evaluateText(undefined)).toEqual([]);
    expect(evaluateText(42 as any)).toEqual([]);
  });
});

describe("metric thresholds (match the existing client rules)", () => {
  it("BP above 180/120 is a crisis", () => {
    expect(evaluateMetrics({ systolicBP: 185, diastolicBP: 95 })).toEqual(["bp-crisis"]);
    expect(evaluateMetrics({ systolicBP: 150, diastolicBP: 125 })).toEqual(["bp-crisis"]);
  });
  it("BP above 160/100 is high", () => {
    expect(evaluateMetrics({ systolicBP: 165, diastolicBP: 90 })).toEqual(["bp-high"]);
  });
  it("BP below 90/60 is low", () => {
    expect(evaluateMetrics({ systolicBP: 85, diastolicBP: 55 })).toEqual(["bp-low"]);
  });
  it("normal BP fires nothing", () => {
    expect(evaluateMetrics({ systolicBP: 120, diastolicBP: 80 })).toEqual([]);
  });
  it("boundary values are not flagged", () => {
    expect(evaluateMetrics({ systolicBP: 180, diastolicBP: 120 })).toEqual(["bp-high"]);
    expect(evaluateMetrics({ systolicBP: 160, diastolicBP: 100 })).toEqual([]);
  });
  it("GFR below 15 and low hydration are warnings", () => {
    expect(evaluateMetrics({ estimatedGFR: 12 })).toEqual(["gfr-very-low"]);
    expect(evaluateMetrics({ hydration: 0.3 })).toEqual(["hydration-low"]);
  });
  it("accepts numeric strings and ignores garbage", () => {
    expect(evaluateMetrics({ systolicBP: "190" as any, diastolicBP: "100" as any })).toEqual(["bp-crisis"]);
    expect(evaluateMetrics({ systolicBP: "abc" as any })).toEqual([]);
    expect(evaluateMetrics(null)).toEqual([]);
  });
});

describe("rulesFor", () => {
  it("orders crisis first and drops unknown ids and duplicates", () => {
    const ids = rulesFor(["bp-high", "nope", "crisis-language", "bp-high"]).map((r) => r.id);
    expect(ids).toEqual(["crisis-language", "bp-high"]);
  });
});

describe("request body evaluation", () => {
  it("reads text fields and nested metrics", () => {
    expect(evaluateRequestBody({ userMessage: "I have chest pain" })).toEqual(["urgent-symptom"]);
    expect(evaluateRequestBody({ metrics: { systolicBP: 190, diastolicBP: 100 } })).toEqual(["bp-crisis"]);
    expect(evaluateRequestBody({ systolicBP: 190, diastolicBP: 100 })).toEqual(["bp-crisis"]);
  });
  it("ignores conversation history fields", () => {
    expect(evaluateRequestBody({ previousContext: "I want to die", prompt: "thanks" })).toEqual([]);
  });
});
