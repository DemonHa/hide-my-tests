import { describe, expect, test } from "bun:test";
import {
  defaultPatterns,
  defaultSettings,
  normalizeMode,
  normalizePatterns,
  normalizeSettings,
} from "./settings";

describe("normalizePatterns", () => {
  test("trims, removes empty lines, and deduplicates patterns", () => {
    expect(normalizePatterns(" **/*.test.ts \n\n**/*.test.ts\n**/*.spec.ts ")).toEqual([
      "**/*.test.ts",
      "**/*.spec.ts",
    ]);
  });

  test("falls back to defaults when no patterns are provided", () => {
    expect(normalizePatterns("\n  \n")).toEqual(defaultPatterns);
  });
});

describe("normalizeMode", () => {
  test("keeps markViewed and defaults other values to filter", () => {
    expect(normalizeMode("markViewed")).toBe("markViewed");
    expect(normalizeMode("other")).toBe("filter");
  });
});

describe("normalizeSettings", () => {
  test("fills missing settings from defaults", () => {
    expect(normalizeSettings({ patterns: ["**/*.spec.ts"] })).toEqual({
      ...defaultSettings,
      patterns: ["**/*.spec.ts"],
    });
  });
});
