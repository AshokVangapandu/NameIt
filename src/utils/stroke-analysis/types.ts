export interface StrokeAnalysisBounds {
  width: number;
  height: number;
  area: number;
}

export interface StrokeAnalysisMetrics {
  vectorCount: number;
  pathCount: number;
  anchorCount: number;
  groupCount: number;
  booleanOperationCount: number;
  closedShapeCount: number;
  openPathCount: number;
  totalNodeCount: number;
  boundingBox: StrokeAnalysisBounds;
  occupancy: number;
}

export interface StrokeAnalysisBaseResult {
  id: string;
  name: string;
  complexityScore: number;
  metrics: StrokeAnalysisMetrics;
}

export interface StrokeAnalysisResult extends StrokeAnalysisBaseResult {
  recommendedStroke: number;
}

export interface StrokeAnalysisOptions {
  debug?: boolean;
  logger?: (...messages: unknown[]) => void;
  batchSize?: number;
}
