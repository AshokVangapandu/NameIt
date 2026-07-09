import type { IconMetadata } from "../config/iconMetadata";

export interface AvailableLibraryIcon {
  id: string;
  name: string;
}

export interface MetadataIconReference {
  id: string;
  metadataId: string;
  name: string;
  normalizedName: string;
  tokens: string[];
  primaryCategory: string;
  matchedKeywords: string[];
}

export interface MetadataIconCategory {
  id: string;
  name: string;
  count: number;
  icons: MetadataIconReference[];
}

function compareNames(left: string, right: string): number {
  return (
    left.localeCompare(right, undefined, { sensitivity: "base" }) ||
    left.localeCompare(right)
  );
}

function createIconLookup(
  icons: readonly AvailableLibraryIcon[],
  getKey: (icon: AvailableLibraryIcon) => string,
): ReadonlyMap<string, AvailableLibraryIcon> {
  const lookup = new Map<string, AvailableLibraryIcon>();

  for (const icon of icons) {
    const key = getKey(icon);

    if (!lookup.has(key)) {
      lookup.set(key, icon);
    }
  }

  return lookup;
}

export function groupIconMetadata(
  metadata: readonly IconMetadata[],
  availableIcons: readonly AvailableLibraryIcon[],
): MetadataIconCategory[] {
  const availableIconById = createIconLookup(
    availableIcons,
    (icon) => icon.id,
  );
  const availableIconByName = createIconLookup(
    availableIcons,
    (icon) => icon.name,
  );
  const categoriesByName = new Map<string, MetadataIconCategory>();

  for (const iconMetadata of metadata) {
    const availableIcon =
      availableIconById.get(iconMetadata.id) ??
      availableIconByName.get(iconMetadata.name);

    if (!availableIcon) {
      continue;
    }

    const category =
      categoriesByName.get(iconMetadata.primaryCategory) ??
      {
        id: iconMetadata.primaryCategory,
        name: iconMetadata.primaryCategory,
        count: 0,
        icons: [],
      };

    category.icons.push({
      id: availableIcon.id,
      metadataId: iconMetadata.id,
      name: iconMetadata.name,
      normalizedName: iconMetadata.normalizedName,
      tokens: [...iconMetadata.tokens],
      primaryCategory: iconMetadata.primaryCategory,
      matchedKeywords: [...iconMetadata.matchedKeywords],
    });
    category.count = category.icons.length;
    categoriesByName.set(category.name, category);
  }

  return Array.from(categoriesByName.values())
    .map((category) => ({
      ...category,
      icons: [...category.icons].sort((left, right) =>
        compareNames(left.name, right.name),
      ),
    }))
    .filter((category) => category.icons.length > 0)
    .sort((left, right) => compareNames(left.name, right.name));
}
