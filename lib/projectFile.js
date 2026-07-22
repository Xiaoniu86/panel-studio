export const PROJECT_SCHEMA_VERSION = 1;

export function sanitizeProjectFileName(name) {
  return (name || "panel-studio-project")
    .trim()
    .replace(/[^a-z0-9._-]+/gi, "-")
    .replace(/^-+|-+$/g, "") || "panel-studio-project";
}

export function getProjectDownloadName(projectName) {
  return `${sanitizeProjectFileName(projectName)}.panelstudio.json`;
}

export function buildProjectDocument({
  projectName,
  activePanelId,
  layoutSettings,
  paletteScope,
  visualTextSize,
  exportSummary = null,
  currentPalettePreset = null,
  panels,
  savedAt = new Date().toISOString(),
}) {
  return {
    app: "Panel Studio",
    schemaVersion: PROJECT_SCHEMA_VERSION,
    savedAt,
    projectName: projectName || "Untitled Figure",
    activePanelId,
    layoutSettings,
    paletteScope,
    visualTextSize,
    exportSummary,
    currentPalettePreset,
    panels: (panels || []).map((panel, index) => ({
      id: panel.id,
      order: index,
      fileName: panel.fileName,
      svgText: panel.svgText,
      editable: panel.editable,
      manualFrame: panel.manualFrame || null,
      labelHidden: Boolean(panel.labelHidden),
      customLabel: panel.customLabel || "",
      fitMetrics: panel.fitMetrics || null,
    })),
  };
}

export function assertCompatibleProjectDocument(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Project file must be a JSON object.");
  }
  if (data.app !== "Panel Studio") {
    throw new Error("This is not a Panel Studio project file.");
  }
  if (data.schemaVersion !== PROJECT_SCHEMA_VERSION) {
    throw new Error(`Unsupported Panel Studio project schema version: ${data.schemaVersion || "missing"}.`);
  }
  if (!Array.isArray(data.panels) || data.panels.length === 0) {
    throw new Error("Project file does not contain any panels.");
  }
  data.panels.forEach((panel, index) => {
    if (!panel || typeof panel !== "object") {
      throw new Error(`Panel ${index + 1} is not a valid object.`);
    }
    if (!panel.svgText || typeof panel.svgText !== "string") {
      throw new Error(`Panel ${panel.fileName || panel.id || index + 1} is missing embedded SVG text.`);
    }
  });
}

function normalizeNumber(value, fallback, min = -Infinity, max = Infinity) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

function normalizeManualFrame(frame) {
  if (!frame || typeof frame !== "object") return null;
  return {
    x: normalizeNumber(frame.x, 0, 0),
    y: normalizeNumber(frame.y, 0, 0),
    width: normalizeNumber(frame.width, 320, 40),
    height: normalizeNumber(frame.height, 240, 40),
  };
}

function normalizePaletteRecord(record) {
  if (!record || typeof record !== "object") return null;
  return {
    label: typeof record.label === "string" ? record.label : "Custom palette",
    type: typeof record.type === "string" ? record.type : "",
    colors: Array.isArray(record.colors) ? record.colors.filter(color => typeof color === "string") : [],
    scope: record.scope === "global" ? "global" : "selected",
    appliedAt: typeof record.appliedAt === "string" ? record.appliedAt : "",
  };
}

export function normalizeProjectDocument(data) {
  assertCompatibleProjectDocument(data);

  const panels = data.panels
    .map((panel, index) => ({
      ...panel,
      id: typeof panel.id === "string" && panel.id.trim() ? panel.id : "",
      order: normalizeNumber(panel.order, index, 0),
      fileName: typeof panel.fileName === "string" && panel.fileName.trim()
        ? panel.fileName
        : `panel-${index + 1}.svg`,
      svgText: panel.svgText,
      editable: panel.editable && typeof panel.editable === "object"
        ? {
            ...panel.editable,
            lastPalettePreset: normalizePaletteRecord(panel.editable.lastPalettePreset),
          }
        : {},
      manualFrame: normalizeManualFrame(panel.manualFrame),
      labelHidden: Boolean(panel.labelHidden),
      customLabel: typeof panel.customLabel === "string" ? panel.customLabel : "",
      fitMetrics: panel.fitMetrics && typeof panel.fitMetrics === "object" ? panel.fitMetrics : null,
    }))
    .sort((a, b) => a.order - b.order);

  return {
    ...data,
    projectName: typeof data.projectName === "string" && data.projectName.trim()
      ? data.projectName
      : "Untitled Figure",
    activePanelId: typeof data.activePanelId === "string" ? data.activePanelId : "",
    layoutSettings: data.layoutSettings && typeof data.layoutSettings === "object" ? data.layoutSettings : {},
    paletteScope: data.paletteScope === "global" ? "global" : "selected",
    visualTextSize: normalizeNumber(data.visualTextSize, 10, 1, 200),
    currentPalettePreset: normalizePaletteRecord(data.currentPalettePreset),
    panels,
  };
}
