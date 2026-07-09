import { CATEGORY_KEYWORDS } from "../../config/categoryKeywords";
import type {
  IconMetadata,
  SecondaryCategory,
} from "../../config/iconMetadata";
import { calculateCategoryMatches } from "./calculateCategoryMatches";
import { extractTokens } from "./extractTokens";
import { normalizeIconName } from "./normalizeIconName";
import { resolveBestCategory } from "./resolveBestCategory";

export interface MetadataSourceIcon {
  id: string;
  name: string;
}

export type MetadataLogger = (message: string) => void;

const FALLBACK_CATEGORY = "Miscellaneous";
const REPORT_DIVIDER = "==================================";
const REPORT_SEPARATOR = "----------------------------------";
const noopMetadataLogger: MetadataLogger = () => undefined;

function compareIconNames(
  left: Pick<IconMetadata, "name">,
  right: Pick<IconMetadata, "name">,
): number {
  return (
    left.name.localeCompare(right.name, undefined, { sensitivity: "base" }) ||
    left.name.localeCompare(right.name)
  );
}

function copySecondaryCategory(
  secondaryCategory: SecondaryCategory,
): SecondaryCategory {
  return {
    category: secondaryCategory.category,
    score: secondaryCategory.score,
    matchedKeywords: [...secondaryCategory.matchedKeywords],
  };
}

function createIconMetadata(icon: MetadataSourceIcon): IconMetadata {
  const normalizedName = normalizeIconName(icon.name);
  const tokens = extractTokens(icon.name);
  const categoryMatches = calculateCategoryMatches(tokens);
  const resolvedCategory = resolveBestCategory(categoryMatches);

  if (!resolvedCategory) {
    return {
      id: icon.id,
      name: icon.name,
      normalizedName,
      tokens,
      primaryCategory: FALLBACK_CATEGORY,
      matchedKeywords: [],
      secondaryCategories: [],
    };
  }

  return {
    id: icon.id,
    name: icon.name,
    normalizedName,
    tokens,
    primaryCategory: resolvedCategory.primaryCategory,
    matchedKeywords: [...resolvedCategory.matchedKeywords],
    secondaryCategories: resolvedCategory.secondaryCategories.map(
      copySecondaryCategory,
    ),
  };
}

export function generateIconMetadata(
  icons: readonly MetadataSourceIcon[],
): IconMetadata[] {
  return icons.map(createIconMetadata).sort(compareIconNames);
}

function getPrimaryScore(metadata: IconMetadata): number {
  return metadata.matchedKeywords.length;
}

function getTiedSecondaryCategories(
  metadata: IconMetadata,
): SecondaryCategory[] {
  const primaryScore = getPrimaryScore(metadata);

  return metadata.secondaryCategories.filter(
    (secondaryCategory) => secondaryCategory.score === primaryScore,
  );
}

function isReviewRecommended(metadata: IconMetadata): boolean {
  return (
    metadata.primaryCategory === FALLBACK_CATEGORY ||
    getTiedSecondaryCategories(metadata).length > 0
  );
}

function getCategoryCounts(
  metadata: readonly IconMetadata[],
): ReadonlyMap<string, number> {
  const counts = new Map<string, number>(
    Object.keys(CATEGORY_KEYWORDS).map((category) => [category, 0]),
  );

  for (const icon of metadata) {
    counts.set(
      icon.primaryCategory,
      (counts.get(icon.primaryCategory) ?? 0) + 1,
    );
  }

  return counts;
}

function getTopAmbiguousIcons(
  metadata: readonly IconMetadata[],
  limit: number,
): Array<{
  metadata: IconMetadata;
  tiedCategories: SecondaryCategory[];
}> {
  return metadata
    .map((iconMetadata) => ({
      metadata: iconMetadata,
      tiedCategories: getTiedSecondaryCategories(iconMetadata),
    }))
    .filter(({ tiedCategories }) => tiedCategories.length > 0)
    .sort(
      (left, right) =>
        right.tiedCategories.length - left.tiedCategories.length ||
        compareIconNames(left.metadata, right.metadata),
    )
    .slice(0, Math.max(0, limit));
}

export function createIconMetadataSummary(
  metadata: readonly IconMetadata[],
  ambiguousIconLimit = 10,
): string {
  const categoryCounts = getCategoryCounts(metadata);
  const reviewRecommendedCount = metadata.filter(isReviewRecommended).length;
  const ambiguousIcons = getTopAmbiguousIcons(metadata, ambiguousIconLimit);
  const lines = [
    REPORT_DIVIDER,
    "Icon Metadata Generated",
    REPORT_SEPARATOR,
    `Total Icons : ${metadata.length}`,
  ];

  for (const [category, count] of categoryCounts) {
    if (count > 0) {
      lines.push(`${category} : ${count}`);
    }
  }

  lines.push(
    REPORT_SEPARATOR,
    `Review Recommended : ${reviewRecommendedCount}`,
    REPORT_DIVIDER,
  );

  if (ambiguousIcons.length > 0) {
    lines.push("", "Top Ambiguous Icons", REPORT_SEPARATOR);

    for (const { metadata: iconMetadata, tiedCategories } of ambiguousIcons) {
      lines.push(
        iconMetadata.name,
        `Primary : ${iconMetadata.primaryCategory}`,
        `Secondary : ${tiedCategories
          .map((category) => category.category)
          .join(", ")}`,
        REPORT_SEPARATOR,
      );
    }
  }

  return lines.join("\n");
}

export function printIconMetadataSummary(
  metadata: readonly IconMetadata[],
  logger: MetadataLogger = noopMetadataLogger,
): void {
  logger(createIconMetadataSummary(metadata));
}

export function formatIconMetadataModule(
  metadata: readonly IconMetadata[],
): string {
  const serializedMetadata = JSON.stringify(metadata, null, 2);

  return `export interface SecondaryCategory {
  category: string;
  score: number;
  matchedKeywords: string[];
}

export interface IconMetadata {
  id: string;
  name: string;
  normalizedName: string;
  tokens: string[];
  primaryCategory: string;
  matchedKeywords: string[];
  secondaryCategories: SecondaryCategory[];
}

export const ICON_METADATA: readonly IconMetadata[] = ${serializedMetadata};
`;
}
