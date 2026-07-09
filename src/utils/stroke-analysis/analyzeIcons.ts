import { calculateComplexityScore } from "./complexityScore";
import { calibrateLibraryStrokeRecommendations } from "./libraryCalibration";
import { addStrokeRecommendation } from "./recommendationEngine";
import type {
  StrokeAnalysisBounds,
  StrokeAnalysisBaseResult,
  StrokeAnalysisMetrics,
  StrokeAnalysisOptions,
  StrokeAnalysisResult,
} from "./types";

const DEFAULT_BATCH_SIZE = 100;
const VECTOR_NODE_TYPES = new Set<SceneNode["type"]>([
  "VECTOR",
  "BOOLEAN_OPERATION",
  "RECTANGLE",
  "ELLIPSE",
  "LINE",
  "POLYGON",
  "STAR",
]);

interface VectorPathLike {
  data: string;
}

function getNodeName(node: BaseNode): string {
  try {
    return node.name.trim().length > 0 ? node.name : "Untitled Icon";
  } catch {
    return "Untitled Icon";
  }
}

function getNodeId(node: BaseNode): string {
  try {
    return node.id;
  } catch {
    return "";
  }
}

function getBounds(node: SceneNode): StrokeAnalysisBounds {
  try {
    const width = Math.max(0, node.width);
    const height = Math.max(0, node.height);

    return {
      width,
      height,
      area: width * height,
    };
  } catch {
    return {
      width: 0,
      height: 0,
      area: 0,
    };
  }
}

function getChildren(node: SceneNode): readonly SceneNode[] {
  try {
    return "children" in node ? node.children : [];
  } catch {
    return [];
  }
}

function getVectorPaths(node: SceneNode): readonly VectorPathLike[] {
  const vectorNode = node as SceneNode & {
    vectorPaths?: readonly VectorPathLike[];
  };

  try {
    return Array.isArray(vectorNode.vectorPaths) ? vectorNode.vectorPaths : [];
  } catch {
    return [];
  }
}

function countPathAnchors(pathData: string): number {
  const commands = pathData.match(/[MLHVCSQTA]/gi);
  return commands?.length ?? 0;
}

function isClosedPath(pathData: string): boolean {
  return /z/i.test(pathData);
}

function getFallbackAnchorCount(node: SceneNode): number {
  switch (node.type) {
    case "LINE":
      return 2;
    case "RECTANGLE":
      return 4;
    case "ELLIPSE":
      return 4;
    case "POLYGON":
      return 5;
    case "STAR":
      return 10;
    default:
      return 0;
  }
}

function isClosedShapeNode(node: SceneNode): boolean {
  return (
    node.type === "RECTANGLE" ||
    node.type === "ELLIPSE" ||
    node.type === "POLYGON" ||
    node.type === "STAR"
  );
}

function createEmptyMetrics(
  rootBounds: StrokeAnalysisBounds,
): StrokeAnalysisMetrics {
  return {
    vectorCount: 0,
    pathCount: 0,
    anchorCount: 0,
    groupCount: 0,
    booleanOperationCount: 0,
    closedShapeCount: 0,
    openPathCount: 0,
    totalNodeCount: 0,
    boundingBox: rootBounds,
    occupancy: 0,
  };
}

function analyzeIconStrokeComplexityBase(
  icon: SceneNode,
): StrokeAnalysisBaseResult {
  const rootBounds = getBounds(icon);
  const metrics = createEmptyMetrics(rootBounds);
  const stack: SceneNode[] = [icon];
  let vectorArea = 0;

  while (stack.length > 0) {
    const node = stack.pop();

    if (!node) {
      continue;
    }

    metrics.totalNodeCount += 1;

    if (node.type === "GROUP") {
      metrics.groupCount += 1;
    }

    if (node.type === "BOOLEAN_OPERATION") {
      metrics.booleanOperationCount += 1;
    }

    if (VECTOR_NODE_TYPES.has(node.type)) {
      const nodeBounds = getBounds(node);
      const vectorPaths = getVectorPaths(node);

      metrics.vectorCount += 1;
      vectorArea += nodeBounds.area;

      if (vectorPaths.length > 0) {
        metrics.pathCount += vectorPaths.length;

        for (const path of vectorPaths) {
          metrics.anchorCount += countPathAnchors(path.data);

          if (isClosedPath(path.data)) {
            metrics.closedShapeCount += 1;
          } else {
            metrics.openPathCount += 1;
          }
        }
      } else {
        metrics.pathCount += 1;
        metrics.anchorCount += getFallbackAnchorCount(node);

        if (isClosedShapeNode(node)) {
          metrics.closedShapeCount += 1;
        } else {
          metrics.openPathCount += 1;
        }
      }
    }

    for (const child of getChildren(node)) {
      stack.push(child);
    }
  }

  metrics.occupancy =
    rootBounds.area > 0 ? Math.min(1, vectorArea / rootBounds.area) : 0;

  return {
    id: getNodeId(icon),
    name: getNodeName(icon),
    complexityScore: calculateComplexityScore(metrics),
    metrics,
  };
}

export function analyzeIconStrokeComplexity(
  icon: SceneNode,
): StrokeAnalysisResult {
  return addStrokeRecommendation(analyzeIconStrokeComplexityBase(icon));
}

function logDebug(
  options: StrokeAnalysisOptions | undefined,
  results: readonly StrokeAnalysisResult[],
): void {
  if (!options?.debug) {
    return;
  }

  const logger = options.logger;

  if (!logger) {
    return;
  }

  for (const result of results) {
    logger(
      `${result.name}\nScore ${result.complexityScore}\nRecommended ${result.recommendedStroke.toFixed(1)}px\n-----------------`,
    );
  }
}

function yieldToRuntime(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

export async function analyzeStrokeOptimizationIcons(
  icons: readonly SceneNode[],
  options?: StrokeAnalysisOptions,
): Promise<StrokeAnalysisResult[]> {
  const batchSize = Math.max(1, options?.batchSize ?? DEFAULT_BATCH_SIZE);
  const baseResults: StrokeAnalysisBaseResult[] = [];

  for (let index = 0; index < icons.length; index += 1) {
    baseResults.push(analyzeIconStrokeComplexityBase(icons[index]));

    if ((index + 1) % batchSize === 0) {
      await yieldToRuntime();
    }
  }

  const calibration = calibrateLibraryStrokeRecommendations(baseResults);
  const results = baseResults.map((result) =>
    addStrokeRecommendation(result, calibration.adaptiveRules),
  );

  logDebug(options, results);

  return results;
}
