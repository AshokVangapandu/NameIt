export interface SecondaryCategory {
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

export const ICON_METADATA: readonly IconMetadata[] = [];
