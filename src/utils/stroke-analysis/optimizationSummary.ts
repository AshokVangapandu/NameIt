import {
  DEFAULT_STROKE_OPTIMIZATION_THRESHOLD,
  shouldOptimizeStroke,
} from "./applyRecommendation";
import {
  calibrateLibraryStrokeRecommendations,
  type ComplexityPercentiles,
  type LibraryComplexityLevel,
} from "./libraryCalibration";
import { recommendationEngine } from "./recommendationEngine";
import type { StrokeAnalysisResult } from "./types";

export interface StrokeDistributionItem {
  stroke: number;
  count: number;
}

export interface StrokeOptimizationPreviewSummary {
  totalIcons: number;
  libraryComplexity: LibraryComplexityLevel;
  averageComplexity: number;
  medianComplexity: number;
  standardDeviation: number;
  lowestScore: number;
  highestScore: number;
  percentiles: ComplexityPercentiles;
  adaptiveModeEnabled: boolean;
  optimizedIcons: number;
  skippedIcons: number;
  unsupportedIcons: number;
  alreadyBalancedIcons: number;
  estimatedStrokeChanges: number;
  strokeDistribution: StrokeDistributionItem[];
  fixedStrokeDistribution: StrokeDistributionItem[];
  adaptiveStrokeDistribution: StrokeDistributionItem[];
  confidenceScore: number;
  confidenceMeaning: string;
  estimatedImprovement: number;
  unsupportedReason: string | null;
}

export interface StrokeOptimizationPreviewOptions {
  currentStroke: number;
  threshold?: number;
}

function isSupportedAnalysis(result: StrokeAnalysisResult): boolean {
  return result.metrics.vectorCount > 0 && result.metrics.pathCount > 0;
}

function getConfidenceMeaning(confidenceScore: number): string {
  if (confidenceScore >= 90) {
    return "The optimizer is highly confident that the generated documentation will have consistent visual weight.";
  }

  if (confidenceScore >= 70) {
    return "The optimizer has good confidence in the stroke recommendations for this selection.";
  }

  return "The optimizer has limited confidence because some icons could not be fully analyzed.";
}

function calculateConfidenceScore(
  totalIcons: number,
  supportedIcons: number,
  analyzedIcons: number,
  unsupportedIcons: number,
  skippedIcons: number,
): number {
  if (totalIcons === 0) {
    return 0;
  }

  const analysisCompleteness = analyzedIcons / totalIcons;
  const supportedRatio = supportedIcons / totalIcons;
  const unsupportedPenalty = unsupportedIcons / totalIcons;
  const skippedPenalty = skippedIcons / totalIcons;
  const score =
    analysisCompleteness * 55 +
    supportedRatio * 45 -
    unsupportedPenalty * 18 -
    skippedPenalty * 2;

  return Math.max(0, Math.min(100, Math.round(score)));
}

function calculateEstimatedImprovement(
  totalIcons: number,
  optimizedIcons: number,
  unsupportedIcons: number,
): number {
  if (totalIcons === 0) {
    return 0;
  }

  const optimizationCoverage = optimizedIcons / totalIcons;
  const unsupportedPenalty = unsupportedIcons / totalIcons;
  const estimate = optimizationCoverage * 30 - unsupportedPenalty * 10;

  return Math.max(0, Math.round(estimate));
}

function createStrokeDistribution(
  results: readonly StrokeAnalysisResult[],
): StrokeDistributionItem[] {
  const counts = new Map<number, number>();

  for (const result of results) {
    counts.set(
      result.recommendedStroke,
      (counts.get(result.recommendedStroke) ?? 0) + 1,
    );
  }

  return Array.from(counts, ([stroke, count]) => ({ stroke, count })).sort(
    (left, right) => right.stroke - left.stroke,
  );
}

function createFixedStrokeDistribution(
  results: readonly StrokeAnalysisResult[],
): StrokeDistributionItem[] {
  const counts = new Map<number, number>();

  for (const result of results) {
    const fixedStroke = recommendationEngine(result);
    counts.set(fixedStroke, (counts.get(fixedStroke) ?? 0) + 1);
  }

  return Array.from(counts, ([stroke, count]) => ({ stroke, count })).sort(
    (left, right) => right.stroke - left.stroke,
  );
}

export function buildStrokeOptimizationPreviewSummary(
  results: readonly StrokeAnalysisResult[],
  options: StrokeOptimizationPreviewOptions,
): StrokeOptimizationPreviewSummary {
  const threshold = options.threshold ?? DEFAULT_STROKE_OPTIMIZATION_THRESHOLD;
  let optimizedIcons = 0;
  let alreadyBalancedIcons = 0;
  let skippedIcons = 0;
  let unsupportedIcons = 0;
  let analyzedIcons = 0;
  let supportedIcons = 0;
  const calibration = calibrateLibraryStrokeRecommendations(results);

  for (const result of results) {
    const hasAnalysis = result.metrics.totalNodeCount > 0;
    const isSupported = isSupportedAnalysis(result);

    if (hasAnalysis) {
      analyzedIcons += 1;
    }

    if (!isSupported) {
      unsupportedIcons += 1;
      skippedIcons += 1;
      continue;
    }

    supportedIcons += 1;

    const decision = shouldOptimizeStroke(
      options.currentStroke,
      result.recommendedStroke,
      threshold,
    );

    if (decision.decision === "applied") {
      optimizedIcons += 1;
      continue;
    }

    alreadyBalancedIcons += 1;
    skippedIcons += 1;
  }

  const confidenceScore = calculateConfidenceScore(
    results.length,
    supportedIcons,
    analyzedIcons,
    unsupportedIcons,
    skippedIcons,
  );

  return {
    totalIcons: results.length,
    libraryComplexity: calibration.complexityLevel,
    averageComplexity: calibration.averageComplexity,
    medianComplexity: calibration.medianComplexity,
    standardDeviation: calibration.standardDeviation,
    lowestScore: calibration.lowestScore,
    highestScore: calibration.highestScore,
    percentiles: calibration.percentiles,
    adaptiveModeEnabled: true,
    optimizedIcons,
    skippedIcons,
    unsupportedIcons,
    alreadyBalancedIcons,
    estimatedStrokeChanges: optimizedIcons,
    strokeDistribution: createStrokeDistribution(results),
    fixedStrokeDistribution: createFixedStrokeDistribution(results),
    adaptiveStrokeDistribution: createStrokeDistribution(results),
    confidenceScore,
    confidenceMeaning: getConfidenceMeaning(confidenceScore),
    estimatedImprovement: calculateEstimatedImprovement(
      results.length,
      optimizedIcons,
      unsupportedIcons,
    ),
    unsupportedReason:
      unsupportedIcons > 0 ? "Unsupported vector structure" : null,
  };
}
