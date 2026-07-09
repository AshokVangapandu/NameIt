import type { StrokeAnalysisMetrics } from "./types";

export function calculateComplexityScore(
  metrics: StrokeAnalysisMetrics,
): number {
  const rawScore =
    metrics.vectorCount * 4 +
    metrics.pathCount * 3 +
    metrics.anchorCount * 0.35 +
    metrics.groupCount * 2 +
    metrics.booleanOperationCount * 5 +
    metrics.closedShapeCount * 1.5 +
    metrics.openPathCount * 2 +
    metrics.occupancy * 20;

  return Math.max(0, Math.round(rawScore));
}
