export type FontWeight = number;
export type HorizontalAlignment = "left" | "center" | "right";

export interface PluginSettings {
  fontFamily: string;
  fontWeight: FontWeight;
  fontSize: number;
  textColor: string;
  svgIconColor: string;
  strokeWidth: number;
  verticalGap: number;
  horizontalAlignment: HorizontalAlignment;
  smartOrganization: boolean;
  smartStrokeOptimization: boolean;
}

export const DEFAULT_PLUGIN_SETTINGS: PluginSettings = {
  fontFamily: "Inter",
  fontWeight: 600,
  fontSize: 12,
  textColor: "#676767",
  svgIconColor: "#333333",
  strokeWidth: 2,
  verticalGap: 8,
  horizontalAlignment: "center",
  smartOrganization: true,
  smartStrokeOptimization: false,
};

const LEGACY_FONT_WEIGHT_MAP: Record<string, FontWeight> = {
  Light: 300,
  Regular: 400,
  Medium: 500,
  "Semi Bold": 600,
  Bold: 700,
};
const HORIZONTAL_ALIGNMENTS: readonly HorizontalAlignment[] = [
  "left",
  "center",
  "right",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function getString(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : fallback;
}

function getNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function clampNumber(
  value: unknown,
  fallback: number,
  min: number,
  max: number,
): number {
  const numberValue = getNumber(value, fallback);
  return Math.min(max, Math.max(min, numberValue));
}

function getBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function getFontWeight(value: unknown, fallback: FontWeight): FontWeight {
  if (typeof value === "string" && value in LEGACY_FONT_WEIGHT_MAP) {
    return LEGACY_FONT_WEIGHT_MAP[value];
  }

  return clampNumber(value, fallback, 100, 900);
}

function getHorizontalAlignment(
  value: unknown,
  fallback: HorizontalAlignment,
): HorizontalAlignment {
  return HORIZONTAL_ALIGNMENTS.includes(value as HorizontalAlignment)
    ? (value as HorizontalAlignment)
    : fallback;
}

function getHexColor(value: unknown, fallback: string): string {
  if (typeof value !== "string") {
    return fallback;
  }

  const normalizedValue = value.trim();
  return /^#[0-9a-fA-F]{6}$/.test(normalizedValue)
    ? normalizedValue.toUpperCase()
    : fallback;
}

export function normalizePluginSettings(value: unknown): PluginSettings {
  const source = isRecord(value) ? value : {};

  return {
    fontFamily: getString(
      source.fontFamily,
      DEFAULT_PLUGIN_SETTINGS.fontFamily,
    ),
    fontWeight: getFontWeight(
      source.fontWeight,
      DEFAULT_PLUGIN_SETTINGS.fontWeight,
    ),
    fontSize: clampNumber(
      source.fontSize,
      DEFAULT_PLUGIN_SETTINGS.fontSize,
      8,
      32,
    ),
    textColor: getHexColor(source.textColor, DEFAULT_PLUGIN_SETTINGS.textColor),
    svgIconColor: getHexColor(
      source.svgIconColor,
      DEFAULT_PLUGIN_SETTINGS.svgIconColor,
    ),
    strokeWidth: clampNumber(
      source.strokeWidth,
      DEFAULT_PLUGIN_SETTINGS.strokeWidth,
      0.5,
      5,
    ),
    verticalGap: clampNumber(
      source.verticalGap,
      DEFAULT_PLUGIN_SETTINGS.verticalGap,
      0,
      40,
    ),
    horizontalAlignment: getHorizontalAlignment(
      source.horizontalAlignment,
      DEFAULT_PLUGIN_SETTINGS.horizontalAlignment,
    ),
    smartOrganization: getBoolean(
      source.smartOrganization,
      DEFAULT_PLUGIN_SETTINGS.smartOrganization,
    ),
    smartStrokeOptimization: getBoolean(
      source.smartStrokeOptimization,
      DEFAULT_PLUGIN_SETTINGS.smartStrokeOptimization,
    ),
  };
}
