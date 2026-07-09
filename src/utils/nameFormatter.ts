export interface NameFormatterConfig {
  prefixes?: readonly string[];
  suffixes?: readonly string[];
  fallback?: string;
}

const DEFAULT_PREFIXES = [
  "ic",
  "icon",
  "mdi",
  "material",
  "tabler",
  "lucide",
  "hero",
  "fa",
  "ri",
] as const;
const DEFAULT_SUFFIXES = ["icon"] as const;
const DEFAULT_FALLBACK = "Untitled Icon";
const DUPLICATE_SUFFIX_PATTERN = /^(.*\S)\s+(\d+)$/;
const SEMANTIC_TRAILING_NUMBER_BASES = new Set(["wifi", "wi fi", "iphone"]);

function normalizeSeparators(value: string): string {
  return value.replace(/[-_/.]+/g, " ");
}

function collapseSpaces(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function normalizeToken(value: string): string {
  return collapseSpaces(normalizeSeparators(value)).toLowerCase();
}

function shouldPreserveTrailingNumber(baseName: string): boolean {
  return SEMANTIC_TRAILING_NUMBER_BASES.has(normalizeToken(baseName));
}

function removeLeadingTokens(value: string, tokens: readonly string[]): string {
  const words = value.split(" ");
  const normalizedTokens = new Set(tokens.map(normalizeToken).filter(Boolean));

  while (words.length > 0 && normalizedTokens.has(words[0].toLowerCase())) {
    words.shift();
  }

  return words.join(" ");
}

function removeTrailingTokens(
  value: string,
  tokens: readonly string[],
): string {
  const words = value.split(" ");
  const normalizedTokens = new Set(tokens.map(normalizeToken).filter(Boolean));

  while (
    words.length > 0 &&
    normalizedTokens.has(words[words.length - 1].toLowerCase())
  ) {
    words.pop();
  }

  return words.join(" ");
}

export function stripDuplicateNameSuffix(name: string): string {
  const normalizedName = collapseSpaces(name);
  const match = DUPLICATE_SUFFIX_PATTERN.exec(normalizedName);

  if (!match) {
    return normalizedName;
  }

  const [, baseName] = match;

  return shouldPreserveTrailingNumber(baseName) ? normalizedName : baseName;
}

function toTitleCase(value: string): string {
  return value
    .toLowerCase()
    .split(" ")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function formatIconName(
  name: string,
  config: NameFormatterConfig = {},
): string {
  const prefixes = config.prefixes ?? DEFAULT_PREFIXES;
  const suffixes = config.suffixes ?? DEFAULT_SUFFIXES;
  const fallback = config.fallback ?? DEFAULT_FALLBACK;
  const cleanedName = stripDuplicateNameSuffix(name);

  const formatted = toTitleCase(
    collapseSpaces(
      removeTrailingTokens(
        removeLeadingTokens(
          collapseSpaces(normalizeSeparators(cleanedName)),
          prefixes,
        ),
        suffixes,
      ),
    ),
  );

  return formatted.length > 0 ? formatted : fallback;
}
