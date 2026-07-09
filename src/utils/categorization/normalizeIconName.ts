const ICON_NAME_SEPARATOR_PATTERN = /[-_/.]+/g;
const WHITESPACE_PATTERN = /\s+/g;

export function normalizeIconName(iconName: string): string {
  return iconName
    .toLowerCase()
    .replace(ICON_NAME_SEPARATOR_PATTERN, " ")
    .replace(WHITESPACE_PATTERN, " ")
    .trim();
}
