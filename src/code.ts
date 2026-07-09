import { ICON_METADATA } from "./config/iconMetadata";
import { generateIconMetadata } from "./utils/categorization/generateIconMetadata";
import {
  formatIconName,
  stripDuplicateNameSuffix,
} from "./utils/nameFormatter";
import {
  groupIconMetadata,
  type MetadataIconCategory,
} from "./utils/groupIconMetadata";
import {
  isLibrarySettings,
  normalizeLibrarySettings,
  type LibrarySettings,
} from "./utils/librarySettings";
import {
  DEFAULT_PLUGIN_SETTINGS,
  type PluginSettings,
  normalizePluginSettings,
} from "./utils/pluginSettings";
import {
  analyzeStrokeOptimizationIcons,
  applyRecommendedStrokeToGeneratedNode,
  buildStrokeOptimizationPreviewSummary,
  type StrokeAnalysisResult,
  type StrokeOptimizationPreviewSummary,
  type StrokeOptimizationStats,
} from "./utils/stroke-analysis";

const DEBUG_LOGS_ENABLED = false;
const SMART_STROKE_ANALYSIS_DEBUG = DEBUG_LOGS_ENABLED;
const SMART_STROKE_OPTIMIZATION_STORAGE_KEY = "nameit.smartStrokeOptimization";

function logDebug(..._messages: unknown[]): void {
  // Production builds stay silent unless this is wired to a dedicated logger.
}

async function loadSmartStrokeOptimizationSetting(): Promise<boolean> {
  try {
    const storedValue = await figma.clientStorage.getAsync(
      SMART_STROKE_OPTIMIZATION_STORAGE_KEY,
    );

    return typeof storedValue === "boolean"
      ? storedValue
      : DEFAULT_PLUGIN_SETTINGS.smartStrokeOptimization;
  } catch {
    return DEFAULT_PLUGIN_SETTINGS.smartStrokeOptimization;
  }
}

async function saveSmartStrokeOptimizationSetting(
  isEnabled: boolean,
): Promise<void> {
  try {
    await figma.clientStorage.setAsync(
      SMART_STROKE_OPTIMIZATION_STORAGE_KEY,
      isEnabled,
    );
  } catch {
    // Persistence is best effort; the feature still works for the session.
  }
}

type SupportedIconNodeType = SceneNode["type"];
type ComponentIconNode = ComponentNode | InstanceNode;
type ArtworkIconNode =
  | VectorNode
  | BooleanOperationNode
  | RectangleNode
  | EllipseNode
  | LineNode
  | PolygonNode
  | StarNode;
type IconNode = ComponentIconNode | ArtworkIconNode | FrameNode | GroupNode;
type StrokeRecommendationMap = ReadonlyMap<string, number>;
interface StrokeRecommendationLookup {
  byId: StrokeRecommendationMap;
  byNode: WeakMap<IconNode, number>;
}

type ChildContainerNode = SceneNode & {
  readonly children: readonly SceneNode[];
  findAll(callback?: (node: SceneNode) => boolean): SceneNode[];
};

interface SelectedIcon {
  id: string;
  name: string;
  formattedName: string;
  type: SupportedIconNodeType;
  previewSvg?: string;
  previewImageUrl?: string;
}

type CurateIconsCategory = MetadataIconCategory;

interface CuratedLibraryCategorySelection {
  id: string;
  name: string;
  iconIds: string[];
}

type CurateIconsAnalysisStatus =
  "ready" | "empty-selection" | "multiple-selection";

interface CurateIconsAnalysis {
  status: CurateIconsAnalysisStatus;
  frameName: string | null;
  totalIcons: number;
  categories: CurateIconsCategory[];
  message: string | null;
}

type UiToPluginMessage =
  | {
      type: "close-plugin";
    }
  | {
      type: "ui-ready";
    }
  | {
      type: "generate-documentation";
      settings: PluginSettings;
    }
  | {
      type: "save-settings";
      settings: PluginSettings;
    }
  | {
      type: "generate-curated-library";
      categories: CuratedLibraryCategorySelection[];
      settings: LibrarySettings;
      smartStrokeOptimization: boolean;
    };

type IconsSelectionMessage = {
  type: "icons-selection";
  icons: SelectedIcon[];
};

type SettingsLoadedMessage = {
  type: "settings-loaded";
  settings: PluginSettings;
};

type CurateIconsAnalysisMessage = {
  type: "curate-icons-analysis";
  analysis: CurateIconsAnalysis;
};

type StrokeAnalysisResultsMessage = {
  type: "stroke-analysis-results";
  results: StrokeAnalysisResult[];
};

type StrokeOptimizationPreviewMessage = {
  type: "stroke-optimization-preview";
  summary: StrokeOptimizationPreviewSummary;
};

interface StrokeOptimizationSummary {
  iconsAnalyzed: number;
  appliedCount: number;
  alreadyOptimizedCount: number;
  belowThresholdCount: number;
  averageStrokeReduction: number;
}

type StrokeOptimizationSummaryMessage = {
  type: "stroke-optimization-summary";
  summary: StrokeOptimizationSummary;
};

type PreviewGenerationStatusMessage = {
  type: "preview-generation-status";
  status: "loading" | "ready" | "error";
  message: string;
};

type GenerationStatusMessage = {
  type: "generation-status";
  status: "success" | "error";
  message: string;
};

type GenerationProgressMessage = {
  type: "generation-progress";
  completed: number;
  total: number;
  message: string;
};

type GenerationCompleteMessage = {
  type: "generation-complete";
  total: number;
  message: string;
};

type PluginToUiMessage =
  | IconsSelectionMessage
  | SettingsLoadedMessage
  | CurateIconsAnalysisMessage
  | StrokeAnalysisResultsMessage
  | StrokeOptimizationPreviewMessage
  | StrokeOptimizationSummaryMessage
  | PreviewGenerationStatusMessage
  | GenerationStatusMessage
  | GenerationProgressMessage
  | GenerationCompleteMessage;

const UI_SIZE = {
  width: 420,
  height: 700,
} as const;

const PLUGIN_NAME = "NameIt";
const CREATED_VERSION = "1";
const PLUGIN_DATA_KEYS = {
  linkedIconId: "linkedIconId",
  originalIconId: "originalIconId",
  generatedBy: "generatedBy",
  createdVersion: "createdVersion",
} as const;

const componentIconNodeTypes = new Set<SceneNode["type"]>([
  "COMPONENT",
  "INSTANCE",
]);
const artworkIconNodeTypes = new Set<SceneNode["type"]>([
  "VECTOR",
  "BOOLEAN_OPERATION",
  "RECTANGLE",
  "ELLIPSE",
  "LINE",
  "POLYGON",
  "STAR",
]);
const iconContainerNodeTypes = new Set<SceneNode["type"]>([
  "FRAME",
  "GROUP",
  "SECTION",
  "COMPONENT_SET",
]);

const DOCUMENTATION_LAYOUT = {
  frameName: "NameIt Documentation",
  columns: 8,
  cardWidth: 120,
  cardHeight: 120,
  iconContainerSize: 24,
  cardPadding: 16,
  cardSpacing: 16,
  columnGap: 32,
  rowGap: 40,
  framePadding: 48,
  frameSpacing: 40,
  headerSpacing: 12,
  sectionSpacing: 24,
  dividerHeight: 1,
  offsetFromSelection: 80,
} as const;

const CURATED_LIBRARY_LAYOUT = {
  frameName: "Enterprise Icons",
  width: 816,
  contentWidth: 720,
  framePadding: 48,
  titleSpacing: 32,
  sectionSpacing: 20,
  cardSpacing: 8,
  offsetFromSelection: 80,
} as const;

const PREVIEW_ICON_LIMIT = 5;
const PROGRESS_YIELD_DELAY_MS = 0;
let currentSettings = DEFAULT_PLUGIN_SETTINGS;
let selectionStateSyncToken = 0;
let smartStrokeAnalysisCacheKey = "";
let smartStrokeAnalysisCacheResults: StrokeAnalysisResult[] = [];

try {
  figma.skipInvisibleInstanceChildren = true;
} catch {
  // Older runtimes may not expose this performance flag.
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isUiToPluginMessage(message: unknown): message is UiToPluginMessage {
  if (!isRecord(message) || typeof message.type !== "string") {
    return false;
  }

  if (message.type === "ui-ready" || message.type === "close-plugin") {
    return true;
  }

  if (message.type === "generate-documentation") {
    return isRecord(message.settings);
  }

  if (message.type === "save-settings") {
    return isRecord(message.settings);
  }

  if (message.type === "generate-curated-library") {
    return (
      isLibrarySettings(message.settings) &&
      typeof message.smartStrokeOptimization === "boolean" &&
      Array.isArray(message.categories) &&
      message.categories.every(
        (category) =>
          isRecord(category) &&
          typeof category.id === "string" &&
          typeof category.name === "string" &&
          Array.isArray(category.iconIds) &&
          category.iconIds.every((iconId) => typeof iconId === "string"),
      )
    );
  }

  return false;
}

function getCurrentSelection(): readonly SceneNode[] {
  try {
    return figma.currentPage.selection.filter(isAvailableSceneNode);
  } catch {
    return [];
  }
}

function isAvailableBaseNode(
  node: BaseNode | null | undefined,
): node is BaseNode {
  try {
    return Boolean(node && !node.removed);
  } catch {
    return false;
  }
}

function isAvailableSceneNode(
  node: SceneNode | null | undefined,
): node is SceneNode {
  return isAvailableBaseNode(node);
}

function getNodeId(node: BaseNode): string | null {
  try {
    return isAvailableBaseNode(node) ? node.id : null;
  } catch {
    return null;
  }
}

function getNodeName(node: BaseNode, fallback = "Untitled Icon"): string {
  try {
    return isAvailableBaseNode(node) && node.name.trim().length > 0
      ? node.name
      : fallback;
  } catch {
    return fallback;
  }
}

function getSceneNodeType(node: SceneNode): SceneNode["type"] | null {
  try {
    return isAvailableSceneNode(node) ? node.type : null;
  } catch {
    return null;
  }
}

function getNodeChildren(node: SceneNode): readonly SceneNode[] {
  if (!hasChildren(node)) {
    return [];
  }

  try {
    return node.children.filter(isAvailableSceneNode);
  } catch {
    return [];
  }
}

function findAllSafe(
  node: SceneNode,
  callback: (node: SceneNode) => boolean,
): SceneNode[] {
  if (!hasChildren(node)) {
    return [];
  }

  try {
    return node.findAll(
      (child) => isAvailableSceneNode(child) && callback(child),
    );
  } catch {
    return [];
  }
}

function hasChildren(node: SceneNode): node is ChildContainerNode {
  try {
    return (
      isAvailableSceneNode(node) && "children" in node && "findAll" in node
    );
  } catch {
    return false;
  }
}

function isComponentIconNode(node: SceneNode): node is ComponentIconNode {
  const nodeType = getSceneNodeType(node);
  return Boolean(nodeType && componentIconNodeTypes.has(nodeType));
}

function isArtworkIconNode(node: SceneNode): node is ArtworkIconNode {
  const nodeType = getSceneNodeType(node);
  return Boolean(nodeType && artworkIconNodeTypes.has(nodeType));
}

function isIconContainerNode(node: SceneNode): boolean {
  const nodeType = getSceneNodeType(node);
  return Boolean(
    nodeType && iconContainerNodeTypes.has(nodeType) && hasChildren(node),
  );
}

function isSmallArtworkContainer(
  node: SceneNode,
): node is FrameNode | GroupNode {
  try {
    const nodeType = getSceneNodeType(node);
    return (
      (nodeType === "FRAME" || nodeType === "GROUP") &&
      node.width <= 96 &&
      node.height <= 96 &&
      hasChildren(node) &&
      findAllSafe(node, isArtworkIconNode).length > 0
    );
  } catch {
    return false;
  }
}

function hasNestedArtworkContainer(node: ChildContainerNode): boolean {
  return getNodeChildren(node).some(
    (child) =>
      isIconContainerNode(child) &&
      hasChildren(child) &&
      findAllSafe(child, isArtworkIconNode).length > 0,
  );
}

function findComponentIconsInContainer(
  node: ChildContainerNode,
): ComponentIconNode[] {
  return findAllSafe(node, isComponentIconNode).filter(isComponentIconNode);
}

function findArtworkIconsInContainer(node: ChildContainerNode): IconNode[] {
  const icons: IconNode[] = [];

  for (const child of getNodeChildren(node)) {
    if (isArtworkIconNode(child)) {
      icons.push(child);
      continue;
    }

    if (!hasChildren(child)) {
      continue;
    }

    if (isSmallArtworkContainer(child) && !hasNestedArtworkContainer(child)) {
      icons.push(child);
      continue;
    }

    icons.push(...findArtworkIconsInContainer(child));
  }

  return icons;
}

function findIconsInNode(node: SceneNode): IconNode[] {
  if (!isAvailableSceneNode(node)) {
    return [];
  }

  if (isComponentIconNode(node) || isArtworkIconNode(node)) {
    return [node];
  }

  if (!hasChildren(node)) {
    return [];
  }

  const componentIcons = findComponentIconsInContainer(node);

  if (componentIcons.length > 0) {
    return componentIcons;
  }

  if (isSmallArtworkContainer(node) && !hasNestedArtworkContainer(node)) {
    return [node];
  }

  return findArtworkIconsInContainer(node);
}

function dedupeIconNodes(nodes: readonly IconNode[]): IconNode[] {
  const iconsById = new Map<string, IconNode>();

  for (const node of nodes) {
    const nodeId = getNodeId(node);

    if (nodeId && !iconsById.has(nodeId)) {
      iconsById.set(nodeId, node);
    }
  }

  return Array.from(iconsById.values());
}

function discoverIconNodes(selection: readonly SceneNode[]): IconNode[] {
  return dedupeIconNodes(selection.flatMap(findIconsInNode));
}

function createCurateIconsEmptyAnalysis(
  status: Exclude<CurateIconsAnalysisStatus, "ready">,
  message: string,
): CurateIconsAnalysis {
  return {
    status,
    frameName: null,
    totalIcons: 0,
    categories: [],
    message,
  };
}

function getSelectedMasterIconFrame(
  selection: readonly SceneNode[],
): FrameNode | null {
  if (selection.length !== 1) {
    return null;
  }

  const [selectedNode] = selection;

  return getSceneNodeType(selectedNode) === "FRAME"
    ? (selectedNode as FrameNode)
    : null;
}

function createCurateIconsAnalysis(
  selection: readonly SceneNode[],
  discoveredIcons?: readonly IconNode[],
): CurateIconsAnalysis {
  const [selectedNode] = selection;

  logDebug("[NameIt][Icon Discovery] Selected nodes:", selection.length);

  if (selectedNode) {
    logDebug(
      "[NameIt][Icon Discovery] Selected node:",
      getNodeName(selectedNode),
      `(${getSceneNodeType(selectedNode) ?? "UNKNOWN"})`,
    );
  }

  if (
    selection.length === 0 ||
    (selection.length === 1 && getSceneNodeType(selection[0]) !== "FRAME")
  ) {
    return createCurateIconsEmptyAnalysis(
      "empty-selection",
      "Select your master icon frame to begin.",
    );
  }

  if (selection.length > 1) {
    return createCurateIconsEmptyAnalysis(
      "multiple-selection",
      "Please select only one master icon frame.",
    );
  }

  const selectedFrame = getSelectedMasterIconFrame(selection);

  if (!selectedFrame) {
    return createCurateIconsEmptyAnalysis(
      "empty-selection",
      "Select your master icon frame to begin.",
    );
  }

  logDebug(
    "[NameIt][Icon Discovery] Selected frame direct children:",
    getNodeChildren(selectedFrame).length,
  );
  logDebug(
    "[NameIt][Icon Discovery] Recursively traversed descendants:",
    findAllSafe(selectedFrame, () => true).length,
  );

  const icons = [...(discoveredIcons ?? discoverIconNodes([selectedFrame]))];
  const componentIconCount = icons.filter(isComponentIconNode).length;
  const artworkIconCount = icons.length - componentIconCount;
  const availableIcons = icons
    .map((icon) => ({
      id: getNodeId(icon) ?? "",
      name: stripDuplicateNameSuffix(getNodeName(icon)),
    }))
    .filter((icon) => icon.id.length > 0);

  logDebug(
    "[NameIt][Icon Discovery] Valid icon nodes discovered:",
    icons.length,
  );
  logDebug(
    "[NameIt][Icon Discovery] Component/instance icons:",
    componentIconCount,
  );
  logDebug(
    "[NameIt][Icon Discovery] Artwork/container icons:",
    artworkIconCount,
  );
  logDebug(
    "[NameIt][Icon Discovery] Icon names extracted:",
    availableIcons.length,
  );

  const isUsingTemporaryMetadata = ICON_METADATA.length === 0;
  const activeMetadata = isUsingTemporaryMetadata
    ? generateIconMetadata(availableIcons)
    : ICON_METADATA;
  const categories = groupIconMetadata(activeMetadata, availableIcons);
  const categorizedIconCount = categories.reduce(
    (total, category) => total + category.count,
    0,
  );

  logDebug(
    "[NameIt][Icon Discovery] Metadata entries loaded:",
    ICON_METADATA.length,
  );
  logDebug(
    "[NameIt][Icon Discovery] Temporary metadata entries generated:",
    isUsingTemporaryMetadata ? activeMetadata.length : 0,
  );
  logDebug(
    "[NameIt][Icon Discovery] Categorized icons grouped:",
    categorizedIconCount,
  );
  logDebug(
    "[NameIt][Icon Discovery] Discovered icons not shown:",
    icons.length - categorizedIconCount,
  );

  return {
    status: "ready",
    frameName: getNodeName(selectedFrame, "Selected Frame"),
    totalIcons: icons.length,
    categories,
    message: null,
  };
}

function toSelectedIcon(node: IconNode): SelectedIcon {
  const nodeName = getNodeName(node);

  return {
    id: getNodeId(node) ?? "",
    name: stripDuplicateNameSuffix(nodeName),
    formattedName: formatIconName(nodeName),
    type: getSceneNodeType(node) ?? "GROUP",
  };
}

async function createIconPreviewSvg(icon: IconNode): Promise<string | null> {
  try {
    const bytes = await icon.exportAsync({
      format: "SVG",
    });

    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

async function createIconPreviewImageUrl(
  icon: IconNode,
): Promise<string | null> {
  try {
    const bytes = await icon.exportAsync({
      format: "PNG",
      constraint: {
        type: "SCALE",
        value: 4,
      },
    });

    return `data:image/png;base64,${figma.base64Encode(bytes)}`;
  } catch {
    return null;
  }
}

async function createIconPreviewAsset(
  icon: IconNode,
): Promise<Pick<SelectedIcon, "previewSvg" | "previewImageUrl">> {
  const [previewSvg, previewImageUrl] = await Promise.all([
    createIconPreviewSvg(icon),
    createIconPreviewImageUrl(icon),
  ]);

  return {
    ...(previewSvg ? { previewSvg } : {}),
    ...(previewImageUrl ? { previewImageUrl } : {}),
  };
}

function createBaseIconsSelectionMessage(
  iconNodes: readonly IconNode[],
): IconsSelectionMessage {
  return {
    type: "icons-selection",
    icons: iconNodes.map(toSelectedIcon),
  };
}

async function createIconsSelectionMessage(
  iconNodes: readonly IconNode[],
): Promise<IconsSelectionMessage> {
  const message = createBaseIconsSelectionMessage(iconNodes);
  const previewAssets = await Promise.all(
    iconNodes.slice(0, PREVIEW_ICON_LIMIT).map(createIconPreviewAsset),
  );

  for (const [index, previewAsset] of previewAssets.entries()) {
    if (
      (previewAsset.previewSvg || previewAsset.previewImageUrl) &&
      message.icons[index]
    ) {
      message.icons[index] = {
        ...message.icons[index],
        ...previewAsset,
      };
    }
  }

  return message;
}

function hasPreviewAssets(message: IconsSelectionMessage): boolean {
  return message.icons
    .slice(0, PREVIEW_ICON_LIMIT)
    .some((icon) => Boolean(icon.previewSvg || icon.previewImageUrl));
}

function createSettingsLoadedMessage(
  settings: PluginSettings,
): SettingsLoadedMessage {
  return {
    type: "settings-loaded",
    settings,
  };
}

function createCurateIconsAnalysisMessage(
  selection: readonly SceneNode[],
  iconNodes: readonly IconNode[],
): CurateIconsAnalysisMessage {
  return {
    type: "curate-icons-analysis",
    analysis: createCurateIconsAnalysis(selection, iconNodes),
  };
}

function createStrokeAnalysisResultsMessage(
  results: StrokeAnalysisResult[],
): StrokeAnalysisResultsMessage {
  return {
    type: "stroke-analysis-results",
    results,
  };
}

function createStrokeOptimizationPreviewMessage(
  results: readonly StrokeAnalysisResult[],
  settings: PluginSettings,
): StrokeOptimizationPreviewMessage {
  return {
    type: "stroke-optimization-preview",
    summary: buildStrokeOptimizationPreviewSummary(results, {
      currentStroke: settings.strokeWidth,
    }),
  };
}

function createStrokeOptimizationSummaryMessage(
  summary: StrokeOptimizationSummary,
): StrokeOptimizationSummaryMessage {
  return {
    type: "stroke-optimization-summary",
    summary,
  };
}

function createPreviewGenerationStatusMessage(
  status: PreviewGenerationStatusMessage["status"],
  message: string,
): PreviewGenerationStatusMessage {
  return {
    type: "preview-generation-status",
    status,
    message,
  };
}

async function analyzeSmartStrokeOptimization(
  icons: readonly IconNode[],
): Promise<StrokeAnalysisResult[]> {
  const cacheKey = icons.map((icon) => getNodeId(icon) ?? "").join("|");

  if (cacheKey === smartStrokeAnalysisCacheKey) {
    return smartStrokeAnalysisCacheResults;
  }

  const results = await analyzeStrokeOptimizationIcons(icons, {
    debug: SMART_STROKE_ANALYSIS_DEBUG,
    logger: logDebug,
  });

  smartStrokeAnalysisCacheKey = cacheKey;
  smartStrokeAnalysisCacheResults = results;

  return results;
}

function createStrokeRecommendationLookup(
  icons: readonly IconNode[],
  results: readonly StrokeAnalysisResult[] | null,
): StrokeRecommendationLookup {
  const byId = new Map<string, number>();
  const byNode = new WeakMap<IconNode, number>();

  if (!results) {
    return { byId, byNode };
  }

  for (const [index, result] of results.entries()) {
    if (!Number.isFinite(result.recommendedStroke)) {
      continue;
    }

    const icon = icons[index];
    const iconId = result.id || (icon ? getNodeId(icon) : null);

    if (iconId) {
      byId.set(iconId, result.recommendedStroke);
    }

    if (icon) {
      byNode.set(icon, result.recommendedStroke);
    }
  }

  return { byId, byNode };
}

function getRecommendedStroke(
  icon: IconNode,
  recommendations: StrokeRecommendationLookup,
): number | undefined {
  const iconId = getNodeId(icon);
  return (
    (iconId ? recommendations.byId.get(iconId) : undefined) ??
    recommendations.byNode.get(icon)
  );
}

function getSelectedCuratedIconIds(
  categories: readonly CuratedLibraryCategorySelection[],
): string[] {
  const selectedIconIds = new Set<string>();

  for (const category of categories) {
    for (const iconId of category.iconIds) {
      selectedIconIds.add(iconId);
    }
  }

  return Array.from(selectedIconIds);
}

async function getCuratedIconsById(
  iconIds: readonly string[],
): Promise<Map<string, IconNode>> {
  const iconsById = new Map<string, IconNode>();
  const icons = await Promise.all(iconIds.map(getCuratedIconById));

  for (const [index, icon] of icons.entries()) {
    if (icon) {
      iconsById.set(iconIds[index], icon);
    }
  }

  return iconsById;
}

function getAvailableCuratedIcons(
  iconIds: readonly string[],
  iconsById: ReadonlyMap<string, IconNode>,
): IconNode[] {
  return iconIds
    .map((iconId) => iconsById.get(iconId))
    .filter((icon): icon is IconNode => Boolean(icon));
}
function createStrokeOptimizationSummary(
  iconsAnalyzed: number,
): StrokeOptimizationSummary {
  return {
    iconsAnalyzed,
    appliedCount: 0,
    alreadyOptimizedCount: 0,
    belowThresholdCount: 0,
    averageStrokeReduction: 0,
  };
}

function addStrokeOptimizationStats(
  summary: StrokeOptimizationSummary | null,
  stats: StrokeOptimizationStats,
): void {
  if (!summary) {
    return;
  }

  summary.appliedCount += stats.appliedCount;
  summary.alreadyOptimizedCount += stats.alreadyOptimizedCount;
  summary.belowThresholdCount += stats.belowThresholdCount;

  if (summary.appliedCount > 0) {
    const previousReductionTotal =
      summary.averageStrokeReduction *
      (summary.appliedCount - stats.appliedCount);
    summary.averageStrokeReduction =
      (previousReductionTotal + stats.totalReduction) / summary.appliedCount;
  }
}

async function sendSmartStrokeOptimizationResults(
  icons: readonly IconNode[],
  settings: PluginSettings,
): Promise<StrokeAnalysisResult[] | null> {
  if (!settings.smartStrokeOptimization) {
    return null;
  }

  try {
    const results = await analyzeSmartStrokeOptimization(icons);
    postMessageToUi(createStrokeAnalysisResultsMessage(results));
    postMessageToUi(createStrokeOptimizationPreviewMessage(results, settings));
    return results;
  } catch (error) {
    logDebug("[NameIt][Smart Stroke Optimization] Analysis failed", error);
    return null;
  }
}

function createStatusMessage(
  status: GenerationStatusMessage["status"],
  message: string,
): GenerationStatusMessage {
  return {
    type: "generation-status",
    status,
    message,
  };
}

function createProgressMessage(
  completed: number,
  total: number,
  message: string,
): GenerationProgressMessage {
  return {
    type: "generation-progress",
    completed,
    total,
    message,
  };
}

function createCompleteMessage(
  total: number,
  message: string,
): GenerationCompleteMessage {
  return {
    type: "generation-complete",
    total,
    message,
  };
}

function postMessageToUi(message: PluginToUiMessage): void {
  try {
    figma.ui.postMessage(message);
  } catch {
    // The UI can be unavailable while the plugin is closing.
  }
}

function showError(message: string): void {
  postMessageToUi(createStatusMessage("error", message));
}

function showSuccess(message: string): void {
  postMessageToUi(createStatusMessage("success", message));
}

function showProgress(completed: number, total: number, message: string): void {
  postMessageToUi(createProgressMessage(completed, total, message));
}

function showGenerationComplete(total: number): void {
  postMessageToUi(
    createCompleteMessage(
      total,
      `Successfully generated ${total} ${total === 1 ? "icon" : "icons"}.`,
    ),
  );
}

function yieldToUi(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, PROGRESS_YIELD_DELAY_MS);
  });
}

function getProgressMessage(completed: number, total: number): string {
  if (completed === 0) {
    return "Preparing...";
  }

  const progress = completed / Math.max(total, 1);

  if (progress < 0.55) {
    return "Generating SVGs...";
  }

  if (progress < 1) {
    return "Creating Components...";
  }

  return "Finalizing...";
}

function sendSettingsToUi(settings: PluginSettings): void {
  postMessageToUi(createSettingsLoadedMessage(settings));
}

async function sendSelectionStateToUi(): Promise<void> {
  const syncToken = ++selectionStateSyncToken;
  const selection = getCurrentSelection();
  const iconNodes = discoverIconNodes(selection);
  const previewSelectionMessagePromise: Promise<
    { iconsSelectionMessage: IconsSelectionMessage } | { error: unknown }
  > = createIconsSelectionMessage(iconNodes)
    .then((iconsSelectionMessage) => ({ iconsSelectionMessage }))
    .catch((error: unknown) => ({ error }));
  const strokeAnalysisResultsPromise = currentSettings.smartStrokeOptimization
    ? analyzeSmartStrokeOptimization(iconNodes)
    : Promise.resolve(null);
  const curateIconsAnalysisMessage = createCurateIconsAnalysisMessage(
    selection,
    iconNodes,
  );

  if (syncToken !== selectionStateSyncToken) {
    return;
  }

  postMessageToUi(createBaseIconsSelectionMessage(iconNodes));
  postMessageToUi(
    createPreviewGenerationStatusMessage(
      iconNodes.length > 0 ? "loading" : "ready",
      iconNodes.length > 0 ? "Generating previews..." : "",
    ),
  );

  const strokeAnalysisResults = await strokeAnalysisResultsPromise;

  if (syncToken !== selectionStateSyncToken) {
    return;
  }

  postMessageToUi(curateIconsAnalysisMessage);

  if (strokeAnalysisResults) {
    postMessageToUi(createStrokeAnalysisResultsMessage(strokeAnalysisResults));
    postMessageToUi(
      createStrokeOptimizationPreviewMessage(
        strokeAnalysisResults,
        currentSettings,
      ),
    );
  }

  const previewSelectionResult = await previewSelectionMessagePromise;

  if (syncToken !== selectionStateSyncToken) {
    return;
  }

  if ("iconsSelectionMessage" in previewSelectionResult) {
    postMessageToUi(previewSelectionResult.iconsSelectionMessage);
    postMessageToUi(
      createPreviewGenerationStatusMessage(
        iconNodes.length === 0 ||
          hasPreviewAssets(previewSelectionResult.iconsSelectionMessage)
          ? "ready"
          : "error",
        iconNodes.length === 0 ||
          hasPreviewAssets(previewSelectionResult.iconsSelectionMessage)
          ? ""
          : "Icon previews could not be generated.",
      ),
    );
    return;
  }

  postMessageToUi(
    createPreviewGenerationStatusMessage(
      "error",
      "Icon previews could not be generated.",
    ),
  );
}

function getFontWeightStyle(fontWeight: PluginSettings["fontWeight"]): string {
  const styles: Record<number, string> = {
    100: "Thin",
    200: "Extra Light",
    300: "Light",
    400: "Regular",
    500: "Medium",
    600: "Semi Bold",
    700: "Bold",
    800: "Extra Bold",
    900: "Black",
  };
  const nearestAvailableWeight = Math.min(
    900,
    Math.max(100, Math.round(fontWeight / 100) * 100),
  );

  return styles[nearestAvailableWeight] ?? styles[600];
}

function getFontName(settings: PluginSettings): FontName {
  return {
    family: settings.fontFamily,
    style: getFontWeightStyle(settings.fontWeight),
  };
}

async function loadFont(settings: PluginSettings): Promise<void> {
  await figma.loadFontAsync(getFontName(settings));
}

function hexToRgb(hexColor: string): RGB {
  const normalizedColor = hexColor.replace("#", "");
  const red = parseInt(normalizedColor.slice(0, 2), 16) / 255;
  const green = parseInt(normalizedColor.slice(2, 4), 16) / 255;
  const blue = parseInt(normalizedColor.slice(4, 6), 16) / 255;

  return {
    r: red,
    g: green,
    b: blue,
  };
}

function applyTextStyle(
  label: TextNode,
  text: string,
  settings: PluginSettings,
): void {
  label.name = `Label - ${text}`;
  label.fontName = getFontName(settings);
  label.characters = text;
  label.fontSize = settings.fontSize;
  label.fills = [
    {
      type: "SOLID",
      color: hexToRgb(settings.textColor),
    },
  ];
  label.textAlignHorizontal = "CENTER";
}

function setGeneratedBy(node: BaseNode): void {
  node.setPluginData(PLUGIN_DATA_KEYS.generatedBy, PLUGIN_NAME);
}

function findAvailableFrameName(baseName: string): string {
  let existingNames = new Set<string>();

  try {
    existingNames = new Set(
      figma.currentPage.children.map((node) => getNodeName(node, "")),
    );
  } catch {
    existingNames = new Set();
  }

  if (!existingNames.has(baseName)) {
    return baseName;
  }

  let index = 2;
  let nextName = `${baseName} (${index})`;

  while (existingNames.has(nextName)) {
    index += 1;
    nextName = `${baseName} (${index})`;
  }

  return nextName;
}

function getGridWidth(): number {
  return (
    DOCUMENTATION_LAYOUT.columns * DOCUMENTATION_LAYOUT.cardWidth +
    (DOCUMENTATION_LAYOUT.columns - 1) * DOCUMENTATION_LAYOUT.columnGap
  );
}

function getDocumentationFrameWidth(): number {
  return getGridWidth() + DOCUMENTATION_LAYOUT.framePadding * 2;
}

function getDocumentationFramePosition(
  icons: readonly IconNode[],
): Pick<Vector, "x" | "y"> {
  const iconBounds = icons
    .map((icon) => {
      try {
        return isAvailableSceneNode(icon) ? icon.absoluteBoundingBox : null;
      } catch {
        return null;
      }
    })
    .filter((bounds): bounds is Rect => bounds !== null);

  if (iconBounds.length === 0) {
    return {
      x: figma.viewport.center.x,
      y: figma.viewport.center.y,
    };
  }

  const minY = Math.min(...iconBounds.map((bounds) => bounds.y));
  const maxX = Math.max(...iconBounds.map((bounds) => bounds.x + bounds.width));

  return {
    x: maxX + DOCUMENTATION_LAYOUT.offsetFromSelection,
    y: minY,
  };
}

function createTextNode(
  name: string,
  text: string,
  fontSize: number,
  color: string,
  settings: PluginSettings,
): TextNode {
  const node = figma.createText();
  node.name = name;
  node.fontName = getFontName(settings);
  node.characters = text;
  node.fontSize = fontSize;
  node.fills = [
    {
      type: "SOLID",
      color: hexToRgb(color),
    },
  ];
  setGeneratedBy(node);
  return node;
}

function formatGeneratedDate(): string {
  return new Date().toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function createDivider(): RectangleNode {
  const divider = figma.createRectangle();
  divider.name = "Divider";
  divider.resizeWithoutConstraints(1, DOCUMENTATION_LAYOUT.dividerHeight);
  divider.fills = [
    {
      type: "SOLID",
      color: hexToRgb("#E8E8E8"),
    },
  ];
  divider.layoutAlign = "STRETCH";
  setGeneratedBy(divider);
  return divider;
}

function createHeader(totalIcons: number, settings: PluginSettings): FrameNode {
  const header = figma.createFrame();
  const title = createTextNode(
    "Title",
    "NameIt Documentation",
    28,
    "#111111",
    settings,
  );
  const date = createTextNode(
    "Generated Date",
    `Generated on ${formatGeneratedDate()}`,
    13,
    "#6B7280",
    settings,
  );
  const iconCount = createTextNode(
    "Icon Count",
    `Icons: ${totalIcons}`,
    13,
    "#6B7280",
    settings,
  );
  const divider = createDivider();

  header.name = "Header";
  header.fills = [];
  header.layoutMode = "VERTICAL";
  header.primaryAxisSizingMode = "AUTO";
  header.counterAxisSizingMode = "FIXED";
  header.layoutAlign = "STRETCH";
  header.itemSpacing = DOCUMENTATION_LAYOUT.headerSpacing;
  header.paddingTop = 0;
  header.paddingRight = 0;
  header.paddingBottom = 0;
  header.paddingLeft = 0;
  setGeneratedBy(header);

  title.textAutoResize = "WIDTH_AND_HEIGHT";
  date.textAutoResize = "WIDTH_AND_HEIGHT";
  iconCount.textAutoResize = "WIDTH_AND_HEIGHT";

  header.appendChild(title);
  header.appendChild(date);
  header.appendChild(iconCount);
  header.appendChild(divider);

  return header;
}

function createDocumentationFrame(
  icons: readonly IconNode[],
  settings: PluginSettings,
): FrameNode {
  const frame = figma.createFrame();
  const position = getDocumentationFramePosition(icons);

  frame.name = findAvailableFrameName(DOCUMENTATION_LAYOUT.frameName);
  frame.x = position.x;
  frame.y = position.y;
  frame.resizeWithoutConstraints(getDocumentationFrameWidth(), 400);
  frame.fills = [
    {
      type: "SOLID",
      color: {
        r: 1,
        g: 1,
        b: 1,
      },
    },
  ];
  frame.layoutMode = "VERTICAL";
  frame.primaryAxisSizingMode = "AUTO";
  frame.counterAxisSizingMode = "FIXED";
  frame.primaryAxisAlignItems = "MIN";
  frame.counterAxisAlignItems = "MIN";
  frame.itemSpacing = DOCUMENTATION_LAYOUT.frameSpacing;
  frame.paddingTop = DOCUMENTATION_LAYOUT.framePadding;
  frame.paddingRight = DOCUMENTATION_LAYOUT.framePadding;
  frame.paddingBottom = DOCUMENTATION_LAYOUT.framePadding;
  frame.paddingLeft = DOCUMENTATION_LAYOUT.framePadding;
  setGeneratedBy(frame);

  frame.appendChild(createHeader(icons.length, settings));

  return frame;
}

function isPaintArray(value: unknown): value is readonly Paint[] {
  return Array.isArray(value);
}

function recolorSolidPaints(paints: readonly Paint[], color: RGB): Paint[] {
  return paints.map((paint) =>
    paint.type === "SOLID"
      ? {
          ...paint,
          color,
        }
      : paint,
  );
}

function applyIconStyle(node: SceneNode, settings: PluginSettings): void {
  const color = hexToRgb(settings.svgIconColor);
  const paintableNode = node as SceneNode & {
    fills?: unknown;
    strokes?: unknown;
  };

  if (isPaintArray(paintableNode.fills) && paintableNode.fills.length > 0) {
    try {
      (paintableNode as SceneNode & { fills: Paint[] }).fills =
        recolorSolidPaints(paintableNode.fills, color);
    } catch {
      // Some instance descendants cannot be directly overridden.
    }
  }

  if (isPaintArray(paintableNode.strokes) && paintableNode.strokes.length > 0) {
    try {
      (paintableNode as SceneNode & { strokes: Paint[] }).strokes =
        recolorSolidPaints(paintableNode.strokes, color);
    } catch {
      // Some instance descendants cannot be directly overridden.
    }

    if ("strokeWeight" in paintableNode) {
      try {
        (paintableNode as SceneNode & { strokeWeight: number }).strokeWeight =
          settings.strokeWidth;
      } catch {
        // Some instance descendants cannot be directly overridden.
      }
    }
  }

  if (!hasChildren(node)) {
    return;
  }

  for (const child of getNodeChildren(node)) {
    applyIconStyle(child, settings);
  }
}

function duplicateIcon(icon: IconNode): IconNode {
  const duplicate = icon.clone() as IconNode;
  duplicate.name = stripDuplicateNameSuffix(getNodeName(icon));
  duplicate.setPluginData(
    PLUGIN_DATA_KEYS.originalIconId,
    getNodeId(icon) ?? "",
  );
  setGeneratedBy(duplicate);
  return duplicate;
}

function applyGeneratedStrokeOptimization(
  sourceIcon: IconNode,
  generatedIcon: IconNode,
  recommendedStroke: number | undefined,
  optimizationSummary: StrokeOptimizationSummary | null,
): void {
  if (recommendedStroke === undefined) {
    return;
  }

  const optimizationStats = applyRecommendedStrokeToGeneratedNode(
    generatedIcon,
    recommendedStroke,
    {
      onDecision: DEBUG_LOGS_ENABLED
        ? (decision) => {
            logDebug(
              `${getNodeName(sourceIcon)}\nCurrent ${decision.currentStroke.toFixed(1)}\nRecommended ${decision.recommendedStroke.toFixed(1)}\nDecision ${decision.decision === "applied" ? "APPLIED" : "SKIPPED"}\n--------------------`,
            );
          }
        : undefined,
    },
  );
  addStrokeOptimizationStats(optimizationSummary, optimizationStats);
}
type LayoutSizingNode = SceneNode & {
  layoutSizingHorizontal: "FIXED" | "HUG" | "FILL";
  layoutSizingVertical: "FIXED" | "HUG" | "FILL";
};

function setFixedLayoutSizing(node: SceneNode): void {
  const layoutNode = node as SceneNode & Partial<LayoutSizingNode>;

  try {
    if ("layoutSizingHorizontal" in layoutNode) {
      layoutNode.layoutSizingHorizontal = "FIXED";
    }

    if ("layoutSizingVertical" in layoutNode) {
      layoutNode.layoutSizingVertical = "FIXED";
    }
  } catch {
    // Some generated descendants do not expose layout sizing overrides.
  }
}

function normalizeGeneratedIconSize(
  icon: IconNode,
  containerSize: number,
): void {
  const largestDimension = Math.max(icon.width, icon.height);

  if (!Number.isFinite(largestDimension) || largestDimension <= 0) {
    return;
  }

  const scale = containerSize / largestDimension;

  if (Math.abs(scale - 1) <= 0.001) {
    return;
  }

  try {
    icon.rescale(scale);
  } catch {
    try {
      icon.resizeWithoutConstraints(icon.width * scale, icon.height * scale);
    } catch {
      // If Figma rejects resizing this node, keep the wrapper frame fixed.
    }
  }
}

function applyGeneratedIconStyle(
  sourceIcon: IconNode,
  generatedIcon: IconNode,
  settings: PluginSettings,
  recommendedStroke: number | undefined,
  optimizationSummary: StrokeOptimizationSummary | null,
): void {
  applyIconStyle(generatedIcon, settings);
  applyGeneratedStrokeOptimization(
    sourceIcon,
    generatedIcon,
    recommendedStroke,
    optimizationSummary,
  );
}

function createIconContainer(icon: IconNode): FrameNode {
  const container = figma.createFrame();
  const containerSize = DOCUMENTATION_LAYOUT.iconContainerSize;

  container.name = "Icon Container";
  container.resizeWithoutConstraints(containerSize, containerSize);
  container.fills = [];
  container.clipsContent = false;
  container.layoutAlign = "CENTER";
  container.primaryAxisSizingMode = "FIXED";
  container.counterAxisSizingMode = "FIXED";
  setFixedLayoutSizing(container);
  setGeneratedBy(container);

  normalizeGeneratedIconSize(icon, containerSize);
  setFixedLayoutSizing(icon);

  if ("constraints" in icon) {
    icon.constraints = {
      horizontal: "CENTER",
      vertical: "CENTER",
    };
  }
  container.appendChild(icon);
  icon.x = (containerSize - icon.width) / 2;
  icon.y = (containerSize - icon.height) / 2;
  container.resizeWithoutConstraints(containerSize, containerSize);

  return container;
}

function createLabel(icon: IconNode, settings: PluginSettings): TextNode {
  const labelText = formatIconName(getNodeName(icon));
  const label = figma.createText();

  applyTextStyle(label, labelText, settings);
  label.textAutoResize = "HEIGHT";
  label.resizeWithoutConstraints(
    DOCUMENTATION_LAYOUT.cardWidth - DOCUMENTATION_LAYOUT.cardPadding * 2,
    settings.fontSize * 2.8,
  );
  label.textTruncation = "ENDING";
  label.maxLines = 2;
  label.layoutAlign = "STRETCH";
  label.setPluginData(PLUGIN_DATA_KEYS.originalIconId, getNodeId(icon) ?? "");
  label.setPluginData(PLUGIN_DATA_KEYS.createdVersion, CREATED_VERSION);
  setGeneratedBy(label);

  return label;
}

function createIconCard(
  icon: IconNode,
  settings: PluginSettings,
  recommendations: StrokeRecommendationLookup,
  optimizationSummary: StrokeOptimizationSummary | null,
): FrameNode {
  const labelText = formatIconName(getNodeName(icon));
  const card = figma.createFrame();
  const duplicatedIcon = duplicateIcon(icon);
  const iconContainer = createIconContainer(duplicatedIcon);
  const label = createLabel(icon, settings);

  applyGeneratedIconStyle(
    icon,
    duplicatedIcon,
    settings,
    getRecommendedStroke(icon, recommendations),
    optimizationSummary,
  );

  card.name = `Card - ${labelText}`;
  card.resizeWithoutConstraints(
    DOCUMENTATION_LAYOUT.cardWidth,
    DOCUMENTATION_LAYOUT.cardHeight,
  );
  card.fills = [
    {
      type: "SOLID",
      color: {
        r: 1,
        g: 1,
        b: 1,
      },
    },
  ];
  card.strokes = [
    {
      type: "SOLID",
      color: hexToRgb("#E8E8E8"),
    },
  ];
  card.strokeWeight = 1;
  card.cornerRadius = 12;
  card.layoutMode = "VERTICAL";
  card.primaryAxisSizingMode = "FIXED";
  card.counterAxisSizingMode = "FIXED";
  card.primaryAxisAlignItems = "CENTER";
  card.counterAxisAlignItems = "CENTER";
  card.itemSpacing = DOCUMENTATION_LAYOUT.cardSpacing;
  card.paddingTop = DOCUMENTATION_LAYOUT.cardPadding;
  card.paddingRight = DOCUMENTATION_LAYOUT.cardPadding;
  card.paddingBottom = DOCUMENTATION_LAYOUT.cardPadding;
  card.paddingLeft = DOCUMENTATION_LAYOUT.cardPadding;
  card.clipsContent = false;
  card.setPluginData(PLUGIN_DATA_KEYS.originalIconId, getNodeId(icon) ?? "");
  setGeneratedBy(card);

  label.layoutAlign = "STRETCH";

  card.appendChild(iconContainer);
  card.appendChild(label);

  return card;
}

function createIconCardSafe(
  icon: IconNode,
  settings: PluginSettings,
  recommendations: StrokeRecommendationLookup,
  optimizationSummary: StrokeOptimizationSummary | null,
): FrameNode | null {
  try {
    return isAvailableSceneNode(icon)
      ? createIconCard(icon, settings, recommendations, optimizationSummary)
      : null;
  } catch {
    return null;
  }
}

function createIconGrid(cards: readonly FrameNode[]): FrameNode {
  const grid = figma.createFrame();

  grid.name = "Icon Grid";
  grid.resizeWithoutConstraints(
    getGridWidth(),
    DOCUMENTATION_LAYOUT.cardHeight,
  );
  grid.fills = [];
  grid.layoutMode = "HORIZONTAL";
  grid.layoutWrap = "WRAP";
  grid.primaryAxisSizingMode = "FIXED";
  grid.counterAxisSizingMode = "AUTO";
  grid.primaryAxisAlignItems = "MIN";
  grid.counterAxisAlignItems = "MIN";
  grid.counterAxisAlignContent = "AUTO";
  grid.itemSpacing = DOCUMENTATION_LAYOUT.columnGap;
  grid.counterAxisSpacing = DOCUMENTATION_LAYOUT.rowGap;
  grid.paddingTop = 0;
  grid.paddingRight = 0;
  grid.paddingBottom = 0;
  grid.paddingLeft = 0;
  grid.layoutAlign = "STRETCH";
  setGeneratedBy(grid);

  for (const card of cards) {
    grid.appendChild(card);
  }

  return grid;
}

async function createSection(
  title: string,
  icons: readonly IconNode[],
  settings: PluginSettings,
  recommendations: StrokeRecommendationLookup,
  optimizationSummary: StrokeOptimizationSummary | null,
  onIconGenerated: () => Promise<void>,
): Promise<FrameNode> {
  const section = figma.createFrame();
  const sectionTitle = createTextNode(
    "Section Title",
    title,
    16,
    "#111111",
    settings,
  );
  const cards: FrameNode[] = [];

  for (const icon of icons) {
    const card = createIconCardSafe(
      icon,
      settings,
      recommendations,
      optimizationSummary,
    );

    if (card) {
      cards.push(card);
    }

    await onIconGenerated();
  }

  const grid = createIconGrid(cards);

  section.name = title;
  section.fills = [];
  section.layoutMode = "VERTICAL";
  section.primaryAxisSizingMode = "AUTO";
  section.counterAxisSizingMode = "FIXED";
  section.layoutAlign = "STRETCH";
  section.itemSpacing = DOCUMENTATION_LAYOUT.sectionSpacing;
  section.paddingTop = 0;
  section.paddingRight = 0;
  section.paddingBottom = 0;
  section.paddingLeft = 0;
  setGeneratedBy(section);

  sectionTitle.textAutoResize = "WIDTH_AND_HEIGHT";

  section.appendChild(sectionTitle);
  section.appendChild(grid);

  return section;
}

interface DocumentationIconGroup {
  title: string;
  icons: IconNode[];
}

function hasDiscoverableIcons(node: SceneNode): boolean {
  return discoverIconNodes([node]).length > 0;
}

function isStandaloneIconSelection(node: SceneNode): boolean {
  return (
    isComponentIconNode(node) ||
    isArtworkIconNode(node) ||
    (hasChildren(node) &&
      isSmallArtworkContainer(node) &&
      !hasNestedArtworkContainer(node))
  );
}

function getExistingDocumentationSectionCandidates(
  selection: readonly SceneNode[],
): SceneNode[] {
  const candidates: SceneNode[] = [];

  for (const selectedNode of selection) {
    if (
      !isAvailableSceneNode(selectedNode) ||
      !hasChildren(selectedNode) ||
      isStandaloneIconSelection(selectedNode)
    ) {
      continue;
    }

    const iconContainerChildren = getNodeChildren(selectedNode).filter(
      (child) =>
        hasChildren(child) &&
        !isStandaloneIconSelection(child) &&
        hasDiscoverableIcons(child),
    );
    const sectionChildren = iconContainerChildren.filter(
      (child) => getNodeName(child, "") !== "Icon Grid",
    );

    if (sectionChildren.length > 0) {
      candidates.push(...sectionChildren);
      continue;
    }

    if (iconContainerChildren.length > 0) {
      candidates.push(selectedNode);
    }
  }

  return candidates;
}

function createDocumentationIconGroups(
  selection: readonly SceneNode[],
  icons: readonly IconNode[],
): DocumentationIconGroup[] {
  const availableIconsById = new Map<string, IconNode>();
  const groupedIconIds = new Set<string>();
  const groups: DocumentationIconGroup[] = [];

  for (const icon of icons) {
    const iconId = getNodeId(icon);

    if (iconId) {
      availableIconsById.set(iconId, icon);
    }
  }

  for (const sectionCandidate of getExistingDocumentationSectionCandidates(
    selection,
  )) {
    const sectionIcons = discoverIconNodes([sectionCandidate]).filter(
      (icon) => {
        const iconId = getNodeId(icon);
        return Boolean(
          iconId &&
          availableIconsById.has(iconId) &&
          !groupedIconIds.has(iconId),
        );
      },
    );

    if (sectionIcons.length === 0) {
      continue;
    }

    for (const icon of sectionIcons) {
      const iconId = getNodeId(icon);

      if (iconId) {
        groupedIconIds.add(iconId);
      }
    }

    groups.push({
      title: formatIconName(getNodeName(sectionCandidate, "General")),
      icons: sectionIcons,
    });
  }

  const remainingIcons = icons.filter((icon) => {
    const iconId = getNodeId(icon);
    return !iconId || !groupedIconIds.has(iconId);
  });

  if (remainingIcons.length > 0) {
    groups.push({
      title: "General",
      icons: remainingIcons,
    });
  }

  return groups.length > 0
    ? groups
    : [
        {
          title: "General",
          icons: [...icons],
        },
      ];
}

async function createDocumentationSections(
  groups: readonly DocumentationIconGroup[],
  settings: PluginSettings,
  recommendations: StrokeRecommendationLookup,
  optimizationSummary: StrokeOptimizationSummary | null,
  onIconGenerated: () => Promise<void>,
): Promise<FrameNode[]> {
  const sections: FrameNode[] = [];

  for (const group of groups) {
    sections.push(
      await createSection(
        group.title,
        group.icons,
        settings,
        recommendations,
        optimizationSummary,
        onIconGenerated,
      ),
    );
  }

  return sections;
}

function isCuratableIconNode(node: BaseNode | null): node is IconNode {
  if (!isAvailableBaseNode(node) || !("type" in node)) {
    return false;
  }

  try {
    const sceneNode = node as SceneNode;
    const nodeType = getSceneNodeType(sceneNode);

    return (
      isComponentIconNode(sceneNode) ||
      isArtworkIconNode(sceneNode) ||
      nodeType === "FRAME" ||
      nodeType === "GROUP"
    );
  } catch {
    return false;
  }
}

async function getCuratedIconById(iconId: string): Promise<IconNode | null> {
  try {
    const node = await figma.getNodeByIdAsync(iconId);
    return isCuratableIconNode(node) ? node : null;
  } catch {
    return null;
  }
}

function getCuratedLibraryFramePosition(): Pick<Vector, "x" | "y"> {
  const selectionBounds = getCurrentSelection()
    .map((node) => {
      try {
        return isAvailableSceneNode(node) ? node.absoluteBoundingBox : null;
      } catch {
        return null;
      }
    })
    .filter((bounds): bounds is Rect => bounds !== null);

  if (selectionBounds.length === 0) {
    return {
      x: figma.viewport.center.x,
      y: figma.viewport.center.y,
    };
  }

  const maxX = Math.max(
    ...selectionBounds.map((bounds) => bounds.x + bounds.width),
  );
  const minY = Math.min(...selectionBounds.map((bounds) => bounds.y));

  return {
    x: maxX + CURATED_LIBRARY_LAYOUT.offsetFromSelection,
    y: minY,
  };
}

function createCuratedLibraryFrame(settings: LibrarySettings): FrameNode {
  const frame = figma.createFrame();
  const position = getCuratedLibraryFramePosition();

  frame.name = CURATED_LIBRARY_LAYOUT.frameName;
  frame.x = position.x;
  frame.y = position.y;
  frame.resizeWithoutConstraints(CURATED_LIBRARY_LAYOUT.width, 400);
  frame.fills = [
    {
      type: "SOLID",
      color: {
        r: 1,
        g: 1,
        b: 1,
      },
    },
  ];
  frame.layoutMode = "VERTICAL";
  frame.primaryAxisSizingMode = "AUTO";
  frame.counterAxisSizingMode = "FIXED";
  frame.primaryAxisAlignItems = "MIN";
  frame.counterAxisAlignItems = "MIN";
  frame.itemSpacing = settings.categoryGap;
  frame.paddingTop = CURATED_LIBRARY_LAYOUT.framePadding;
  frame.paddingRight = CURATED_LIBRARY_LAYOUT.framePadding;
  frame.paddingBottom = CURATED_LIBRARY_LAYOUT.framePadding;
  frame.paddingLeft = CURATED_LIBRARY_LAYOUT.framePadding;
  setGeneratedBy(frame);

  return frame;
}

function createCuratedSectionFrame(categoryName: string): FrameNode {
  const section = figma.createFrame();

  section.name = categoryName;
  section.fills = [];
  section.resizeWithoutConstraints(CURATED_LIBRARY_LAYOUT.contentWidth, 120);
  section.layoutMode = "VERTICAL";
  section.primaryAxisSizingMode = "AUTO";
  section.counterAxisSizingMode = "FIXED";
  section.primaryAxisAlignItems = "MIN";
  section.counterAxisAlignItems = "MIN";
  section.itemSpacing = CURATED_LIBRARY_LAYOUT.sectionSpacing;
  section.layoutAlign = "STRETCH";
  section.paddingTop = 0;
  section.paddingRight = 0;
  section.paddingBottom = 0;
  section.paddingLeft = 0;
  setGeneratedBy(section);

  return section;
}

function createCuratedIconsGrid(settings: LibrarySettings): FrameNode {
  const grid = figma.createFrame();

  grid.name = "Icon Grid";
  grid.fills = [];
  grid.resizeWithoutConstraints(
    CURATED_LIBRARY_LAYOUT.contentWidth,
    settings.cardSize,
  );
  grid.layoutMode = "HORIZONTAL";
  grid.layoutWrap = "WRAP";
  grid.primaryAxisSizingMode = "FIXED";
  grid.counterAxisSizingMode = "AUTO";
  grid.primaryAxisAlignItems = "MIN";
  grid.counterAxisAlignItems = "MIN";
  grid.counterAxisAlignContent = "AUTO";
  grid.itemSpacing = settings.gridGap;
  grid.counterAxisSpacing = settings.gridGap;
  grid.paddingTop = 0;
  grid.paddingRight = 0;
  grid.paddingBottom = 0;
  grid.paddingLeft = 0;
  grid.layoutAlign = "STRETCH";
  setGeneratedBy(grid);

  return grid;
}

function applyCuratedIconStyle(
  node: SceneNode,
  settings: LibrarySettings,
): void {
  const rgbColor = hexToRgb(settings.iconColor);
  const paintableNode = node as SceneNode & {
    fills?: unknown;
    strokes?: unknown;
  };

  if (isPaintArray(paintableNode.fills) && paintableNode.fills.length > 0) {
    try {
      (paintableNode as SceneNode & { fills: Paint[] }).fills =
        recolorSolidPaints(paintableNode.fills, rgbColor);
    } catch {
      // Some instance descendants cannot be directly overridden.
    }
  }

  if (isPaintArray(paintableNode.strokes) && paintableNode.strokes.length > 0) {
    try {
      (paintableNode as SceneNode & { strokes: Paint[] }).strokes =
        recolorSolidPaints(paintableNode.strokes, rgbColor);
    } catch {
      // Some instance descendants cannot be directly overridden.
    }

    if ("strokeWeight" in paintableNode) {
      try {
        (paintableNode as SceneNode & { strokeWeight: number }).strokeWeight =
          settings.strokeWidth;
      } catch {
        // Some instance descendants cannot be directly overridden.
      }
    }
  }

  if (hasChildren(node)) {
    for (const child of getNodeChildren(node)) {
      applyCuratedIconStyle(child, settings);
    }
  }
}

function applyCuratedGeneratedIconStyle(
  sourceIcon: IconNode,
  generatedIcon: IconNode,
  settings: LibrarySettings,
  recommendedStroke: number | undefined,
  optimizationSummary: StrokeOptimizationSummary | null,
): void {
  applyCuratedIconStyle(generatedIcon, settings);
  applyGeneratedStrokeOptimization(
    sourceIcon,
    generatedIcon,
    recommendedStroke,
    optimizationSummary,
  );
}

function createCuratedIconLabel(
  icon: IconNode,
  settings: LibrarySettings,
): TextNode {
  const labelSettings: PluginSettings = {
    ...DEFAULT_PLUGIN_SETTINGS,
    fontWeight: settings.labelWeight,
  };
  const label = createTextNode(
    "Icon Name",
    formatIconName(getNodeName(icon)),
    settings.labelSize,
    settings.textColor,
    labelSettings,
  );

  label.textAlignHorizontal = "CENTER";
  label.textAutoResize = "HEIGHT";
  label.resizeWithoutConstraints(
    settings.cardSize - settings.cardPadding * 2,
    settings.labelSize * 2.8,
  );
  label.textTruncation = "ENDING";
  label.maxLines = 2;
  label.layoutAlign = "STRETCH";
  label.setPluginData(PLUGIN_DATA_KEYS.originalIconId, getNodeId(icon) ?? "");

  return label;
}

function createCuratedIconCard(
  icon: IconNode,
  settings: LibrarySettings,
  recommendations: StrokeRecommendationLookup,
  optimizationSummary: StrokeOptimizationSummary | null,
): FrameNode {
  const card = figma.createFrame();
  const duplicatedIcon = duplicateIcon(icon);
  const iconContainer = createIconContainer(duplicatedIcon);
  const label = createCuratedIconLabel(icon, settings);

  applyCuratedGeneratedIconStyle(
    icon,
    duplicatedIcon,
    settings,
    getRecommendedStroke(icon, recommendations),
    optimizationSummary,
  );

  card.name = `Card - ${formatIconName(getNodeName(icon))}`;
  card.resizeWithoutConstraints(settings.cardSize, settings.cardSize);
  card.fills = [
    {
      type: "SOLID",
      color: {
        ...hexToRgb(settings.cardBackground),
      },
    },
  ];
  card.strokes = [
    {
      type: "SOLID",
      color: hexToRgb(settings.borderColor),
    },
  ];
  card.strokeWeight = settings.borderWidth;
  card.cornerRadius = settings.cornerRadius;
  card.layoutMode = "VERTICAL";
  card.primaryAxisSizingMode = "FIXED";
  card.counterAxisSizingMode = "FIXED";
  card.primaryAxisAlignItems = "CENTER";
  card.counterAxisAlignItems = "CENTER";
  card.itemSpacing = settings.verticalGap;
  card.paddingTop = settings.cardPadding;
  card.paddingRight = settings.cardPadding;
  card.paddingBottom = settings.cardPadding;
  card.paddingLeft = settings.cardPadding;
  card.clipsContent = false;
  card.setPluginData(PLUGIN_DATA_KEYS.originalIconId, getNodeId(icon) ?? "");
  setGeneratedBy(card);

  iconContainer.layoutAlign = "CENTER";
  card.appendChild(iconContainer);
  card.appendChild(label);

  return card;
}

function createCuratedIconCardSafe(
  icon: IconNode,
  settings: LibrarySettings,
  recommendations: StrokeRecommendationLookup,
  optimizationSummary: StrokeOptimizationSummary | null,
): FrameNode | null {
  try {
    return isAvailableSceneNode(icon)
      ? createCuratedIconCard(
          icon,
          settings,
          recommendations,
          optimizationSummary,
        )
      : null;
  } catch {
    return null;
  }
}

async function createCuratedCategorySection(
  category: CuratedLibraryCategorySelection,
  settings: LibrarySettings,
  iconsById: ReadonlyMap<string, IconNode>,
  recommendations: StrokeRecommendationLookup,
  optimizationSummary: StrokeOptimizationSummary | null,
  onIconProcessed: () => Promise<void>,
): Promise<FrameNode | null> {
  const section = createCuratedSectionFrame(category.name);
  const title = createTextNode(
    "Category Title",
    category.name,
    22,
    "#111111",
    DEFAULT_PLUGIN_SETTINGS,
  );
  const iconGrid = createCuratedIconsGrid(settings);

  title.textAutoResize = "WIDTH_AND_HEIGHT";

  for (const iconId of category.iconIds) {
    const icon = iconsById.get(iconId) ?? null;
    const iconCard = icon
      ? createCuratedIconCardSafe(
          icon,
          settings,
          recommendations,
          optimizationSummary,
        )
      : null;

    if (iconCard) {
      iconGrid.appendChild(iconCard);
    }

    await onIconProcessed();
  }

  if (iconGrid.children.length === 0) {
    return null;
  }

  section.appendChild(title);
  section.appendChild(iconGrid);

  return section;
}

async function generateCuratedLibrary(
  categories: readonly CuratedLibraryCategorySelection[],
  settings: LibrarySettings,
  smartStrokeOptimization: boolean,
): Promise<void> {
  const normalizedSettings = normalizeLibrarySettings(settings);
  const selectedCategories = categories.filter(
    (category) => category.iconIds.length > 0,
  );
  const selectedIconTotal = selectedCategories.reduce(
    (total, category) => total + category.iconIds.length,
    0,
  );

  if (selectedCategories.length === 0) {
    showError("Select at least one icon to generate a library.");
    return;
  }

  try {
    await loadFont(DEFAULT_PLUGIN_SETTINGS);
    await loadFont({
      ...DEFAULT_PLUGIN_SETTINGS,
      fontWeight: normalizedSettings.labelWeight,
    });
  } catch {
    showError(
      `Could not load ${DEFAULT_PLUGIN_SETTINGS.fontFamily} ${DEFAULT_PLUGIN_SETTINGS.fontWeight}. Please make sure the font is available in Figma and try again.`,
    );
    return;
  }

  try {
    let completedIcons = 0;
    const reportProgress = async (message?: string): Promise<void> => {
      showProgress(
        completedIcons,
        selectedIconTotal,
        message ?? getProgressMessage(completedIcons, selectedIconTotal),
      );
      await yieldToUi();
    };
    const handleIconProcessed = async (): Promise<void> => {
      completedIcons += 1;
      await reportProgress();
    };

    await reportProgress("Preparing...");
    const selectedIconIds = getSelectedCuratedIconIds(selectedCategories);
    const iconsById = await getCuratedIconsById(selectedIconIds);
    const selectedIcons = getAvailableCuratedIcons(selectedIconIds, iconsById);
    const strokeSettings: PluginSettings = {
      ...currentSettings,
      strokeWidth: normalizedSettings.strokeWidth,
      smartStrokeOptimization,
    };
    const strokeAnalysisResults = await sendSmartStrokeOptimizationResults(
      selectedIcons,
      strokeSettings,
    );
    const strokeRecommendations = createStrokeRecommendationLookup(
      selectedIcons,
      strokeAnalysisResults,
    );
    const strokeOptimizationSummary = strokeAnalysisResults
      ? createStrokeOptimizationSummary(strokeAnalysisResults.length)
      : null;
    const libraryFrame = createCuratedLibraryFrame(normalizedSettings);
    const title = createTextNode(
      "Library Title",
      CURATED_LIBRARY_LAYOUT.frameName,
      28,
      "#111111",
      DEFAULT_PLUGIN_SETTINGS,
    );

    title.textAutoResize = "WIDTH_AND_HEIGHT";
    libraryFrame.appendChild(title);

    for (const category of selectedCategories) {
      const section = await createCuratedCategorySection(
        category,
        normalizedSettings,
        iconsById,
        strokeRecommendations,
        strokeOptimizationSummary,
        handleIconProcessed,
      );

      if (section) {
        libraryFrame.appendChild(section);
      }
    }

    if (libraryFrame.children.length === 1) {
      libraryFrame.remove();
      showError("The selected icons are no longer available.");
      return;
    }

    await reportProgress("Finalizing...");
    figma.currentPage.selection = [libraryFrame];
    figma.viewport.scrollAndZoomIntoView([libraryFrame]);
    showGenerationComplete(selectedIconTotal);
    showSuccess("\u2705 Enterprise Icon Library Created Successfully");

    if (strokeOptimizationSummary) {
      postMessageToUi(
        createStrokeOptimizationSummaryMessage(strokeOptimizationSummary),
      );
    }

    await sendSelectionStateToUi();
  } catch (error) {
    showError(
      error instanceof Error
        ? error.message
        : "Could not generate the icon library. Please try again.",
    );
  }
}
async function generateDocumentation(settings: PluginSettings): Promise<void> {
  const normalizedSettings = normalizePluginSettings(settings);
  const icons = discoverIconNodes(getCurrentSelection());
  currentSettings = normalizedSettings;
  await saveSmartStrokeOptimizationSetting(
    normalizedSettings.smartStrokeOptimization,
  );

  if (icons.length === 0) {
    showError("No icons/components selected.");
    return;
  }

  try {
    await loadFont(normalizedSettings);
  } catch {
    showError(
      `Could not load ${normalizedSettings.fontFamily} ${normalizedSettings.fontWeight}. Please make sure the font is available in Figma and try again.`,
    );
    return;
  }

  try {
    let completedIcons = 0;
    const reportProgress = async (message?: string): Promise<void> => {
      showProgress(
        completedIcons,
        icons.length,
        message ?? getProgressMessage(completedIcons, icons.length),
      );
      await yieldToUi();
    };
    const handleIconGenerated = async (): Promise<void> => {
      completedIcons += 1;
      await reportProgress();
    };

    await reportProgress("Preparing...");
    const strokeAnalysisResults = await sendSmartStrokeOptimizationResults(
      icons,
      normalizedSettings,
    );
    const strokeRecommendations = createStrokeRecommendationLookup(
      icons,
      strokeAnalysisResults,
    );
    const strokeOptimizationSummary = strokeAnalysisResults
      ? createStrokeOptimizationSummary(strokeAnalysisResults.length)
      : null;
    const documentationGroups = createDocumentationIconGroups(
      getCurrentSelection(),
      icons,
    );
    const documentationFrame = createDocumentationFrame(
      icons,
      normalizedSettings,
    );
    const sections = await createDocumentationSections(
      documentationGroups,
      normalizedSettings,
      strokeRecommendations,
      strokeOptimizationSummary,
      handleIconGenerated,
    );

    await reportProgress("Finalizing...");

    for (const section of sections) {
      documentationFrame.appendChild(section);
    }

    figma.currentPage.selection = [documentationFrame];
    figma.viewport.scrollAndZoomIntoView([documentationFrame]);
    showGenerationComplete(icons.length);
    showSuccess(
      `Generated documentation with ${icons.length} ${icons.length === 1 ? "icon" : "icons"}.`,
    );

    if (strokeOptimizationSummary) {
      postMessageToUi(
        createStrokeOptimizationSummaryMessage(strokeOptimizationSummary),
      );
    }

    await sendSelectionStateToUi();
  } catch (error) {
    showError(
      error instanceof Error
        ? error.message
        : "Could not generate documentation. Please try again.",
    );
  }
}
async function handleUiMessage(message: UiToPluginMessage): Promise<void> {
  if (message.type === "ui-ready") {
    sendSettingsToUi(currentSettings);
    await sendSelectionStateToUi();
    return;
  }

  if (message.type === "save-settings") {
    const normalizedSettings = normalizePluginSettings(message.settings);
    currentSettings = normalizedSettings;
    await saveSmartStrokeOptimizationSetting(
      normalizedSettings.smartStrokeOptimization,
    );
    await sendSelectionStateToUi();
    return;
  }

  if (message.type === "generate-documentation") {
    await generateDocumentation(message.settings);
    return;
  }

  if (message.type === "generate-curated-library") {
    await generateCuratedLibrary(
      message.categories,
      message.settings,
      message.smartStrokeOptimization,
    );
    return;
  }

  if (message.type === "close-plugin") {
    figma.closePlugin();
  }
}

async function initializePlugin(): Promise<void> {
  currentSettings = {
    ...DEFAULT_PLUGIN_SETTINGS,
    smartStrokeOptimization: await loadSmartStrokeOptimizationSetting(),
  };
  sendSettingsToUi(currentSettings);
  await sendSelectionStateToUi();
}

function reportUnexpectedError(error: unknown, fallbackMessage: string): void {
  console.error("[NameIt] Unexpected plugin error:", error);
  showError(error instanceof Error ? error.message : fallbackMessage);
}

function runPluginTask(
  task: () => Promise<void>,
  fallbackMessage: string,
): void {
  task().catch((error: unknown) => {
    reportUnexpectedError(error, fallbackMessage);
  });
}

figma.showUI(__html__, {
  width: UI_SIZE.width,
  height: UI_SIZE.height,
  title: "NameIt",
});

runPluginTask(
  () => initializePlugin(),
  "NameIt could not initialize. Please close and reopen the plugin.",
);

figma.ui.onmessage = (message: unknown) => {
  if (!isUiToPluginMessage(message)) {
    return;
  }

  runPluginTask(
    () => handleUiMessage(message),
    "NameIt could not complete that action. Please try again.",
  );
};

figma.on("selectionchange", () => {
  runPluginTask(
    () => sendSelectionStateToUi(),
    "NameIt could not read the current selection.",
  );
});
