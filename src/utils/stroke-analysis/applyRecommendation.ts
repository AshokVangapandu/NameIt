type StrokeWeightNode = SceneNode & {
  strokes: unknown;
  strokeWeight: number;
};

export type StrokeOptimizationDecision =
  "applied" | "already-optimized" | "below-threshold" | "unsupported";

export interface StrokeOptimizationStats {
  appliedCount: number;
  alreadyOptimizedCount: number;
  belowThresholdCount: number;
  unsupportedCount: number;
  totalReduction: number;
}

export interface StrokeOptimizationDecisionResult {
  decision: StrokeOptimizationDecision;
  difference: number;
}

export interface StrokeOptimizationDecisionDetail extends StrokeOptimizationDecisionResult {
  currentStroke: number;
  recommendedStroke: number;
}

export interface StrokeOptimizationOptions {
  threshold?: number;
  onDecision?: (decision: StrokeOptimizationDecisionDetail) => void;
}

export const DEFAULT_STROKE_OPTIMIZATION_THRESHOLD = 0.1;

const STROKE_RECOMMENDATION_NODE_TYPES = new Set<SceneNode["type"]>([
  "VECTOR",
  "BOOLEAN_OPERATION",
  "RECTANGLE",
  "ELLIPSE",
  "LINE",
  "POLYGON",
  "STAR",
]);

function isUnlocked(node: SceneNode): boolean {
  try {
    return !("locked" in node && node.locked === true);
  } catch {
    return false;
  }
}

function getChildren(node: SceneNode): readonly SceneNode[] {
  try {
    return "children" in node ? node.children : [];
  } catch {
    return [];
  }
}

function canApplyStrokeWeight(node: SceneNode): node is StrokeWeightNode {
  try {
    const strokeNode = node as SceneNode & {
      strokes?: unknown;
      strokeWeight?: unknown;
    };

    return (
      STROKE_RECOMMENDATION_NODE_TYPES.has(node.type) &&
      isUnlocked(node) &&
      "strokes" in strokeNode &&
      Array.isArray(strokeNode.strokes) &&
      strokeNode.strokes.length > 0 &&
      "strokeWeight" in strokeNode &&
      typeof strokeNode.strokeWeight === "number"
    );
  } catch {
    return false;
  }
}

function createEmptyStats(): StrokeOptimizationStats {
  return {
    appliedCount: 0,
    alreadyOptimizedCount: 0,
    belowThresholdCount: 0,
    unsupportedCount: 0,
    totalReduction: 0,
  };
}

export function shouldOptimizeStroke(
  currentStroke: number,
  recommendedStroke: number,
  threshold = DEFAULT_STROKE_OPTIMIZATION_THRESHOLD,
): StrokeOptimizationDecisionResult {
  const difference = Math.abs(currentStroke - recommendedStroke);

  if (difference === 0) {
    return {
      decision: "already-optimized",
      difference,
    };
  }

  if (difference <= threshold) {
    return {
      decision: "below-threshold",
      difference,
    };
  }

  return {
    decision: "applied",
    difference,
  };
}

function applyStrokeWeight(
  node: SceneNode,
  strokeWeight: number,
  stats: StrokeOptimizationStats,
  options: StrokeOptimizationOptions,
): void {
  if (!canApplyStrokeWeight(node)) {
    stats.unsupportedCount += 1;
    return;
  }

  const currentStroke = node.strokeWeight;
  const decision = shouldOptimizeStroke(
    currentStroke,
    strokeWeight,
    options.threshold ?? DEFAULT_STROKE_OPTIMIZATION_THRESHOLD,
  );

  options.onDecision?.({
    ...decision,
    currentStroke,
    recommendedStroke: strokeWeight,
  });

  if (decision.decision === "already-optimized") {
    stats.alreadyOptimizedCount += 1;
    return;
  }

  if (decision.decision === "below-threshold") {
    stats.belowThresholdCount += 1;
    return;
  }

  try {
    node.strokeWeight = strokeWeight;
    stats.appliedCount += 1;
    stats.totalReduction += Math.max(0, currentStroke - strokeWeight);
  } catch {
    // Some generated descendants, especially cloned instances, reject overrides.
    stats.unsupportedCount += 1;
  }
}

export function applyRecommendedStrokeToGeneratedNode(
  node: SceneNode,
  strokeWeight: number,
  options: StrokeOptimizationOptions = {},
): StrokeOptimizationStats {
  const stats = createEmptyStats();

  if (!Number.isFinite(strokeWeight) || strokeWeight <= 0) {
    return stats;
  }

  const stack: SceneNode[] = [node];

  while (stack.length > 0) {
    const currentNode = stack.pop();

    if (!currentNode) {
      continue;
    }

    applyStrokeWeight(currentNode, strokeWeight, stats, options);

    for (const child of getChildren(currentNode)) {
      stack.push(child);
    }
  }

  return stats;
}
