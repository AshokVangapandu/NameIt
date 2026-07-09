import type { CATEGORY_KEYWORDS } from "../../config/categoryKeywords";

export interface CategorizedToken {
  original: string;
  normalized: string;
  tokens: string[];
}

export type CategoryScore = number;

export type CategoryScores = Record<
  keyof typeof CATEGORY_KEYWORDS,
  CategoryScore
>;

export interface MatchedCategoryScore {
  score: number;
  matchedKeywords: string[];
}

export interface CategoryMatchResult {
  [category: string]: MatchedCategoryScore;
}

export interface SecondaryCategoryMatch extends MatchedCategoryScore {
  category: string;
}

export interface BestCategoryResult {
  primaryCategory: string;
  primaryScore: number;
  matchedKeywords: string[];
  secondaryCategories: SecondaryCategoryMatch[];
}
