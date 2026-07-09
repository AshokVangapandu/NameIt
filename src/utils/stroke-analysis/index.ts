export {
  analyzeIconStrokeComplexity,
  analyzeStrokeOptimizationIcons,
} from "./analyzeIcons";
export {
  DEFAULT_STROKE_OPTIMIZATION_THRESHOLD,
  applyRecommendedStrokeToGeneratedNode,
  shouldOptimizeStroke,
  type StrokeOptimizationDecision,
  type StrokeOptimizationDecisionDetail,
  type StrokeOptimizationDecisionResult,
  type StrokeOptimizationOptions,
  type StrokeOptimizationStats,
} from "./applyRecommendation";
export { calculateComplexityScore } from "./complexityScore";
export {
  addStrokeRecommendation,
  DEFAULT_STROKE_RECOMMENDATION_RULES,
  MAX_RECOMMENDED_STROKE,
  MIN_RECOMMENDED_STROKE,
  recommendationEngine,
  type StrokeRecommendationInput,
  type StrokeRecommendationRule,
} from "./recommendationEngine";
export {
  calibrateLibraryStrokeRecommendations,
  type ComplexityPercentiles,
  type LibraryComplexityLevel,
  type LibraryStrokeCalibration,
} from "./libraryCalibration";
export {
  buildStrokeOptimizationPreviewSummary,
  type StrokeDistributionItem,
  type StrokeOptimizationPreviewOptions,
  type StrokeOptimizationPreviewSummary,
} from "./optimizationSummary";
export type {
  StrokeAnalysisBounds,
  StrokeAnalysisBaseResult,
  StrokeAnalysisMetrics,
  StrokeAnalysisOptions,
  StrokeAnalysisResult,
} from "./types";
