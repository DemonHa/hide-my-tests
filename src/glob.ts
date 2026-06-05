const regexSpecialChars = /[|\\{}()[\]^$+?.]/g;

function escapeRegex(value: string) {
  return value.replace(regexSpecialChars, "\\$&");
}

function expandBrace(value: string) {
  const parts = value.split(",").map((part) => escapeRegex(part.trim()));
  return `(?:${parts.join("|")})`;
}

export function normalizePath(path: string) {
  return path.trim().replace(/\\/g, "/").replace(/^\.?\//, "");
}

export function globToRegExp(pattern: string): RegExp {
  const normalized = normalizePath(pattern);
  let source = "";

  for (let index = 0; index < normalized.length; index += 1) {
    const char = normalized[index];
    const next = normalized[index + 1];

    if (char === "*" && next === "*") {
      const afterGlobstar = normalized[index + 2];
      if (afterGlobstar === "/") {
        source += "(?:.*/)?";
        index += 2;
      } else {
        source += ".*";
        index += 1;
      }
      continue;
    }

    if (char === "*") {
      source += "[^/]*";
      continue;
    }

    if (char === "?") {
      source += "[^/]";
      continue;
    }

    if (char === "{") {
      const closeIndex = normalized.indexOf("}", index + 1);
      if (closeIndex !== -1) {
        source += expandBrace(normalized.slice(index + 1, closeIndex));
        index = closeIndex;
        continue;
      }
    }

    source += escapeRegex(char ?? "");
  }

  return new RegExp(`^${source}$`);
}

export function createPathMatcher(patterns: string[]) {
  const matchers = patterns.map((pattern) => globToRegExp(pattern));

  return (path: string) => {
    const normalized = normalizePath(path);
    const candidates = new Set([
      normalized,
      normalized.split("/").at(-1) ?? normalized,
      ...normalized.split(/[\s"'`<>()\[\]{}]+/).filter(Boolean),
    ]);

    return matchers.some((matcher) =>
      Array.from(candidates).some((candidate) => {
        const normalizedCandidate = normalizePath(candidate);
        const basename = normalizedCandidate.split("/").at(-1) ?? normalizedCandidate;

        return matcher.test(normalizedCandidate) || matcher.test(basename);
      }),
    );
  };
}
