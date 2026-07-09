import { createCategorySection } from "./components/CategorySection";
import { filterIconCategories } from "./utils/filterIcons";
import type {
  LibraryColorSettingKey,
  LibraryNumericSettingKey,
  LibrarySettings,
} from "./utils/librarySettings";
type FontWeight = number;
type HorizontalAlignment = "left" | "center" | "right";
type WorkspaceId = "documentation" | "curate-icons";

interface SelectedIcon {
  id: string;
  name: string;
  formattedName: string;
  type: string;
  previewSvg?: string;
  previewImageUrl?: string;
}

interface PluginSettings {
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

interface StrokeAnalysisBounds {
  width: number;
  height: number;
  area: number;
}

interface StrokeAnalysisMetrics {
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

interface StrokeAnalysisResult {
  id: string;
  name: string;
  complexityScore: number;
  recommendedStroke: number;
  metrics: StrokeAnalysisMetrics;
}

interface StrokeOptimizationSummary {
  iconsAnalyzed: number;
  appliedCount: number;
  alreadyOptimizedCount: number;
  belowThresholdCount: number;
  averageStrokeReduction: number;
}

interface StrokeDistributionItem {
  stroke: number;
  count: number;
}

interface StrokeOptimizationPreviewSummary {
  totalIcons: number;
  libraryComplexity: "Low" | "Medium" | "High";
  averageComplexity: number;
  medianComplexity: number;
  standardDeviation: number;
  lowestScore: number;
  highestScore: number;
  percentiles: {
    p10: number;
    p25: number;
    p50: number;
    p75: number;
    p90: number;
  };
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

interface CurateIconReference {
  id: string;
  metadataId: string;
  name: string;
  normalizedName: string;
  tokens: string[];
  primaryCategory: string;
  matchedKeywords: string[];
}

interface CurateIconsCategory {
  id: string;
  name: string;
  count: number;
  icons: CurateIconReference[];
}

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

type PluginToUiMessage =
  | {
      type: "icons-selection";
      icons: SelectedIcon[];
    }
  | {
      type: "settings-loaded";
      settings: PluginSettings;
    }
  | {
      type: "curate-icons-analysis";
      analysis: CurateIconsAnalysis;
    }
  | {
      type: "stroke-analysis-results";
      results: StrokeAnalysisResult[];
    }
  | {
      type: "stroke-optimization-preview";
      summary: StrokeOptimizationPreviewSummary;
    }
  | {
      type: "stroke-optimization-summary";
      summary: StrokeOptimizationSummary;
    }
  | {
      type: "preview-generation-status";
      status: "loading" | "ready" | "error";
      message: string;
    }
  | {
      type: "generation-status";
      status: "success" | "error";
      message: string;
    }
  | {
      type: "generation-progress";
      completed: number;
      total: number;
      message: string;
    }
  | {
      type: "generation-complete";
      total: number;
      message: string;
    };

type UiToPluginMessage =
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
    }
  | {
      type: "close-plugin";
    };

const DEFAULT_SETTINGS: PluginSettings = {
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
const DEFAULT_LIBRARY_SETTINGS: LibrarySettings = {
  cardSize: 112,
  iconSize: 32,
  labelSize: 12,
  labelWeight: 600,
  verticalGap: 8,
  strokeWidth: 2,
  gridGap: 16,
  categoryGap: 40,
  cornerRadius: 12,
  cardPadding: 16,
  borderWidth: 1,
  iconColor: "#333333",
  textColor: "#676767",
  borderColor: "#E5E7EB",
  cardBackground: "#FFFFFF",
};

const LIBRARY_NUMERIC_LIMITS = {
  cardSize: { min: 80, max: 160, step: 4 },
  iconSize: { min: 16, max: 64, step: 2 },
  labelSize: { min: 8, max: 32, step: 1 },
  labelWeight: { min: 100, max: 900, step: 100 },
  verticalGap: { min: 0, max: 40, step: 1 },
  strokeWidth: { min: 0.5, max: 5, step: 0.5 },
  gridGap: { min: 0, max: 40, step: 1 },
  categoryGap: { min: 0, max: 80, step: 4 },
  cornerRadius: { min: 0, max: 32, step: 1 },
  cardPadding: { min: 0, max: 32, step: 1 },
  borderWidth: { min: 0, max: 4, step: 0.5 },
} as const;

const FONT_SIZE_LIMITS = {
  min: 8,
  max: 32,
} as const;

const FONT_WEIGHT_LIMITS = {
  min: 100,
  max: 900,
  step: 100,
} as const;

const VERTICAL_GAP_LIMITS = {
  min: 0,
  max: 40,
} as const;

const STROKE_WIDTH_LIMITS = {
  min: 0.5,
  max: 5,
  step: 0.5,
} as const;

const LIBRARY_NUMERIC_CONTROLS: ReadonlyArray<{
  key: LibraryNumericSettingKey;
  label: string;
}> = [
  { key: "labelSize", label: "Text Size" },
  { key: "labelWeight", label: "Font Weight" },
  { key: "verticalGap", label: "Vertical Gap" },
  { key: "strokeWidth", label: "Stroke Width" },
];

const LIBRARY_COLOR_CONTROLS: ReadonlyArray<{
  key: LibraryColorSettingKey;
  label: string;
}> = [
  { key: "textColor", label: "Text Color" },
  { key: "iconColor", label: "Icon Color" },
];

const closePluginButton = document.querySelector<HTMLButtonElement>(
  "#close-plugin-button",
);
const generateDocumentationButton = document.querySelector<HTMLButtonElement>(
  "#generate-documentation-button",
);
const workspaceTabs = Array.from(
  document.querySelectorAll<HTMLButtonElement>("[data-workspace-tab]"),
);
const workspacePanels: Record<WorkspaceId, HTMLElement | null> = {
  documentation: document.querySelector<HTMLElement>(
    "#documentation-workspace",
  ),
  "curate-icons": document.querySelector<HTMLElement>(
    "#curate-icons-workspace",
  ),
};
const curateIconsEmptyElement = document.querySelector<HTMLElement>(
  "#curate-icons-empty",
);
const curateIconsSummaryElement = document.querySelector<HTMLElement>(
  "#curate-icons-summary",
);
const curateIconsFrameNameElement = document.querySelector<HTMLElement>(
  "#curate-icons-frame-name",
);
const curateIconsCountElement = document.querySelector<HTMLElement>(
  "#curate-icons-count",
);
const curateIconsCategoriesElement = document.querySelector<HTMLElement>(
  "#curate-icons-categories",
);
const curateIconsCategoryListElement = document.querySelector<HTMLElement>(
  "#curate-icons-category-list",
);
const curateIconsCategoryCountBadgeElement =
  document.querySelector<HTMLElement>("#curate-icons-category-count-badge");
const curateIconsSelectAllButton = document.querySelector<HTMLButtonElement>(
  "#curate-icons-select-all",
);
const curateIconsSelectNoneButton = document.querySelector<HTMLButtonElement>(
  "#curate-icons-select-none",
);
const curateIconsToggleCategoriesButton =
  document.querySelector<HTMLButtonElement>("#curate-icons-toggle-categories");
const curateIconsSearchInput = document.querySelector<HTMLInputElement>(
  "#curate-icons-search",
);

const curateIconsStatusElement = document.querySelector<HTMLElement>(
  "#curate-icons-status",
);
const librarySettingsSectionElement = document.querySelector<HTMLElement>(
  "#library-settings-section",
);
const librarySettingsCardElement = document.querySelector<HTMLElement>(
  "#library-settings-card",
);
const generateLibraryButton = document.querySelector<HTMLButtonElement>(
  "#generate-library-button",
);
const fontSizeDecrementButton = document.querySelector<HTMLButtonElement>(
  "#font-size-decrement",
);
const fontSizeIncrementButton = document.querySelector<HTMLButtonElement>(
  "#font-size-increment",
);
const fontSizeValueElement =
  document.querySelector<HTMLInputElement>("#font-size-value");
const fontWeightDecrementButton = document.querySelector<HTMLButtonElement>(
  "#font-weight-decrement",
);
const fontWeightIncrementButton = document.querySelector<HTMLButtonElement>(
  "#font-weight-increment",
);
const fontWeightValueElement =
  document.querySelector<HTMLInputElement>("#font-weight-value");
const verticalGapDecrementButton = document.querySelector<HTMLButtonElement>(
  "#vertical-gap-decrement",
);
const verticalGapIncrementButton = document.querySelector<HTMLButtonElement>(
  "#vertical-gap-increment",
);
const verticalGapValueElement = document.querySelector<HTMLInputElement>(
  "#vertical-gap-value",
);
const strokeWidthDecrementButton = document.querySelector<HTMLButtonElement>(
  "#stroke-width-decrement",
);
const strokeWidthIncrementButton = document.querySelector<HTMLButtonElement>(
  "#stroke-width-increment",
);
const strokeWidthValueElement = document.querySelector<HTMLInputElement>(
  "#stroke-width-value",
);
const textColorInput =
  document.querySelector<HTMLInputElement>("#text-color-input");
const textColorValueElement =
  document.querySelector<HTMLElement>("#text-color-value");
const svgIconColorInput = document.querySelector<HTMLInputElement>(
  "#svg-icon-color-input",
);
const svgIconColorValueElement = document.querySelector<HTMLElement>(
  "#svg-icon-color-value",
);
const smartStrokeOptimizationInputs = Array.from(
  document.querySelectorAll<HTMLInputElement>(
    "[data-smart-stroke-optimization-input]",
  ),
);
const smartStrokeAnalysisSummaryElement = document.querySelector<HTMLElement>(
  "#smart-stroke-analysis-summary",
);
const smartStrokeAnalysisCountElement = document.querySelector<HTMLElement>(
  "#smart-stroke-analysis-count",
);
const smartStrokeAnalysisRecommendationsElement =
  document.querySelector<HTMLElement>("#smart-stroke-analysis-recommendations");
const selectedSummaryElement =
  document.querySelector<HTMLElement>("#selected-summary");
const previewGridElement = document.querySelector<HTMLElement>("#preview-grid");
const previewShellElement =
  document.querySelector<HTMLElement>(".preview-shell");
const selectedIconsListElement = document.querySelector<HTMLElement>(
  "#selected-icons-list",
);
const statusMessageElement =
  document.querySelector<HTMLElement>("#status-message");
const progressOverlayElement =
  document.querySelector<HTMLElement>("#progress-overlay");
const progressTitleElement =
  document.querySelector<HTMLElement>("#progress-title");
const progressBarElement = document.querySelector<HTMLElement>("#progress-bar");
const progressBarFillElement =
  document.querySelector<HTMLElement>("#progress-bar-fill");
const progressPercentElement =
  document.querySelector<HTMLElement>("#progress-percent");
const progressCounterElement =
  document.querySelector<HTMLElement>("#progress-counter");
const progressStatusElement =
  document.querySelector<HTMLElement>("#progress-status");
const progressCloseButton = document.querySelector<HTMLButtonElement>(
  "#progress-close-button",
);

const PROGRESS_SUCCESS_CLOSE_DELAY_MS = 1000;

let activeWorkspace: WorkspaceId = "documentation";
let currentSettings: PluginSettings = DEFAULT_SETTINGS;
let currentLibrarySettings: LibrarySettings = {
  ...DEFAULT_LIBRARY_SETTINGS,
};
let selectedIconCount = 0;
let currentSelectedIcons: SelectedIcon[] = [];
let currentCurateIconsAnalysis: CurateIconsAnalysis | null = null;
const strokeAnalysisState: {
  results: StrokeAnalysisResult[];
  previewSummary: StrokeOptimizationPreviewSummary | null;
  optimizationSummary: StrokeOptimizationSummary | null;
} = {
  results: [],
  previewSummary: null,
  optimizationSummary: null,
};
let selectedCurateIconIds = new Set<string>();
let openCurateCategoryIds = new Set<string>();
let isCurateCategoryListExpanded = true;
let isApplyingStoredSettings = false;
let isGenerationOverlayOpen = false;
let progressCloseTimer: number | undefined;
let previewGenerationState: {
  status: "idle" | "loading" | "error";
  message: string;
} = {
  status: "idle",
  message: "",
};
function postPluginMessage(message: UiToPluginMessage): void {
  parent.postMessage(
    {
      pluginMessage: message,
    },
    "*",
  );
}

function clampNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function normalizeHexColor(value: string, fallback: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(value) ? value.toUpperCase() : fallback;
}

function normalizeStrokeWidth(value: number): number {
  const clampedValue = clampNumber(
    value,
    STROKE_WIDTH_LIMITS.min,
    STROKE_WIDTH_LIMITS.max,
  );

  return Math.round(clampedValue * 100) / 100;
}

function normalizeFontWeight(value: number): FontWeight {
  return clampNumber(value, FONT_WEIGHT_LIMITS.min, FONT_WEIGHT_LIMITS.max);
}

function getPluginSettingsFromUi(): PluginSettings {
  return {
    ...DEFAULT_SETTINGS,
    fontSize: currentSettings.fontSize,
    fontWeight: currentSettings.fontWeight,
    textColor: currentSettings.textColor,
    svgIconColor: currentSettings.svgIconColor,
    strokeWidth: currentSettings.strokeWidth,
    verticalGap: currentSettings.verticalGap,
    smartOrganization: currentSettings.smartOrganization,
    smartStrokeOptimization: currentSettings.smartStrokeOptimization,
  };
}

function saveCurrentSettings(): void {
  currentSettings = getPluginSettingsFromUi();

  postPluginMessage({
    type: "save-settings",
    settings: currentSettings,
  });
}

function formatStrokeValue(value: number): string {
  return `${value.toFixed(1)}px`;
}

function appendSmartStrokeSummaryItem(label: string, value: string): void {
  if (!smartStrokeAnalysisRecommendationsElement) {
    return;
  }

  const item = document.createElement("li");
  const labelElement = document.createElement("span");
  const valueElement = document.createElement("span");

  labelElement.textContent = label;
  valueElement.textContent = value;
  item.appendChild(labelElement);
  item.appendChild(valueElement);
  smartStrokeAnalysisRecommendationsElement.appendChild(item);
}

function renderSmartStrokeAnalysisSummary(): void {
  if (
    !smartStrokeAnalysisSummaryElement ||
    !smartStrokeAnalysisCountElement ||
    !smartStrokeAnalysisRecommendationsElement
  ) {
    return;
  }

  const previewSummary = strokeAnalysisState.previewSummary;
  const optimizationSummary = strokeAnalysisState.optimizationSummary;
  const isVisible =
    currentSettings.smartStrokeOptimization &&
    (previewSummary !== null || optimizationSummary !== null);

  smartStrokeAnalysisSummaryElement.hidden = !isVisible;
  smartStrokeAnalysisRecommendationsElement.replaceChildren();

  if (!isVisible) {
    smartStrokeAnalysisCountElement.textContent = "";
    return;
  }

  if (optimizationSummary) {
    const summaryItems: Array<[string, string]> = [
      ["Icons Analysed", String(optimizationSummary.iconsAnalyzed)],
      ["Stroke Changes Applied", String(optimizationSummary.appliedCount)],
      ["Already Optimized", String(optimizationSummary.alreadyOptimizedCount)],
      [
        "Skipped (Below Threshold)",
        String(optimizationSummary.belowThresholdCount),
      ],
      [
        "Average Stroke Reduction",
        `${optimizationSummary.averageStrokeReduction.toFixed(2)} px`,
      ],
    ];

    smartStrokeAnalysisCountElement.textContent = "Smart Stroke Optimization";

    for (const [label, value] of summaryItems) {
      appendSmartStrokeSummaryItem(label, value);
    }

    return;
  }

  if (!previewSummary) {
    return;
  }

  smartStrokeAnalysisCountElement.textContent = "Enabled";
  appendSmartStrokeSummaryItem(
    "Icons Analyzed",
    previewSummary.totalIcons.toLocaleString(),
  );
  appendSmartStrokeSummaryItem(
    "Library Complexity",
    previewSummary.libraryComplexity,
  );
  appendSmartStrokeSummaryItem(
    "Average Complexity",
    previewSummary.averageComplexity.toFixed(1),
  );
  appendSmartStrokeSummaryItem(
    "Median Complexity",
    previewSummary.medianComplexity.toFixed(1),
  );
  appendSmartStrokeSummaryItem(
    "Distribution",
    `${previewSummary.lowestScore.toFixed(0)}-${previewSummary.highestScore.toFixed(0)}`,
  );
  appendSmartStrokeSummaryItem(
    "Adaptive Mode",
    previewSummary.adaptiveModeEnabled ? "Enabled" : "Disabled",
  );
  appendSmartStrokeSummaryItem(
    "Estimated Stroke Changes",
    previewSummary.estimatedStrokeChanges.toLocaleString(),
  );
  appendSmartStrokeSummaryItem(
    "Already Balanced",
    previewSummary.alreadyBalancedIcons.toLocaleString(),
  );
  appendSmartStrokeSummaryItem(
    "Unsupported Icons",
    previewSummary.unsupportedIcons.toLocaleString(),
  );

  if (previewSummary.unsupportedReason) {
    appendSmartStrokeSummaryItem("Reason", previewSummary.unsupportedReason);
  }

  appendSmartStrokeSummaryItem(
    "Confidence",
    `${previewSummary.confidenceScore}%`,
  );
  appendSmartStrokeSummaryItem("Meaning", previewSummary.confidenceMeaning);
  appendSmartStrokeSummaryItem(
    "Estimated Visual Consistency",
    `+${previewSummary.estimatedImprovement}%`,
  );
  appendSmartStrokeSummaryItem(
    "Percentiles",
    `10:${previewSummary.percentiles.p10.toFixed(0)} 25:${previewSummary.percentiles.p25.toFixed(0)} 50:${previewSummary.percentiles.p50.toFixed(0)} 75:${previewSummary.percentiles.p75.toFixed(0)} 90:${previewSummary.percentiles.p90.toFixed(0)}`,
  );
  appendSmartStrokeSummaryItem("Fixed Algorithm", "");

  for (const item of previewSummary.fixedStrokeDistribution) {
    appendSmartStrokeSummaryItem(
      formatStrokeValue(item.stroke),
      item.count.toLocaleString(),
    );
  }

  appendSmartStrokeSummaryItem("Adaptive Algorithm", "");

  for (const item of previewSummary.adaptiveStrokeDistribution) {
    appendSmartStrokeSummaryItem(
      formatStrokeValue(item.stroke),
      item.count.toLocaleString(),
    );
  }
}

function setStatus(message: string, status: "success" | "error"): void {
  if (!statusMessageElement) {
    return;
  }

  statusMessageElement.textContent = message;
  statusMessageElement.dataset.status = status;
}

function clearStatus(): void {
  if (!statusMessageElement) {
    return;
  }

  statusMessageElement.textContent = "";
  delete statusMessageElement.dataset.status;
}

function isWorkspaceId(value: string | undefined): value is WorkspaceId {
  return value === "documentation" || value === "curate-icons";
}

function getWorkspaceTab(workspace: WorkspaceId): HTMLButtonElement | null {
  return (
    workspaceTabs.find((tab) => tab.dataset.workspaceTab === workspace) ?? null
  );
}

function getWorkspaceIdFromTab(tab: HTMLButtonElement): WorkspaceId | null {
  const workspace = tab.dataset.workspaceTab;

  return isWorkspaceId(workspace) ? workspace : null;
}

function updateMainNavigation(workspace: WorkspaceId): void {
  for (const tab of workspaceTabs) {
    const tabWorkspace = getWorkspaceIdFromTab(tab);
    const isSelected = tabWorkspace === workspace;

    tab.setAttribute("aria-selected", String(isSelected));
    tab.tabIndex = isSelected ? 0 : -1;
  }

  for (const [workspaceId, panel] of Object.entries(workspacePanels) as Array<
    [WorkspaceId, HTMLElement | null]
  >) {
    const isHidden = workspaceId !== workspace;

    panel?.setAttribute("aria-hidden", String(isHidden));

    if (panel) {
      panel.hidden = isHidden;
    }
  }
}
function setActiveWorkspace(workspace: WorkspaceId, shouldFocus = false): void {
  activeWorkspace = workspace;
  updateMainNavigation(activeWorkspace);

  if (shouldFocus) {
    getWorkspaceTab(activeWorkspace)?.focus();
  }
}

function getNextWorkspaceTabIndex(
  currentIndex: number,
  offset: number,
): number {
  return (currentIndex + offset + workspaceTabs.length) % workspaceTabs.length;
}

function handleWorkspaceTabKeydown(event: KeyboardEvent): void {
  const currentTab = event.currentTarget as HTMLButtonElement;
  const currentIndex = workspaceTabs.indexOf(currentTab);

  if (currentIndex === -1) {
    return;
  }

  let nextIndex: number | null = null;

  if (event.key === "ArrowRight") {
    nextIndex = getNextWorkspaceTabIndex(currentIndex, 1);
  } else if (event.key === "ArrowLeft") {
    nextIndex = getNextWorkspaceTabIndex(currentIndex, -1);
  } else if (event.key === "Home") {
    nextIndex = 0;
  } else if (event.key === "End") {
    nextIndex = workspaceTabs.length - 1;
  }

  if (nextIndex === null) {
    return;
  }

  event.preventDefault();

  const nextWorkspace = getWorkspaceIdFromTab(workspaceTabs[nextIndex]);

  if (nextWorkspace) {
    setActiveWorkspace(nextWorkspace, true);
  }
}

function initializeMainNavigation(): void {
  for (const tab of workspaceTabs) {
    tab.addEventListener("click", () => {
      const workspace = getWorkspaceIdFromTab(tab);

      if (workspace) {
        setActiveWorkspace(workspace);
      }
    });
    tab.addEventListener("keydown", handleWorkspaceTabKeydown);
  }

  updateMainNavigation(activeWorkspace);
}

function initializeAppContainer(): void {
  initializeMainNavigation();
}
function clearProgressCloseTimer(): void {
  if (progressCloseTimer === undefined) {
    return;
  }

  window.clearTimeout(progressCloseTimer);
  progressCloseTimer = undefined;
}

function getProgressPercent(completed: number, total: number): number {
  if (total <= 0) {
    return 0;
  }

  return Math.round((clampNumber(completed, 0, total) / total) * 100);
}

function setGenerateButtonDisabled(disabled: boolean): void {
  if (generateDocumentationButton) {
    generateDocumentationButton.disabled = disabled || selectedIconCount === 0;
  }

  if (generateLibraryButton) {
    generateLibraryButton.disabled =
      disabled || getSelectedCurateIconCount() === 0;
  }
}

function setProgressOverlayState(state: "active" | "success" | "error"): void {
  if (!progressOverlayElement) {
    return;
  }

  progressOverlayElement.dataset.state = state;
}

function updateProgressOverlay(
  completed: number,
  total: number,
  message: string,
): void {
  const safeTotal = Math.max(0, total);
  const safeCompleted = clampNumber(completed, 0, safeTotal);
  const percent = getProgressPercent(safeCompleted, safeTotal);

  if (progressBarFillElement) {
    progressBarFillElement.style.width = `${percent}%`;
  }

  if (progressBarElement) {
    progressBarElement.setAttribute("aria-valuenow", String(percent));
  }

  if (progressPercentElement) {
    progressPercentElement.textContent = `${percent}%`;
  }

  if (progressCounterElement) {
    progressCounterElement.textContent = `${safeCompleted} / ${safeTotal} Icons Generated`;
  }

  if (progressStatusElement) {
    progressStatusElement.textContent = message;
  }
}

function openProgressOverlay(total: number): void {
  clearProgressCloseTimer();
  clearStatus();
  isGenerationOverlayOpen = true;
  setGenerateButtonDisabled(true);

  if (progressOverlayElement) {
    progressOverlayElement.hidden = false;
    progressOverlayElement.removeAttribute("aria-hidden");
  }

  if (progressTitleElement) {
    progressTitleElement.textContent = "Generating Icons...";
  }

  if (progressCloseButton) {
    progressCloseButton.hidden = true;
  }

  setProgressOverlayState("active");
  updateProgressOverlay(0, total, "Preparing...");
}

function closeProgressOverlay(): void {
  clearProgressCloseTimer();
  isGenerationOverlayOpen = false;
  setGenerateButtonDisabled(false);

  if (progressOverlayElement) {
    progressOverlayElement.hidden = true;
    progressOverlayElement.setAttribute("aria-hidden", "true");
  }
}

function completeProgressOverlay(total: number, message: string): void {
  isGenerationOverlayOpen = true;
  setProgressOverlayState("success");
  updateProgressOverlay(total, total, message);
  setStatus(message, "success");

  if (progressTitleElement) {
    progressTitleElement.textContent = "\u2705 Generation Complete";
  }

  if (progressCloseButton) {
    progressCloseButton.hidden = true;
  }

  clearProgressCloseTimer();
  progressCloseTimer = window.setTimeout(() => {
    closeProgressOverlay();
  }, PROGRESS_SUCCESS_CLOSE_DELAY_MS);
}

function failProgressOverlay(message: string): void {
  clearProgressCloseTimer();
  isGenerationOverlayOpen = true;
  setGenerateButtonDisabled(false);
  setProgressOverlayState("error");
  setStatus(message, "error");

  if (progressTitleElement) {
    progressTitleElement.textContent = "Generation Failed";
  }

  if (progressStatusElement) {
    progressStatusElement.textContent = message;
  }

  if (progressCloseButton) {
    progressCloseButton.hidden = false;
    progressCloseButton.focus();
  }
}

function updateStepperButtons(): void {
  if (fontSizeDecrementButton) {
    fontSizeDecrementButton.disabled =
      currentSettings.fontSize <= FONT_SIZE_LIMITS.min;
  }

  if (fontSizeIncrementButton) {
    fontSizeIncrementButton.disabled =
      currentSettings.fontSize >= FONT_SIZE_LIMITS.max;
  }

  if (fontWeightDecrementButton) {
    fontWeightDecrementButton.disabled =
      currentSettings.fontWeight <= FONT_WEIGHT_LIMITS.min;
  }

  if (fontWeightIncrementButton) {
    fontWeightIncrementButton.disabled =
      currentSettings.fontWeight >= FONT_WEIGHT_LIMITS.max;
  }

  if (verticalGapDecrementButton) {
    verticalGapDecrementButton.disabled =
      currentSettings.verticalGap <= VERTICAL_GAP_LIMITS.min;
  }

  if (verticalGapIncrementButton) {
    verticalGapIncrementButton.disabled =
      currentSettings.verticalGap >= VERTICAL_GAP_LIMITS.max;
  }

  if (strokeWidthDecrementButton) {
    strokeWidthDecrementButton.disabled =
      currentSettings.strokeWidth <= STROKE_WIDTH_LIMITS.min;
  }

  if (strokeWidthIncrementButton) {
    strokeWidthIncrementButton.disabled =
      currentSettings.strokeWidth >= STROKE_WIDTH_LIMITS.max;
  }
}

type SvgStyleDeclarations = Map<string, string>;
type SvgStyleRules = Map<string, SvgStyleDeclarations>;

const SVG_SHAPE_SELECTOR =
  "path, rect, circle, ellipse, line, polyline, polygon, use";
const SVG_PAINT_SELECTOR = `${SVG_SHAPE_SELECTOR}, g`;
const SVG_STROKE_ONLY_SELECTOR = "line, polyline";
const SVG_UNSAFE_ELEMENT_SELECTOR =
  "script, foreignObject, iframe, object, embed, audio, video";
const SVG_URL_ATTRIBUTES = new Set(["href", "xlink:href"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isPluginToUiMessage(message: unknown): message is PluginToUiMessage {
  if (!isRecord(message) || typeof message.type !== "string") {
    return false;
  }

  if (message.type === "icons-selection") {
    return (
      Array.isArray(message.icons) &&
      message.icons.every(
        (icon) =>
          isRecord(icon) &&
          typeof icon.id === "string" &&
          typeof icon.name === "string" &&
          typeof icon.formattedName === "string" &&
          typeof icon.type === "string" &&
          (icon.previewSvg === undefined ||
            typeof icon.previewSvg === "string") &&
          (icon.previewImageUrl === undefined ||
            typeof icon.previewImageUrl === "string"),
      )
    );
  }

  if (message.type === "settings-loaded") {
    return isRecord(message.settings);
  }

  if (message.type === "curate-icons-analysis") {
    return (
      isRecord(message.analysis) &&
      typeof message.analysis.status === "string" &&
      Array.isArray(message.analysis.categories)
    );
  }

  if (message.type === "stroke-analysis-results") {
    return (
      Array.isArray(message.results) &&
      message.results.every(
        (result) =>
          isRecord(result) &&
          typeof result.id === "string" &&
          typeof result.name === "string" &&
          typeof result.complexityScore === "number" &&
          typeof result.recommendedStroke === "number" &&
          isRecord(result.metrics),
      )
    );
  }

  if (message.type === "stroke-optimization-preview") {
    return (
      isRecord(message.summary) &&
      typeof message.summary.totalIcons === "number" &&
      typeof message.summary.libraryComplexity === "string" &&
      typeof message.summary.averageComplexity === "number" &&
      typeof message.summary.medianComplexity === "number" &&
      typeof message.summary.standardDeviation === "number" &&
      typeof message.summary.lowestScore === "number" &&
      typeof message.summary.highestScore === "number" &&
      isRecord(message.summary.percentiles) &&
      typeof message.summary.adaptiveModeEnabled === "boolean" &&
      typeof message.summary.optimizedIcons === "number" &&
      typeof message.summary.skippedIcons === "number" &&
      typeof message.summary.unsupportedIcons === "number" &&
      typeof message.summary.alreadyBalancedIcons === "number" &&
      typeof message.summary.estimatedStrokeChanges === "number" &&
      Array.isArray(message.summary.strokeDistribution) &&
      Array.isArray(message.summary.fixedStrokeDistribution) &&
      Array.isArray(message.summary.adaptiveStrokeDistribution) &&
      typeof message.summary.confidenceScore === "number" &&
      typeof message.summary.confidenceMeaning === "string" &&
      typeof message.summary.estimatedImprovement === "number" &&
      (message.summary.unsupportedReason === null ||
        typeof message.summary.unsupportedReason === "string")
    );
  }

  if (message.type === "stroke-optimization-summary") {
    return (
      isRecord(message.summary) &&
      typeof message.summary.iconsAnalyzed === "number" &&
      typeof message.summary.appliedCount === "number" &&
      typeof message.summary.alreadyOptimizedCount === "number" &&
      typeof message.summary.belowThresholdCount === "number" &&
      typeof message.summary.averageStrokeReduction === "number"
    );
  }

  if (message.type === "preview-generation-status") {
    return (
      (message.status === "loading" ||
        message.status === "ready" ||
        message.status === "error") &&
      typeof message.message === "string"
    );
  }

  if (message.type === "generation-status") {
    return (
      (message.status === "success" || message.status === "error") &&
      typeof message.message === "string"
    );
  }

  if (message.type === "generation-progress") {
    return (
      typeof message.completed === "number" &&
      typeof message.total === "number" &&
      typeof message.message === "string"
    );
  }

  if (message.type === "generation-complete") {
    return (
      typeof message.total === "number" && typeof message.message === "string"
    );
  }

  return false;
}

function isUnsafeSvgReference(value: string): boolean {
  const normalizedValue = value.trim().toLowerCase();

  return (
    normalizedValue.startsWith("javascript:") ||
    normalizedValue.startsWith("data:text/html") ||
    normalizedValue.includes("javascript:")
  );
}

function sanitizeSvgDocument(svgElement: Element): void {
  for (const unsafeElement of Array.from(
    svgElement.querySelectorAll(SVG_UNSAFE_ELEMENT_SELECTOR),
  )) {
    unsafeElement.remove();
  }

  for (const element of [
    svgElement,
    ...Array.from(svgElement.querySelectorAll("*")),
  ]) {
    for (const attribute of Array.from(element.attributes)) {
      const attributeName = attribute.name.toLowerCase();

      if (attributeName.startsWith("on")) {
        element.removeAttribute(attribute.name);
        continue;
      }

      if (
        SVG_URL_ATTRIBUTES.has(attributeName) &&
        isUnsafeSvgReference(attribute.value)
      ) {
        element.removeAttribute(attribute.name);
        continue;
      }

      if (attributeName === "style" && isUnsafeSvgReference(attribute.value)) {
        element.removeAttribute(attribute.name);
      }
    }
  }

  for (const styleElement of Array.from(svgElement.querySelectorAll("style"))) {
    if (!styleElement.textContent) {
      continue;
    }

    styleElement.textContent = styleElement.textContent.replace(
      /@import\s+[^;]+;?/gi,
      "",
    );
  }
}

function normalizePaintValue(value: string | null): string | null {
  return (
    value
      ?.replace(/\s*!important\s*$/i, "")
      .trim()
      .toLowerCase() ?? null
  );
}

function shouldRecolorSvgPaint(value: string | null): boolean {
  const normalizedValue = normalizePaintValue(value);

  return Boolean(
    normalizedValue &&
    normalizedValue !== "none" &&
    normalizedValue !== "transparent",
  );
}

function isNonePaintValue(value: string | null): boolean {
  const normalizedValue = normalizePaintValue(value);

  return normalizedValue === "none" || normalizedValue === "transparent";
}

function parseStyleDeclarations(styleText: string): SvgStyleDeclarations {
  const declarations: SvgStyleDeclarations = new Map();

  for (const declaration of styleText.split(";")) {
    const separatorIndex = declaration.indexOf(":");

    if (separatorIndex === -1) {
      continue;
    }

    const property = declaration.slice(0, separatorIndex).trim().toLowerCase();
    const value = declaration.slice(separatorIndex + 1).trim();

    if (property && value) {
      declarations.set(property, value);
    }
  }

  return declarations;
}

function serializeStyleDeclarations(
  declarations: SvgStyleDeclarations,
): string {
  return Array.from(declarations.entries())
    .map(([property, value]) => `${property}: ${value}`)
    .join("; ");
}

function getInlineStyleValue(
  element: Element,
  property: string,
): string | null {
  return (
    parseStyleDeclarations(element.getAttribute("style") ?? "").get(property) ??
    null
  );
}

function setInlineStyleValue(
  element: Element,
  property: string,
  value: string,
): void {
  const declarations = parseStyleDeclarations(
    element.getAttribute("style") ?? "",
  );
  declarations.set(property, value);
  element.setAttribute("style", serializeStyleDeclarations(declarations));
}

function addSvgStyleRule(
  rules: SvgStyleRules,
  selector: string,
  declarations: SvgStyleDeclarations,
): void {
  const trimmedSelector = selector.trim();

  if (!trimmedSelector) {
    return;
  }

  const existingDeclarations = rules.get(trimmedSelector) ?? new Map();

  for (const [property, value] of declarations.entries()) {
    existingDeclarations.set(property, value);
  }

  rules.set(trimmedSelector, existingDeclarations);
}

function parseSvgStyleRules(svgElement: Element): SvgStyleRules {
  const rules: SvgStyleRules = new Map();

  for (const styleElement of Array.from(svgElement.querySelectorAll("style"))) {
    const stylesheet = styleElement.textContent ?? "";
    const rulePattern = /([^{}]+)\{([^{}]+)\}/g;
    let match = rulePattern.exec(stylesheet);

    while (match) {
      const selectors = match[1].split(",");
      const declarations = parseStyleDeclarations(match[2]);

      for (const selector of selectors) {
        addSvgStyleRule(rules, selector, declarations);
      }

      match = rulePattern.exec(stylesheet);
    }
  }

  return rules;
}

function getCssRuleValue(
  element: Element,
  property: string,
  rules: SvgStyleRules,
): string | null {
  let matchedValue: string | null = null;

  for (const [selector, declarations] of rules.entries()) {
    try {
      if (element.matches(selector) && declarations.has(property)) {
        matchedValue = declarations.get(property) ?? null;
      }
    } catch {
      // Ignore SVG stylesheet selectors unsupported by query matching.
    }
  }

  return matchedValue;
}

function getSvgPaintValue(
  element: Element,
  property: "fill" | "stroke" | "stroke-width",
  rules: SvgStyleRules,
): string | null {
  return (
    getInlineStyleValue(element, property) ??
    getCssRuleValue(element, property, rules) ??
    element.getAttribute(property)
  );
}

function applySvgColorStyle(
  element: Element,
  color: string,
  strokeWidth: number,
  rules: SvgStyleRules,
): void {
  const fill = getSvgPaintValue(element, "fill", rules);
  const stroke = getSvgPaintValue(element, "stroke", rules);
  const hasVisibleFill =
    fill === null
      ? element.matches(SVG_SHAPE_SELECTOR) &&
        !element.matches(SVG_STROKE_ONLY_SELECTOR)
      : shouldRecolorSvgPaint(fill);
  const hasVisibleStroke =
    stroke === null
      ? element.matches(SVG_STROKE_ONLY_SELECTOR)
      : shouldRecolorSvgPaint(stroke);
  const shouldApplyStroke =
    hasVisibleStroke || (hasVisibleFill && element.matches(SVG_SHAPE_SELECTOR));

  if (hasVisibleFill) {
    element.setAttribute("fill", color);
    element.classList.add("preview-force-fill");
    setInlineStyleValue(element, "fill", `${color} !important`);
  } else if (isNonePaintValue(fill)) {
    element.setAttribute("fill", "none");
    setInlineStyleValue(element, "fill", "none !important");
  }

  if (shouldApplyStroke) {
    element.setAttribute("stroke", color);
    element.setAttribute("stroke-width", String(strokeWidth));
    element.classList.add("preview-force-stroke");
    setInlineStyleValue(element, "stroke", `${color} !important`);
    setInlineStyleValue(element, "stroke-width", `${strokeWidth} !important`);
  } else if (isNonePaintValue(stroke)) {
    element.setAttribute("stroke", "none");
    setInlineStyleValue(element, "stroke", "none !important");
  }
}

function appendSvgPreviewOverrideStyle(
  document: XMLDocument,
  svgElement: Element,
  color: string,
  strokeWidth: number,
): void {
  const styleElement = document.createElementNS(
    "http://www.w3.org/2000/svg",
    "style",
  );
  styleElement.textContent = `
    .preview-force-fill { fill: ${color} !important; }
    .preview-force-stroke { stroke: ${color} !important; stroke-width: ${strokeWidth} !important; }
  `;
  svgElement.appendChild(styleElement);
}

function colorizeSvg(svg: string, color: string, strokeWidth: number): string {
  const parser = new DOMParser();
  const document = parser.parseFromString(svg, "image/svg+xml");
  const svgElement = document.documentElement;
  sanitizeSvgDocument(svgElement);
  const styleRules = parseSvgStyleRules(svgElement);

  svgElement.setAttribute("color", color);
  svgElement.style.setProperty("color", color);
  svgElement.style.setProperty("--icon-color", color);
  svgElement.style.setProperty("--preview-icon-color", color);
  svgElement.style.setProperty("--preview-stroke-width", String(strokeWidth));

  for (const element of Array.from(
    svgElement.querySelectorAll(SVG_PAINT_SELECTOR),
  )) {
    applySvgColorStyle(element, color, strokeWidth, styleRules);
  }

  appendSvgPreviewOverrideStyle(document, svgElement, color, strokeWidth);

  return new XMLSerializer().serializeToString(svgElement);
}

function createInlinePreviewSvg(svg: string): SVGSVGElement | null {
  const parser = new DOMParser();
  const colorizedSvg = colorizeSvg(
    svg,
    currentSettings.svgIconColor,
    currentSettings.strokeWidth,
  );
  const document = parser.parseFromString(colorizedSvg, "image/svg+xml");
  const svgElement = document.documentElement;

  if (svgElement.nodeName.toLowerCase() !== "svg") {
    return null;
  }

  svgElement.classList.add("preview-icon-svg");
  svgElement.setAttribute("aria-hidden", "true");
  svgElement.removeAttribute("width");
  svgElement.removeAttribute("height");

  return document.importNode(svgElement, true) as unknown as SVGSVGElement;
}

function createPreviewEmptyState(): HTMLElement {
  const emptyState = document.createElement("div");
  emptyState.className = "preview-empty-state";

  const illustration = document.createElementNS(
    "http://www.w3.org/2000/svg",
    "svg",
  );
  illustration.classList.add("preview-empty-illustration");
  illustration.setAttribute("viewBox", "0 0 48 48");
  illustration.setAttribute("aria-hidden", "true");

  const frame = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  frame.setAttribute("x", "10");
  frame.setAttribute("y", "10");
  frame.setAttribute("width", "28");
  frame.setAttribute("height", "28");
  frame.setAttribute("rx", "8");
  frame.setAttribute("fill", "none");
  frame.setAttribute("stroke", "currentColor");
  frame.setAttribute("stroke-width", "2");

  const plus = document.createElementNS("http://www.w3.org/2000/svg", "path");
  plus.setAttribute("d", "M18 24h12M24 18v12");
  plus.setAttribute("fill", "none");
  plus.setAttribute("stroke", "currentColor");
  plus.setAttribute("stroke-width", "2");
  plus.setAttribute("stroke-linecap", "round");

  const slash = document.createElementNS("http://www.w3.org/2000/svg", "path");
  slash.setAttribute("d", "M15 36l18-24");
  slash.setAttribute("fill", "none");
  slash.setAttribute("stroke", "currentColor");
  slash.setAttribute("stroke-width", "1.5");
  slash.setAttribute("stroke-linecap", "round");
  slash.setAttribute("opacity", "0.45");

  illustration.append(frame, plus, slash);

  const title = document.createElement("p");
  title.className = "preview-empty-title";
  title.textContent = "No icons selected";

  const copy = document.createElement("p");
  copy.className = "preview-empty-copy";
  copy.textContent =
    "Select one or more SVG icons to preview your documentation settings.";

  emptyState.append(illustration, title, copy);

  return emptyState;
}

function createPreviewLoadingState(): HTMLElement {
  const loadingState = document.createElement("div");
  loadingState.className = "preview-loading-state";
  loadingState.setAttribute("role", "status");
  loadingState.setAttribute("aria-live", "polite");

  const spinner = document.createElement("span");
  spinner.className = "preview-loading-spinner";
  spinner.setAttribute("aria-hidden", "true");

  const message = document.createElement("p");
  message.className = "preview-loading-copy";
  message.textContent =
    previewGenerationState.message || "Generating previews...";

  loadingState.append(spinner, message);
  return loadingState;
}

function createPreviewErrorState(): HTMLElement {
  const errorState = document.createElement("div");
  errorState.className = "preview-error-state";
  errorState.setAttribute("role", "alert");

  const title = document.createElement("p");
  title.className = "preview-error-title";
  title.textContent = "Preview unavailable";

  const message = document.createElement("p");
  message.className = "preview-error-copy";
  message.textContent =
    previewGenerationState.message || "Icon previews could not be generated.";

  errorState.append(title, message);
  return errorState;
}

function setPreviewGenerationStatus(
  status: "loading" | "ready" | "error",
  message: string,
): void {
  previewGenerationState =
    status === "ready" ? { status: "idle", message: "" } : { status, message };
  renderPreviewCards();
}

function isSameIconSelection(icons: readonly SelectedIcon[]): boolean {
  return (
    icons.length === currentSelectedIcons.length &&
    icons.every((icon, index) => icon.id === currentSelectedIcons[index]?.id)
  );
}

function createPreviewCard(icon: SelectedIcon): HTMLElement {
  const card = document.createElement("article");
  card.className = "preview-card preview-card--featured";

  const header = document.createElement("div");
  header.className = "preview-card-header";

  const inlineSvg = icon.previewSvg
    ? createInlinePreviewSvg(icon.previewSvg)
    : null;

  if (inlineSvg) {
    header.appendChild(inlineSvg);
  } else if (icon.previewImageUrl) {
    const imageMask = document.createElement("span");
    imageMask.className = "preview-icon preview-icon-mask";
    imageMask.setAttribute("aria-hidden", "true");
    imageMask.style.backgroundColor = currentSettings.svgIconColor;
    imageMask.style.setProperty(
      "--preview-icon-url",
      `url("${icon.previewImageUrl}")`,
    );
    header.appendChild(imageMask);
  } else {
    const placeholder = document.createElement("span");
    placeholder.className = "preview-icon-placeholder";
    placeholder.textContent = "?";
    header.appendChild(placeholder);
  }

  const name = document.createElement("span");
  name.className = "preview-icon-name";
  name.textContent = icon.formattedName;

  const label = document.createElement("p");
  label.className = "preview-label";
  label.textContent = icon.formattedName;
  label.style.fontSize = `${currentSettings.fontSize}px`;
  label.style.fontWeight = String(currentSettings.fontWeight);
  label.style.color = currentSettings.textColor;
  label.style.marginTop = `${currentSettings.verticalGap}px`;
  header.appendChild(name);
  card.appendChild(header);
  card.appendChild(label);

  return card;
}

function renderPreviewCards(): void {
  if (!previewGridElement) {
    return;
  }

  previewGridElement.replaceChildren();
  previewShellElement?.classList.toggle(
    "preview-shell--empty",
    currentSelectedIcons.length === 0,
  );

  const previewIcons = currentSelectedIcons.slice(0, 1);

  if (previewIcons.length === 0) {
    previewGridElement.appendChild(createPreviewEmptyState());
    return;
  }

  if (previewGenerationState.status === "loading") {
    previewGridElement.appendChild(createPreviewLoadingState());
    return;
  }

  if (previewGenerationState.status === "error") {
    previewGridElement.appendChild(createPreviewErrorState());
    return;
  }

  for (const icon of previewIcons) {
    previewGridElement.appendChild(createPreviewCard(icon));
  }
}

function renderPreview(): void {
  renderPreviewCards();

  if (fontSizeValueElement) {
    fontSizeValueElement.value = formatNumericValue(currentSettings.fontSize);
    fontSizeValueElement.textContent = String(currentSettings.fontSize);
  }

  if (fontWeightValueElement) {
    fontWeightValueElement.value = formatNumericValue(
      currentSettings.fontWeight,
    );
    fontWeightValueElement.textContent = String(currentSettings.fontWeight);
  }

  if (verticalGapValueElement) {
    verticalGapValueElement.value = formatNumericValue(
      currentSettings.verticalGap,
    );
    verticalGapValueElement.textContent = String(currentSettings.verticalGap);
  }

  if (strokeWidthValueElement) {
    strokeWidthValueElement.value = formatNumericValue(
      currentSettings.strokeWidth,
    );
    strokeWidthValueElement.textContent = String(currentSettings.strokeWidth);
  }

  if (textColorInput) {
    textColorInput.value = currentSettings.textColor;
  }

  if (textColorValueElement) {
    textColorValueElement.textContent = currentSettings.textColor;
  }

  if (svgIconColorInput) {
    svgIconColorInput.value = currentSettings.svgIconColor;
  }

  if (svgIconColorValueElement) {
    svgIconColorValueElement.textContent = currentSettings.svgIconColor;
  }

  updateStepperButtons();
}

function getSelectedIconCountText(count: number): string {
  if (count === 0) {
    return "0 SVGs";
  }

  return `${count} ${count === 1 ? "SVG" : "SVGs"}`;
}

function renderSelectedIconsList(icons: SelectedIcon[]): void {
  if (!selectedIconsListElement) {
    return;
  }

  selectedIconsListElement.replaceChildren();
  selectedIconsListElement.hidden = icons.length === 0;

  if (icons.length === 0) {
    return;
  }

  const visibleIcons = icons.slice(0, 5);
  const remainingCount = Math.max(0, icons.length - visibleIcons.length);

  for (const icon of visibleIcons) {
    const item = document.createElement("span");
    item.className = "selected-icon-chip";
    item.textContent = icon.formattedName;
    selectedIconsListElement.appendChild(item);
  }

  if (remainingCount > 0) {
    const remainingItem = document.createElement("span");
    remainingItem.className =
      "selected-icon-chip selected-icon-chip--remaining";
    remainingItem.textContent = `+${remainingCount} ${remainingCount === 1 ? "Icon" : "Icons"}`;
    selectedIconsListElement.appendChild(remainingItem);
  }
}

function renderSelectedIcons(icons: SelectedIcon[]): void {
  const isSameSelection = isSameIconSelection(icons);
  currentSelectedIcons = [...icons];
  selectedIconCount = currentSelectedIcons.length;

  if (!isSameSelection) {
    strokeAnalysisState.results = [];
    strokeAnalysisState.previewSummary = null;
    strokeAnalysisState.optimizationSummary = null;
  }

  if (selectedSummaryElement) {
    selectedSummaryElement.textContent =
      getSelectedIconCountText(selectedIconCount);
  }

  renderSelectedIconsList(currentSelectedIcons);
  renderPreview();
  renderSmartStrokeAnalysisSummary();
  setGenerateButtonDisabled(isGenerationOverlayOpen);
}

function getIconCountText(count: number): string {
  return `${count} ${count === 1 ? "Icon" : "Icons"} Found`;
}

function getVisibleCurateCategories(
  analysis: CurateIconsAnalysis,
): CurateIconsCategory[] {
  return filterIconCategories(
    analysis.categories,
    curateIconsSearchInput?.value ?? "",
  );
}

function resetCurateIconSelection(analysis: CurateIconsAnalysis): void {
  selectedCurateIconIds = new Set(getCurateIconIds(analysis));
  openCurateCategoryIds = new Set();
  isCurateCategoryListExpanded = true;
  updateCurateCategoriesToggleButton();
}

function getSelectedCurateIconCount(): number {
  return selectedCurateIconIds.size;
}

function getTotalCurateIconCount(): number {
  return currentCurateIconsAnalysis?.status === "ready"
    ? getCurateIconIds(currentCurateIconsAnalysis).length
    : 0;
}

function getCurateIconIds(analysis: CurateIconsAnalysis): string[] {
  return analysis.status === "ready"
    ? analysis.categories.flatMap((category) =>
        category.icons.map((icon) => icon.id),
      )
    : [];
}

function selectAllCurateIcons(): void {
  if (!currentCurateIconsAnalysis) {
    return;
  }

  selectedCurateIconIds = new Set(getCurateIconIds(currentCurateIconsAnalysis));
  renderCurrentCurateIconsAnalysis();
}

function selectNoCurateIcons(): void {
  selectedCurateIconIds = new Set();
  renderCurrentCurateIconsAnalysis();
}

function updateCurateCategoriesToggleButton(): void {
  if (!curateIconsToggleCategoriesButton) {
    return;
  }

  curateIconsToggleCategoriesButton.setAttribute(
    "aria-expanded",
    String(isCurateCategoryListExpanded),
  );
  curateIconsToggleCategoriesButton.setAttribute(
    "aria-label",
    isCurateCategoryListExpanded ? "Collapse categories" : "Expand categories",
  );
}

function toggleCurateCategories(): void {
  isCurateCategoryListExpanded = !isCurateCategoryListExpanded;
  updateCurateCategoriesToggleButton();
  renderCurrentCurateIconsAnalysis();
}

function setCurateIconsStatus(
  message: string,
  status?: "success" | "error",
): void {
  if (!curateIconsStatusElement) {
    return;
  }

  curateIconsStatusElement.textContent = message;

  if (status) {
    curateIconsStatusElement.dataset.status = status;
    return;
  }

  delete curateIconsStatusElement.dataset.status;
}

function updateCurateIconsGenerateButton(): void {
  if (!generateLibraryButton) {
    return;
  }

  generateLibraryButton.disabled =
    isGenerationOverlayOpen || getSelectedCurateIconCount() === 0;
}

function updateCurateSelectionToggleButtons(): void {
  const selectedCount = getSelectedCurateIconCount();
  const totalCount = getTotalCurateIconCount();
  const isAllSelected = totalCount > 0 && selectedCount === totalCount;
  const isNoneSelected = selectedCount === 0;

  curateIconsSelectAllButton?.setAttribute(
    "aria-pressed",
    String(isAllSelected),
  );
  curateIconsSelectNoneButton?.setAttribute(
    "aria-pressed",
    String(isNoneSelected),
  );
}

function getSelectedCurateCategories(): CuratedLibraryCategorySelection[] {
  if (
    !currentCurateIconsAnalysis ||
    currentCurateIconsAnalysis.status !== "ready"
  ) {
    return [];
  }

  return currentCurateIconsAnalysis.categories
    .map((category) => ({
      id: category.id,
      name: category.name,
      iconIds: category.icons
        .filter((icon) => selectedCurateIconIds.has(icon.id))
        .map((icon) => icon.id),
    }))
    .filter((category) => category.iconIds.length > 0);
}

function refreshCurateIconsSelectionUi(): void {
  updateCurateIconsGenerateButton();
  updateCurateSelectionToggleButtons();

  if (currentCurateIconsAnalysis?.status === "ready") {
    const selectedCount = getSelectedCurateIconCount();
    setCurateIconsStatus(
      selectedCount === 0
        ? "Select icons to generate a library."
        : `${selectedCount} ${selectedCount === 1 ? "icon" : "icons"} selected.`,
    );
  }
}

function createCurateIconsCategoryRow(
  category: CurateIconsCategory,
): HTMLElement {
  return createCategorySection({
    category,
    selectedIconIds: selectedCurateIconIds,
    isOpen: openCurateCategoryIds.has(category.id),
    onOpenChange: (selectedCategory, isOpen) => {
      if (isOpen) {
        openCurateCategoryIds.add(selectedCategory.id);
      } else {
        openCurateCategoryIds.delete(selectedCategory.id);
      }
    },
    onCategoryToggle: (selectedCategory, selected) => {
      for (const icon of selectedCategory.icons) {
        if (selected) {
          selectedCurateIconIds.add(icon.id);
        } else {
          selectedCurateIconIds.delete(icon.id);
        }
      }

      renderCurrentCurateIconsAnalysis();
    },
    onIconToggle: (icon, selected) => {
      if (selected) {
        selectedCurateIconIds.add(icon.id);
      } else {
        selectedCurateIconIds.delete(icon.id);
      }

      renderCurrentCurateIconsAnalysis();
    },
  });
}

function renderCurateIconsAnalysis(analysis: CurateIconsAnalysis): void {
  const isReady = analysis.status === "ready";
  const visibleCategories = isReady ? getVisibleCurateCategories(analysis) : [];

  if (curateIconsEmptyElement) {
    curateIconsEmptyElement.hidden = isReady;
    curateIconsEmptyElement.textContent =
      analysis.message ?? "Select your master icon frame to begin.";
  }

  if (curateIconsSummaryElement) {
    curateIconsSummaryElement.hidden = !isReady;
  }

  if (curateIconsCategoriesElement) {
    curateIconsCategoriesElement.hidden =
      !isReady || visibleCategories.length === 0;
  }

  if (curateIconsCategoryCountBadgeElement) {
    curateIconsCategoryCountBadgeElement.textContent = String(
      isReady ? visibleCategories.length : 0,
    );
  }

  updateCurateCategoriesToggleButton();

  if (librarySettingsSectionElement) {
    librarySettingsSectionElement.hidden = !isReady;
  }

  if (curateIconsFrameNameElement) {
    curateIconsFrameNameElement.textContent = analysis.frameName ?? "";
  }

  if (curateIconsCountElement) {
    curateIconsCountElement.textContent = getIconCountText(analysis.totalIcons);
  }

  if (curateIconsCategoryListElement) {
    curateIconsCategoryListElement.hidden =
      !isReady || !isCurateCategoryListExpanded;
    curateIconsCategoryListElement.replaceChildren();

    for (const category of visibleCategories) {
      curateIconsCategoryListElement.appendChild(
        createCurateIconsCategoryRow(category),
      );
    }
  }

  refreshCurateIconsSelectionUi();
}

function applyCurateIconsAnalysis(analysis: CurateIconsAnalysis): void {
  currentCurateIconsAnalysis = analysis;
  resetCurateIconSelection(analysis);
  renderCurateIconsAnalysis(analysis);
}

function renderCurrentCurateIconsAnalysis(): void {
  if (currentCurateIconsAnalysis) {
    renderCurateIconsAnalysis(currentCurateIconsAnalysis);
  }
}
function applySessionSettings(): void {
  if (isApplyingStoredSettings) {
    return;
  }

  currentSettings = getPluginSettingsFromUi();
  renderPreview();
}

function syncSmartStrokeOptimizationInputs(): void {
  for (const input of smartStrokeOptimizationInputs) {
    input.checked = currentSettings.smartStrokeOptimization;
  }
}

function setSmartStrokeOptimizationEnabled(isEnabled: boolean): void {
  currentSettings = {
    ...getPluginSettingsFromUi(),
    smartStrokeOptimization: isEnabled,
  };
  syncSmartStrokeOptimizationInputs();
  applySessionSettings();
  renderSmartStrokeAnalysisSummary();
  saveCurrentSettings();
}

function applySettingsToUi(settings: PluginSettings): void {
  isApplyingStoredSettings = true;
  currentSettings = {
    ...DEFAULT_SETTINGS,
    ...settings,
    fontSize: clampNumber(
      settings.fontSize,
      FONT_SIZE_LIMITS.min,
      FONT_SIZE_LIMITS.max,
    ),
    textColor: normalizeHexColor(
      settings.textColor,
      DEFAULT_SETTINGS.textColor,
    ),
    fontWeight: normalizeFontWeight(settings.fontWeight),
    svgIconColor: normalizeHexColor(
      settings.svgIconColor,
      DEFAULT_SETTINGS.svgIconColor,
    ),
    strokeWidth: normalizeStrokeWidth(settings.strokeWidth),
    verticalGap: clampNumber(
      settings.verticalGap,
      VERTICAL_GAP_LIMITS.min,
      VERTICAL_GAP_LIMITS.max,
    ),
    smartOrganization: settings.smartOrganization,
    smartStrokeOptimization: Boolean(settings.smartStrokeOptimization),
  };

  syncSmartStrokeOptimizationInputs();

  renderPreview();
  renderSmartStrokeAnalysisSummary();
  isApplyingStoredSettings = false;
}

function updateFontSize(delta: number): void {
  setFontSize(currentSettings.fontSize + delta);
}

function updateFontWeight(delta: number): void {
  setFontWeight(currentSettings.fontWeight + delta);
}

function updateVerticalGap(delta: number): void {
  setVerticalGap(currentSettings.verticalGap + delta);
}

function updateStrokeWidth(delta: number): void {
  setStrokeWidth(currentSettings.strokeWidth + delta);
}

function parseNumericValue(value: string): number | null {
  const parsedValue = Number(value.trim());
  return Number.isFinite(parsedValue) ? parsedValue : null;
}

function formatNumericValue(value: number): string {
  return Number.isInteger(value)
    ? String(value)
    : String(Math.round(value * 100) / 100);
}

function setFontSize(value: number): void {
  currentSettings = {
    ...currentSettings,
    fontSize: clampNumber(value, FONT_SIZE_LIMITS.min, FONT_SIZE_LIMITS.max),
  };
  applySessionSettings();
}

function setFontWeight(value: number): void {
  currentSettings = {
    ...currentSettings,
    fontWeight: normalizeFontWeight(value),
  };
  applySessionSettings();
}

function setVerticalGap(value: number): void {
  currentSettings = {
    ...currentSettings,
    verticalGap: clampNumber(
      value,
      VERTICAL_GAP_LIMITS.min,
      VERTICAL_GAP_LIMITS.max,
    ),
  };
  applySessionSettings();
}

function setStrokeWidth(value: number): void {
  currentSettings = {
    ...currentSettings,
    strokeWidth: normalizeStrokeWidth(value),
  };
  applySessionSettings();
}

function getLibraryControlId(key: string): string {
  return `library-${key.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase()}`;
}

function createControlDivider(): HTMLElement {
  const divider = document.createElement("div");
  divider.className = "divider";
  divider.setAttribute("aria-hidden", "true");
  return divider;
}

function setLibraryNumericSetting(
  key: LibraryNumericSettingKey,
  value: number,
): void {
  currentLibrarySettings = normalizeLibrarySettingsUi({
    ...currentLibrarySettings,
    [key]: value,
  });
}

function normalizeLibrarySettingsUi(
  settings: LibrarySettings,
): LibrarySettings {
  const normalized = { ...settings };

  for (const key of Object.keys(
    LIBRARY_NUMERIC_LIMITS,
  ) as LibraryNumericSettingKey[]) {
    const limits = LIBRARY_NUMERIC_LIMITS[key];
    normalized[key] = clampNumber(settings[key], limits.min, limits.max);
  }

  normalized.iconColor = normalizeHexColor(
    settings.iconColor,
    DEFAULT_LIBRARY_SETTINGS.iconColor,
  );
  normalized.textColor = normalizeHexColor(
    settings.textColor,
    DEFAULT_LIBRARY_SETTINGS.textColor,
  );
  normalized.borderColor = normalizeHexColor(
    settings.borderColor,
    DEFAULT_LIBRARY_SETTINGS.borderColor,
  );
  normalized.cardBackground = normalizeHexColor(
    settings.cardBackground,
    DEFAULT_LIBRARY_SETTINGS.cardBackground,
  );

  return normalized;
}

function createLibraryNumericControl(
  key: LibraryNumericSettingKey,
  labelText: string,
): HTMLElement {
  const limits = LIBRARY_NUMERIC_LIMITS[key];
  const controlId = getLibraryControlId(key);
  const row = document.createElement("div");
  const label = document.createElement("span");
  const stepper = document.createElement("div");
  const decrementButton = document.createElement("button");
  const input = document.createElement("input");
  const incrementButton = document.createElement("button");

  row.className = "control-row";
  label.id = `${controlId}-label`;
  label.className = "control-label";
  label.textContent = labelText;
  stepper.className = "stepper";
  stepper.setAttribute("role", "group");
  stepper.setAttribute("aria-labelledby", label.id);

  decrementButton.id = `${controlId}-decrement`;
  decrementButton.className = "stepper-button";
  decrementButton.type = "button";
  decrementButton.textContent = "-";
  decrementButton.setAttribute("aria-label", `Decrease ${labelText}`);

  input.id = `${controlId}-value`;
  input.className = "stepper-value stepper-input";
  input.type = "text";
  input.inputMode = "decimal";
  input.value = formatNumericValue(currentLibrarySettings[key]);
  input.setAttribute("aria-label", `${labelText} value`);

  incrementButton.id = `${controlId}-increment`;
  incrementButton.className = "stepper-button";
  incrementButton.type = "button";
  incrementButton.textContent = "+";
  incrementButton.setAttribute("aria-label", `Increase ${labelText}`);

  const renderValue = (): void => {
    const value = currentLibrarySettings[key];
    input.value = formatNumericValue(value);
    decrementButton.disabled = value <= limits.min;
    incrementButton.disabled = value >= limits.max;
  };
  const updateValue = (value: number): void => {
    setLibraryNumericSetting(key, value);
    renderValue();
  };

  bindNumericInput(
    input,
    () => currentLibrarySettings[key],
    updateValue,
    limits.min,
    limits.max,
  );
  decrementButton.addEventListener("click", () => {
    updateValue(currentLibrarySettings[key] - limits.step);
  });
  incrementButton.addEventListener("click", () => {
    updateValue(currentLibrarySettings[key] + limits.step);
  });

  renderValue();
  stepper.appendChild(decrementButton);
  stepper.appendChild(input);
  stepper.appendChild(incrementButton);
  row.appendChild(label);
  row.appendChild(stepper);
  return row;
}

function createLibraryColorControl(
  key: LibraryColorSettingKey,
  labelText: string,
): HTMLElement {
  const controlId = getLibraryControlId(key);
  const row = document.createElement("div");
  const label = document.createElement("label");
  const colorControl = document.createElement("div");
  const input = document.createElement("input");
  const value = document.createElement("span");

  row.className = "control-row";
  label.htmlFor = `${controlId}-input`;
  label.textContent = labelText;
  colorControl.className = "color-control";
  input.id = `${controlId}-input`;
  input.className = "color-input";
  input.type = "color";
  input.value = currentLibrarySettings[key];
  value.className = "color-value";
  value.textContent = currentLibrarySettings[key];

  input.addEventListener("input", () => {
    currentLibrarySettings = normalizeLibrarySettingsUi({
      ...currentLibrarySettings,
      [key]: input.value,
    });
    input.value = currentLibrarySettings[key];
    value.textContent = currentLibrarySettings[key];
  });

  colorControl.appendChild(input);
  colorControl.appendChild(value);
  row.appendChild(label);
  row.appendChild(colorControl);
  return row;
}

function initializeLibrarySettingsControls(): void {
  if (!librarySettingsCardElement) {
    return;
  }

  librarySettingsCardElement.replaceChildren();

  for (const control of LIBRARY_NUMERIC_CONTROLS) {
    librarySettingsCardElement.appendChild(
      createLibraryNumericControl(control.key, control.label),
    );
  }

  librarySettingsCardElement.appendChild(createControlDivider());

  for (const control of LIBRARY_COLOR_CONTROLS) {
    librarySettingsCardElement.appendChild(
      createLibraryColorControl(control.key, control.label),
    );
  }
}

function bindNumericInput(
  input: HTMLInputElement | null,
  getValue: () => number,
  setValue: (value: number) => void,
  min: number,
  max: number,
): void {
  if (!input) {
    return;
  }

  input.addEventListener("focus", () => {
    input.select();
  });

  input.addEventListener("input", () => {
    const rawValue = input.value.trim();

    if (rawValue.length === 0 || rawValue === "-" || rawValue.endsWith(".")) {
      return;
    }

    const parsedValue = parseNumericValue(rawValue);

    if (parsedValue !== null && parsedValue >= min && parsedValue <= max) {
      setValue(parsedValue);
    }
  });

  input.addEventListener("blur", () => {
    const parsedValue = parseNumericValue(input.value);
    setValue(parsedValue ?? getValue());
  });

  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      input.blur();
      return;
    }

    if (event.key === "Escape") {
      input.value = formatNumericValue(getValue());
      input.blur();
    }
  });
}
initializeLibrarySettingsControls();
bindNumericInput(
  fontSizeValueElement,
  () => currentSettings.fontSize,
  setFontSize,
  FONT_SIZE_LIMITS.min,
  FONT_SIZE_LIMITS.max,
);
bindNumericInput(
  fontWeightValueElement,
  () => currentSettings.fontWeight,
  setFontWeight,
  FONT_WEIGHT_LIMITS.min,
  FONT_WEIGHT_LIMITS.max,
);
bindNumericInput(
  verticalGapValueElement,
  () => currentSettings.verticalGap,
  setVerticalGap,
  VERTICAL_GAP_LIMITS.min,
  VERTICAL_GAP_LIMITS.max,
);
bindNumericInput(
  strokeWidthValueElement,
  () => currentSettings.strokeWidth,
  setStrokeWidth,
  STROKE_WIDTH_LIMITS.min,
  STROKE_WIDTH_LIMITS.max,
);
fontSizeDecrementButton?.addEventListener("click", () => {
  updateFontSize(-1);
});

fontSizeIncrementButton?.addEventListener("click", () => {
  updateFontSize(1);
});

fontWeightDecrementButton?.addEventListener("click", () => {
  updateFontWeight(-FONT_WEIGHT_LIMITS.step);
});

fontWeightIncrementButton?.addEventListener("click", () => {
  updateFontWeight(FONT_WEIGHT_LIMITS.step);
});

verticalGapDecrementButton?.addEventListener("click", () => {
  updateVerticalGap(-1);
});

verticalGapIncrementButton?.addEventListener("click", () => {
  updateVerticalGap(1);
});

strokeWidthDecrementButton?.addEventListener("click", () => {
  updateStrokeWidth(-STROKE_WIDTH_LIMITS.step);
});

strokeWidthIncrementButton?.addEventListener("click", () => {
  updateStrokeWidth(STROKE_WIDTH_LIMITS.step);
});

textColorInput?.addEventListener("input", () => {
  currentSettings = {
    ...currentSettings,
    textColor: normalizeHexColor(
      textColorInput.value,
      DEFAULT_SETTINGS.textColor,
    ),
  };
  applySessionSettings();
});

svgIconColorInput?.addEventListener("input", () => {
  currentSettings = {
    ...currentSettings,
    svgIconColor: normalizeHexColor(
      svgIconColorInput.value,
      DEFAULT_SETTINGS.svgIconColor,
    ),
  };
  applySessionSettings();
});

for (const input of smartStrokeOptimizationInputs) {
  input.addEventListener("change", () => {
    setSmartStrokeOptimizationEnabled(input.checked);
  });
}

curateIconsSearchInput?.addEventListener("input", () => {
  renderCurrentCurateIconsAnalysis();
});

curateIconsSelectAllButton?.addEventListener("click", () => {
  selectAllCurateIcons();
});

curateIconsSelectNoneButton?.addEventListener("click", () => {
  selectNoCurateIcons();
});

curateIconsToggleCategoriesButton?.addEventListener("click", () => {
  toggleCurateCategories();
});

generateLibraryButton?.addEventListener("click", () => {
  if (isGenerationOverlayOpen) {
    return;
  }

  const selectedCategories = getSelectedCurateCategories();

  if (selectedCategories.length === 0) {
    return;
  }

  openProgressOverlay(getSelectedCurateIconCount());
  setCurateIconsStatus("Generating icon library...");
  currentSettings = getPluginSettingsFromUi();

  postPluginMessage({
    type: "generate-curated-library",
    categories: selectedCategories,
    settings: currentLibrarySettings,
    smartStrokeOptimization: currentSettings.smartStrokeOptimization,
  });
});

initializeAppContainer();

closePluginButton?.addEventListener("click", () => {
  postPluginMessage({ type: "close-plugin" });
});

progressCloseButton?.addEventListener("click", () => {
  closeProgressOverlay();
});

function reportUiRuntimeError(error: unknown): void {
  console.error("[NameIt UI] Unexpected UI error:", error);
  setStatus("NameIt hit a UI error. Please try again.", "error");
  setCurateIconsStatus("NameIt hit a UI error. Please try again.", "error");

  if (isGenerationOverlayOpen) {
    failProgressOverlay("NameIt hit a UI error. Please try again.");
  }
}

function runUiTask(task: () => void): void {
  try {
    task();
  } catch (error) {
    reportUiRuntimeError(error);
  }
}

generateDocumentationButton?.addEventListener("click", () => {
  if (isGenerationOverlayOpen || selectedIconCount === 0) {
    return;
  }

  openProgressOverlay(selectedIconCount);
  currentSettings = getPluginSettingsFromUi();

  postPluginMessage({
    type: "generate-documentation",
    settings: currentSettings,
  });
});

window.onmessage = (event: MessageEvent<unknown>) => {
  runUiTask(() => {
    const message = isRecord(event.data) ? event.data.pluginMessage : undefined;

    if (!isPluginToUiMessage(message)) {
      return;
    }

    if (message.type === "icons-selection") {
      renderSelectedIcons(message.icons);
      return;
    }

    if (message.type === "settings-loaded") {
      applySettingsToUi(message.settings);
      return;
    }

    if (message.type === "curate-icons-analysis") {
      applyCurateIconsAnalysis(message.analysis);
      return;
    }

    if (message.type === "stroke-analysis-results") {
      strokeAnalysisState.results = message.results;
      return;
    }

    if (message.type === "stroke-optimization-preview") {
      strokeAnalysisState.previewSummary = message.summary;
      strokeAnalysisState.optimizationSummary = null;
      renderSmartStrokeAnalysisSummary();
      return;
    }

    if (message.type === "stroke-optimization-summary") {
      strokeAnalysisState.optimizationSummary = message.summary;
      renderSmartStrokeAnalysisSummary();
      return;
    }

    if (message.type === "preview-generation-status") {
      setPreviewGenerationStatus(message.status, message.message);
      return;
    }

    if (message.type === "generation-progress") {
      updateProgressOverlay(message.completed, message.total, message.message);
      return;
    }

    if (message.type === "generation-complete") {
      completeProgressOverlay(message.total, message.message);
      return;
    }

    if (message.type === "generation-status") {
      if (message.status === "error" && isGenerationOverlayOpen) {
        failProgressOverlay(message.message);
        return;
      }

      setStatus(message.message, message.status);
      setCurateIconsStatus(message.message, message.status);
      updateCurateIconsGenerateButton();
    }
  });
};

runUiTask(() => {
  renderPreview();
  postPluginMessage({ type: "ui-ready" });
});
