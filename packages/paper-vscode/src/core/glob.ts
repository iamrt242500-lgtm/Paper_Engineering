export function sanitizeGlobList(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

export function mergeGlobPatterns(basePatterns: string[], extraPatterns?: string[]): string[] {
  const merged = new Set<string>(sanitizeGlobList(basePatterns));

  for (const pattern of sanitizeGlobList(extraPatterns)) {
    merged.add(pattern);
  }

  return [...merged];
}

export function buildGlobUnionExpression(patterns: string[]): string {
  const normalized = sanitizeGlobList(patterns);
  if (normalized.length === 0) {
    return "";
  }

  if (normalized.length === 1) {
    return normalized[0];
  }

  return `{${normalized.join(",")}}`;
}
