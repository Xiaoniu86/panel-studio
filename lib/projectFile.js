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
  if (data?.app !== "Panel Studio" || data?.schemaVersion !== PROJECT_SCHEMA_VERSION) {
    throw new Error("This is not a compatible Panel Studio project file.");
  }
  if (!Array.isArray(data.panels) || data.panels.length === 0) {
    throw new Error("Project file does not contain any panels.");
  }
}
