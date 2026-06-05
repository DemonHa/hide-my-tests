import { describe, expect, test } from "bun:test";
import { createPathMatcher, globToRegExp, normalizePath } from "./glob";

describe("normalizePath", () => {
  test("normalizes slashes and leading relative markers", () => {
    expect(normalizePath("./src\\button.test.ts")).toBe("src/button.test.ts");
  });
});

describe("globToRegExp", () => {
  test("matches globstars across directories", () => {
    const matcher = globToRegExp("**/*.test.ts");

    expect(matcher.test("button.test.ts")).toBe(true);
    expect(matcher.test("src/components/button.test.ts")).toBe(true);
    expect(matcher.test("src/components/button.ts")).toBe(false);
  });

  test("supports simple brace alternates", () => {
    const matcher = globToRegExp("**/*.{test,spec}.tsx");

    expect(matcher.test("src/button.test.tsx")).toBe(true);
    expect(matcher.test("src/button.spec.tsx")).toBe(true);
    expect(matcher.test("src/button.story.tsx")).toBe(false);
  });
});

describe("createPathMatcher", () => {
  test("matches default test file patterns", () => {
    const matches = createPathMatcher(["**/*.test.ts", "**/*.test.tsx"]);

    expect(matches("src/github.test.ts")).toBe(true);
    expect(matches("src/github.test.tsx")).toBe(true);
    expect(matches("emitters/typescript/src/emit-sdk.test.ts")).toBe(true);
    expect(matches("src/github.ts")).toBe(false);
  });

  test("also matches basename-only globs against full paths", () => {
    const matches = createPathMatcher(["*.test.ts"]);

    expect(matches("src/github.test.ts")).toBe(true);
  });

  test("matches paths embedded in GitHub header text", () => {
    const matches = createPathMatcher(["**/*.test.ts"]);

    expect(
      matches("emitters/typescript/src/emit-sdk.test.ts Viewed 1 change")
    ).toBe(true);
  });
});
