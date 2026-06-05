import type { ExtensionMode, ExtensionSettings } from "./types";

export const defaultPatterns = ["**/*.test.ts", "**/*.test.tsx"];

export const defaultSettings: ExtensionSettings = {
  patterns: defaultPatterns,
  mode: "filter",
  autoRun: false,
  showBadge: true,
  confirmBeforeMarkViewed: true,
};

export function normalizePatterns(input: string | string[]): string[] {
  const values = Array.isArray(input) ? input : input.split(/\r?\n/);
  const seen = new Set<string>();
  const patterns: string[] = [];

  for (const value of values) {
    const pattern = value.trim();
    if (!pattern || seen.has(pattern)) {
      continue;
    }

    seen.add(pattern);
    patterns.push(pattern);
  }

  return patterns.length > 0 ? patterns : [...defaultPatterns];
}

export function normalizeMode(mode: unknown): ExtensionMode {
  return mode === "markViewed" ? "markViewed" : "filter";
}

export function normalizeSettings(value: Partial<ExtensionSettings> = {}): ExtensionSettings {
  return {
    patterns: normalizePatterns(value.patterns ?? defaultSettings.patterns),
    mode: normalizeMode(value.mode),
    autoRun: Boolean(value.autoRun),
    showBadge: value.showBadge ?? defaultSettings.showBadge,
    confirmBeforeMarkViewed:
      value.confirmBeforeMarkViewed ?? defaultSettings.confirmBeforeMarkViewed,
  };
}

function getSyncStorage() {
  return globalThis.chrome?.storage?.sync;
}

export async function loadSettings(): Promise<ExtensionSettings> {
  const storage = getSyncStorage();
  if (!storage) {
    return defaultSettings;
  }

  const stored = await storage.get(defaultSettings);
  return normalizeSettings(stored);
}

export async function saveSettings(settings: ExtensionSettings): Promise<ExtensionSettings> {
  const normalized = normalizeSettings(settings);
  const storage = getSyncStorage();
  if (storage) {
    await storage.set(normalized);
  }

  return normalized;
}
