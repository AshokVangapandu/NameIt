import type { StrokeAnalysisMetrics, StrokeAnalysisResult } from "./types";

export interface StrokeRecommendationRule {
  minScore: number;
  maxScore: number | null;
  stroke: number;
}

export interface StrokeRecommendationInput {
  complexityScore: number;
  metrics: StrokeAnalysisMetrics;
}

export const MIN_RECOMMENDED_STROKE = 1.6;
export const MAX_RECOMMENDED_STROKE = 2;

export const DEFAULT_STROKE_RECOMMENDATION_RULES: readonly StrokeRecommendationRule[] =
  [
    { minScore: 0, maxScore: 25, stroke: 2 },
    { minScore: 26, maxScore: 40, stroke: 1.9 },
    { minScore: 41, maxScore: 55, stroke: 1.8 },
    { minScore: 56, maxScore: 70, stroke: 1.7 },
    { minScore: 71, maxScore: null, stroke: 1.6 },
  ];

export function recommendationEngine(
  analysis: StrokeRecommendationInput,
  rules: readonly StrokeRecommendationRule[] = DEFAULT_STROKE_RECOMMENDATION_RULES,
): number {
  const score = Math.max(0, analysis.complexityScore);
  const matchingRule = rules.find(
    (rule) =>
      score >= rule.minScore &&
      (rule.maxScore === null || score <= rule.maxScore),
  );

  const stroke = matchingRule?.stroke ?? rules[rules.length - 1]?.stroke ?? 2;

  return Math.min(
    MAX_RECOMMENDED_STROKE,
    Math.max(MIN_RECOMMENDED_STROKE, stroke),
  );
}

export function addStrokeRecommendation(
  analysis: Omit<StrokeAnalysisResult, "recommendedStroke">,
  rules?: readonly StrokeRecommendationRule[],
): StrokeAnalysisResult {
  return {
    ...analysis,
    recommendedStroke: recommendationEngine(analysis, rules),
  };
}
