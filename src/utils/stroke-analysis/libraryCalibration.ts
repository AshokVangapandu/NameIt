import {
  DEFAULT_STROKE_RECOMMENDATION_RULES,
  type StrokeRecommendationRule,
} from "./recommendationEngine";
import type { StrokeAnalysisResult } from "./types";

export type LibraryComplexityLevel = "Low" | "Medium" | "High";

export interface ComplexityPercentiles {
  p10: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
}

export interface LibraryStrokeCalibration {
  totalIcons: number;
  averageComplexity: number;
  medianComplexity: number;
  standardDeviation: number;
  lowestScore: number;
  highestScore: number;
  percentiles: ComplexityPercentiles;
  complexityLevel: LibraryComplexityLevel;
  adaptiveRules: StrokeRecommendationRule[];
}

const BASELINE_AVERAGE_COMPLEXITY = 40;
const MAX_COMPLEXITY_SHIFT = 14;
const MIN_RULE_GAP = 1;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function roundMetric(value: number): number {
  return Math.round(value * 100) / 100;
}

function getPercentile(
  sortedScores: readonly number[],
  percentile: number,
): number {
  if (sortedScores.length === 0) {
    return 0;
  }

  const index = (sortedScores.length - 1) * percentile;
  const lowerIndex = Math.floor(index);
  const upperIndex = Math.ceil(index);
  const weight = index - lowerIndex;
  const lowerValue = sortedScores[lowerIndex] ?? 0;
  const upperValue = sortedScores[upperIndex] ?? lowerValue;

  return lowerValue + (upperValue - lowerValue) * weight;
}

function getComplexityLevel(averageComplexity: number): LibraryComplexityLevel {
  if (averageComplexity < 35) {
    return "Low";
  }

  if (averageComplexity < 60) {
    return "Medium";
  }

  return "High";
}

function getFixedBoundaries(): number[] {
  return DEFAULT_STROKE_RECOMMENDATION_RULES.slice(0, -1).map(
    (rule) => rule.maxScore ?? rule.minScore,
  );
}

function normalizeBoundaries(boundaries: readonly number[]): number[] {
  const normalized: number[] = [];

  for (const boundary of boundaries) {
    const previousBoundary = normalized[normalized.length - 1] ?? 0;
    const minimumBoundary =
      normalized.length === 0 ? 0 : previousBoundary + MIN_RULE_GAP;
    normalized.push(roundMetric(Math.max(minimumBoundary, boundary)));
  }

  return normalized;
}

function createAdaptiveRules(
  percentiles: ComplexityPercentiles,
  averageComplexity: number,
  standardDeviation: number,
): StrokeRecommendationRule[] {
  const fixedBoundaries = getFixedBoundaries();
  const percentileBoundaries = [
    percentiles.p25,
    percentiles.p50,
    percentiles.p75,
    percentiles.p90,
  ];
  const complexityShift = clamp(
    BASELINE_AVERAGE_COMPLEXITY - averageComplexity,
    -MAX_COMPLEXITY_SHIFT,
    MAX_COMPLEXITY_SHIFT,
  );
  const spreadAdjustment = clamp((standardDeviation - 18) * 0.15, -3, 3);
  const boundaries = normalizeBoundaries(
    fixedBoundaries.map(
      (fixedBoundary, index) =>
        fixedBoundary * 0.65 +
        (percentileBoundaries[index] ?? fixedBoundary) * 0.35 +
        complexityShift +
        spreadAdjustment,
    ),
  );
  const strokes = DEFAULT_STROKE_RECOMMENDATION_RULES.map(
    (rule) => rule.stroke,
  );

  return strokes.map((stroke, index) => {
    const previousBoundary = boundaries[index - 1];
    const currentBoundary = boundaries[index];

    return {
      minScore: index === 0 ? 0 : (previousBoundary ?? 0) + 0.000001,
      maxScore: currentBoundary ?? null,
      stroke,
    };
  });
}

export function calibrateLibraryStrokeRecommendations(
  analyses: readonly Pick<StrokeAnalysisResult, "complexityScore">[],
): LibraryStrokeCalibration {
  const scores = analyses
    .map((analysis) => Math.max(0, analysis.complexityScore))
    .sort((left, right) => left - right);
  const totalIcons = scores.length;
  const scoreTotal = scores.reduce((total, score) => total + score, 0);
  const averageComplexity = totalIcons > 0 ? scoreTotal / totalIcons : 0;
  const variance =
    totalIcons > 0
      ? scores.reduce(
          (total, score) => total + (score - averageComplexity) ** 2,
          0,
        ) / totalIcons
      : 0;
  const percentiles: ComplexityPercentiles = {
    p10: roundMetric(getPercentile(scores, 0.1)),
    p25: roundMetric(getPercentile(scores, 0.25)),
    p50: roundMetric(getPercentile(scores, 0.5)),
    p75: roundMetric(getPercentile(scores, 0.75)),
    p90: roundMetric(getPercentile(scores, 0.9)),
  };
  const roundedAverage = roundMetric(averageComplexity);
  const standardDeviation = roundMetric(Math.sqrt(variance));

  return {
    totalIcons,
    averageComplexity: roundedAverage,
    medianComplexity: percentiles.p50,
    standardDeviation,
    lowestScore: roundMetric(scores[0] ?? 0),
    highestScore: roundMetric(scores[scores.length - 1] ?? 0),
    percentiles,
    complexityLevel: getComplexityLevel(averageComplexity),
    adaptiveRules: createAdaptiveRules(
      percentiles,
      roundedAverage,
      standardDeviation,
    ),
  };
}
