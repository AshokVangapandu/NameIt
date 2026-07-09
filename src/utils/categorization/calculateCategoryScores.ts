import { CATEGORY_KEYWORDS } from "../../config/categoryKeywords";
import type { CategoryScores } from "./CategorizationTypes";

export function calculateCategoryScores(
  tokens: readonly string[],
): CategoryScores {
  const uniqueTokens = new Set(tokens.map((token) => token.toLowerCase()));

  return Object.fromEntries(
    Object.entries(CATEGORY_KEYWORDS).map(([category, keywords]) => {
      const normalizedKeywords = new Set(
        keywords.map((keyword) => keyword.toLowerCase()),
      );
      let score = 0;

      for (const token of uniqueTokens) {
        if (normalizedKeywords.has(token)) {
          score += 1;
        }
      }

      return [category, score];
    }),
  ) as CategoryScores;
}
