import { CATEGORY_KEYWORDS } from "../../config/categoryKeywords";
import type {
  CategoryMatchResult,
  MatchedCategoryScore,
} from "./CategorizationTypes";

function matchCategoryKeywords(
  tokens: ReadonlySet<string>,
  keywords: readonly string[],
): MatchedCategoryScore {
  const keywordByNormalizedValue = new Map(
    keywords.map((keyword) => [keyword.toLowerCase(), keyword]),
  );
  const matchedKeywords: string[] = [];

  for (const token of tokens) {
    const matchedKeyword = keywordByNormalizedValue.get(token);

    if (matchedKeyword) {
      matchedKeywords.push(matchedKeyword);
    }
  }

  return {
    score: matchedKeywords.length,
    matchedKeywords,
  };
}

export function calculateCategoryMatches(
  tokens: readonly string[],
): CategoryMatchResult {
  const uniqueTokens = new Set(tokens.map((token) => token.toLowerCase()));

  return Object.fromEntries(
    Object.entries(CATEGORY_KEYWORDS).map(([category, keywords]) => [
      category,
      matchCategoryKeywords(uniqueTokens, keywords),
    ]),
  );
}
