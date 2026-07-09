export interface LibrarySettings {
  cardSize: number;
  iconSize: number;
  labelSize: number;
  labelWeight: number;
  verticalGap: number;
  strokeWidth: number;
  gridGap: number;
  categoryGap: number;
  cornerRadius: number;
  cardPadding: number;
  borderWidth: number;
  iconColor: string;
  textColor: string;
  borderColor: string;
  cardBackground: string;
}

export const DEFAULT_LIBRARY_SETTINGS: LibrarySettings = {
  cardSize: 112,
  iconSize: 32,
  labelSize: 12,
  labelWeight: 600,
  verticalGap: 8,
  strokeWidth: 2,
  gridGap: 16,
  categoryGap: 40,
  cornerRadius: 12,
  cardPadding: 16,
  borderWidth: 1,
  iconColor: "#333333",
  textColor: "#676767",
  borderColor: "#E5E7EB",
  cardBackground: "#FFFFFF",
};

export const LIBRARY_NUMERIC_LIMITS = {
  cardSize: { min: 80, max: 160, step: 4 },
  iconSize: { min: 16, max: 64, step: 2 },
  labelSize: { min: 8, max: 32, step: 1 },
  labelWeight: { min: 100, max: 900, step: 100 },
  verticalGap: { min: 0, max: 40, step: 1 },
  strokeWidth: { min: 0.5, max: 5, step: 0.5 },
  gridGap: { min: 0, max: 40, step: 1 },
  categoryGap: { min: 0, max: 80, step: 4 },
  cornerRadius: { min: 0, max: 32, step: 1 },
  cardPadding: { min: 0, max: 32, step: 1 },
  borderWidth: { min: 0, max: 4, step: 0.5 },
} as const;

export type LibraryNumericSettingKey = keyof typeof LIBRARY_NUMERIC_LIMITS;
export type LibraryColorSettingKey =
  | "iconColor"
  | "textColor"
  | "borderColor"
  | "cardBackground";

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function normalizeColor(value: string, fallback: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(value) ? value.toUpperCase() : fallback;
}

export function isLibrarySettings(value: unknown): value is LibrarySettings {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const settings = value as Record<string, unknown>;

  return (
    Object.keys(LIBRARY_NUMERIC_LIMITS).every(
      (key) => typeof settings[key] === "number",
    ) &&
    typeof settings.iconColor === "string" &&
    typeof settings.textColor === "string" &&
    typeof settings.borderColor === "string" &&
    typeof settings.cardBackground === "string"
  );
}

export function normalizeLibrarySettings(
  settings: LibrarySettings,
): LibrarySettings {
  const normalized = { ...settings };

  for (const key of Object.keys(
    LIBRARY_NUMERIC_LIMITS,
  ) as LibraryNumericSettingKey[]) {
    const limits = LIBRARY_NUMERIC_LIMITS[key];
    normalized[key] = clamp(settings[key], limits.min, limits.max);
  }

  normalized.iconColor = normalizeColor(
    settings.iconColor,
    DEFAULT_LIBRARY_SETTINGS.iconColor,
  );
  normalized.textColor = normalizeColor(
    settings.textColor,
    DEFAULT_LIBRARY_SETTINGS.textColor,
  );
  normalized.borderColor = normalizeColor(
    settings.borderColor,
    DEFAULT_LIBRARY_SETTINGS.borderColor,
  );
  normalized.cardBackground = normalizeColor(
    settings.cardBackground,
    DEFAULT_LIBRARY_SETTINGS.cardBackground,
  );

  return normalized;
}
