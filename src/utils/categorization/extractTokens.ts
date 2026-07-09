import { normalizeIconName } from "./normalizeIconName";

export function extractTokens(iconName: string): string[] {
  const normalizedIconName = normalizeIconName(iconName);

  if (!normalizedIconName) {
    return [];
  }

  return Array.from(new Set(normalizedIconName.split(" ").filter(Boolean)));
}
