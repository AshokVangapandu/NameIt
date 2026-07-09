import type {
  BestCategoryResult,
  CategoryMatchResult,
  SecondaryCategoryMatch,
} from "./CategorizationTypes";

function toSecondaryCategory(
  category: string,
  score: number,
  matchedKeywords: readonly string[],
): SecondaryCategoryMatch {
  return {
    category,
    score,
    matchedKeywords: [...matchedKeywords],
  };
}

export function resolveBestCategory(
  categoryMatches: CategoryMatchResult,
): BestCategoryResult | null {
  const rankedCategories = Object.entries(categoryMatches)
    .filter(([, match]) => match.score > 0)
    .sort(([, leftMatch], [, rightMatch]) => rightMatch.score - leftMatch.score);

  const [primaryMatch, ...secondaryMatches] = rankedCategories;

  if (!primaryMatch) {
    return null;
  }

  const [primaryCategory, { score: primaryScore, matchedKeywords }] =
    primaryMatch;

  return {
    primaryCategory,
    primaryScore,
    matchedKeywords: [...matchedKeywords],
    secondaryCategories: secondaryMatches.map(([category, match]) =>
      toSecondaryCategory(category, match.score, match.matchedKeywords),
    ),
  };
}
