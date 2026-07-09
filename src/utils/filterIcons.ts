export interface SearchableIconReference {
  name: string;
  normalizedName: string;
  tokens: readonly string[];
  primaryCategory: string;
  matchedKeywords: readonly string[];
}

export interface SearchableIconCategory<TIcon extends SearchableIconReference> {
  name: string;
  count: number;
  icons: readonly TIcon[];
}

function normalizeSearchValue(value: string): string {
  return value.trim().toLowerCase();
}

function iconMatchesSearch(
  icon: SearchableIconReference,
  categoryName: string,
  searchValue: string,
): boolean {
  return (
    icon.name.toLowerCase().includes(searchValue) ||
    icon.normalizedName.includes(searchValue) ||
    icon.primaryCategory.toLowerCase().includes(searchValue) ||
    categoryName.toLowerCase().includes(searchValue) ||
    icon.tokens.some((token) => token.includes(searchValue)) ||
    icon.matchedKeywords.some((keyword) =>
      keyword.toLowerCase().includes(searchValue),
    )
  );
}

export function filterIconCategories<
  TIcon extends SearchableIconReference,
  TCategory extends SearchableIconCategory<TIcon>,
>(categories: readonly TCategory[], searchQuery: string): TCategory[] {
  const searchValue = normalizeSearchValue(searchQuery);

  if (!searchValue) {
    return [...categories];
  }

  return categories
    .map((category) => {
      const icons = category.icons.filter((icon) =>
        iconMatchesSearch(icon, category.name, searchValue),
      );

      return {
        ...category,
        count: icons.length,
        icons,
      } as TCategory;
    })
    .filter((category) => category.icons.length > 0);
}
