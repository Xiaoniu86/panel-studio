// pages/index.js
import { useState, useCallback, useEffect, useMemo, useRef } from "react";
import Head from "next/head";
import { parseSVG, applyTheme } from "../lib/svgParser";
import { loadPatch } from "../lib/patches";
import { composePanelSvg, createPanelId, getPanelLayoutCells, getSvgMetrics, resolvePanelLabel } from "../lib/panelProject";
import useUndoRedo from "../lib/useUndoRedo";
import ControlPanel from "../components/ControlPanel";
import ColorMapper  from "../components/ColorMapper";
import ExportBar    from "../components/ExportBar";
import TextEditor   from "../components/TextEditor";
import PreviewOverlay from "../components/PreviewOverlay";
import ThemeManager from "../components/ThemeManager";
import { PRESET_CATEGORIES } from "../lib/colorPresets";
import { analyzeExportSvg } from "../lib/exportQuality";
import { buildProjectDocument, getProjectDownloadName, normalizeProjectDocument } from "../lib/projectFile";

const INITIAL_EDITABLE = {
  colorMap: {},
  controls: {},
  textEdits: {},
  globalFont: "",
  globalFontSize: 1,
  gradientEdits: {},
  canvasPadding: { top: 0, bottom: 0, left: 0, right: 0 },
  canvasPaddingColor: "#ffffff",
  lastPalettePreset: null,
};

const NEUTRAL = new Set(['#ffffff', '#000000']);
const NON_DATA_ROLES = new Set(["axis", "axislabel", "tick", "grid", "spine", "legend", "title", "background", "other"]);
const DEFAULT_LAYOUT = {
  mode: "grid",
  alignMode: "center",
  columns: 2,
  gap: 32,
  padding: 48,
  cellWidth: 420,
  cellHeight: 320,
  labelFormat: "letter-dot",
  labelPosition: "top",
  labelDistance: 10,
  labelFontSize: 20,
  showGrid: false,
  gridSize: 20,
  snapToGrid: true,
  lockAspectRatio: true,
  canvasWidth: 1000,
  canvasHeight: 700,
};

function buildInitialEditable(parsed, patch) {
  const initControls = {};
  for (const ctrl of (patch?.controls || [])) initControls[ctrl.key] = ctrl.default;

  const initColors = {};
  for (const hex of Object.keys(parsed?.colorGroups || {})) initColors[hex] = hex;

  return {
    colorMap: initColors,
    controls: initControls,
    textEdits: {},
    globalFont: "",
    globalFontSize: 1,
    gradientEdits: {},
    canvasPadding: { top: 0, bottom: 0, left: 0, right: 0 },
    canvasPaddingColor: "#ffffff",
    lastPalettePreset: null,
  };
}

function buildPaletteRecord(preset, scope) {
  return {
    label: preset.label,
    type: preset.type || "",
    colors: preset.colors,
    scope,
    appliedAt: new Date().toISOString(),
  };
}

function isNeutralColor(hex, entries = []) {
  if (NEUTRAL.has(hex)) return true;
  if (/^#([0-9a-f]{2})\1\1$/i.test(hex)) return true;
  return entries.length > 0 && entries.every(entry => NON_DATA_ROLES.has(entry.role));
}

function buildPresetColorMap(colorGroups, preset) {
  const dataColors = [];
  const neutralColors = [];

  Object.entries(colorGroups || {}).forEach(([hex, entries]) => {
    if (isNeutralColor(hex, entries)) neutralColors.push(hex);
    else dataColors.push(hex);
  });

  const map = {};
  neutralColors.forEach(hex => { map[hex] = hex; });
  dataColors.forEach((hex, index) => {
    map[hex] = preset.colors[index % preset.colors.length];
  });
  return map;
}

function themedSvgFromPanel(panel, editableOverride = panel.editable) {
  const textEditsList = Object.entries(editableOverride.textEdits || {}).map(([id, edit]) => ({ id, ...edit }));
  const gradientStops = {};
  for (const [gradId, colorArr] of Object.entries(editableOverride.gradientEdits || {})) {
    gradientStops[gradId] = colorArr;
  }

  return applyTheme(panel.svgText, {
    colorMap: editableOverride.colorMap,
    fontFamily: editableOverride.globalFont || null,
    fontSizeScale: editableOverride.globalFontSize !== 1 ? editableOverride.globalFontSize : null,
    textEdits: textEditsList,
    gradientStops,
    canvasPadding: editableOverride.canvasPadding || { top: 0, bottom: 0, left: 0, right: 0 },
    canvasPaddingColor: editableOverride.canvasPaddingColor || "#ffffff",
    controls: editableOverride.controls,
    controlDefs: panel.patch?.controls,
  });
}

function removeFullCanvasBackgrounds(svgEl, metrics) {
  const [vx, vy, vw, vh] = metrics.viewBox.split(/\s+/).map(Number);
  const directRects = Array.from(svgEl.children).filter(el => el.tagName?.toLowerCase() === "rect");
  directRects.forEach(rect => {
    const width = rect.getAttribute("width");
    const height = rect.getAttribute("height");
    const x = parseFloat(rect.getAttribute("x") || vx || 0);
    const y = parseFloat(rect.getAttribute("y") || vy || 0);
    const w = width === "100%" ? vw : parseFloat(width || "0");
    const h = height === "100%" ? vh : parseFloat(height || "0");
    const fill = (rect.getAttribute("fill") || "").toLowerCase();
    const style = (rect.getAttribute("style") || "").toLowerCase();
    const looksWhite = fill === "#ffffff" || fill === "white" || style.includes("fill: #ffffff") || style.includes("fill:white");
    const coversCanvas = Math.abs(x - vx) < 0.5 && Math.abs(y - vy) < 0.5 && Math.abs(w - vw) < 1 && Math.abs(h - vh) < 1;
    if (coversCanvas && looksWhite && !rect.getAttribute("stroke")) rect.remove();
  });
}

function measureSvgFitMetrics(svgText) {
  if (typeof document === "undefined") return getSvgMetrics(svgText);
  const metrics = getSvgMetrics(svgText);
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgText, "image/svg+xml");
  const svgEl = doc.documentElement;
  if (!svgEl || svgEl.tagName?.toLowerCase() !== "svg") return metrics;

  const probe = svgEl.cloneNode(true);
  removeFullCanvasBackgrounds(probe, metrics);
  Object.assign(probe.style, {
    position: "fixed",
    left: "-10000px",
    top: "-10000px",
    visibility: "hidden",
    pointerEvents: "none",
  });
  document.body.appendChild(probe);

  try {
    const box = probe.getBBox();
    if (!box || box.width <= 0 || box.height <= 0) return metrics;
    const [vx, vy, vw, vh] = metrics.viewBox.split(/\s+/).map(Number);
    const pad = Math.max(box.width, box.height) * 0.015;
    const x = Math.max(vx, box.x - pad);
    const y = Math.max(vy, box.y - pad);
    const right = Math.min(vx + vw, box.x + box.width + pad);
    const bottom = Math.min(vy + vh, box.y + box.height + pad);
    const width = Math.max(1, right - x);
    const height = Math.max(1, bottom - y);
    const canvasArea = Math.max(1, vw * vh);
    const contentArea = width * height;
    if (contentArea > canvasArea * 0.92) return metrics;
    return {
      viewBox: `${roundMetric(x)} ${roundMetric(y)} ${roundMetric(width)} ${roundMetric(height)}`,
      width,
      height,
    };
  } catch {
    return metrics;
  } finally {
    probe.remove();
  }
}

function roundMetric(value) {
  return Math.round(value * 100) / 100;
}

export default function Home() {
  const [projectName, setProjectName] = useState("Untitled Figure");
  const [panels,      setPanels]      = useState([]);
  const [activePanelId, setActivePanelId] = useState(null);
  const [layoutSettings, setLayoutSettings] = useState(DEFAULT_LAYOUT);
  const [paletteScope, setPaletteScope] = useState("selected"); // selected | global
  const [svgText,      setSvgText]      = useState(null);
  const [parsed,       setParsed]       = useState(null);
  const [patch,        setPatch]        = useState(null);
  const [previewSvg,   setPreviewSvg]   = useState(null);
  const [loading,      setLoading]      = useState(false);
  const [fileName,     setFileName]     = useState("");
  const [dragOver,     setDragOver]     = useState(false);
  const [activeTab,    setActiveTab]    = useState("colors"); // colors | text | export | themes
  const [selectedTextId, setSelectedTextId] = useState(null);
  const [zoomLevel,    setZoomLevel]    = useState(1);
  const [visualTextSize, setVisualTextSize] = useState(10);
  const [snapGuides, setSnapGuides] = useState([]);
  const fileInputRef = useRef();
  const projectInputRef = useRef();
  const previewRef = useRef();
  const panelDragRef = useRef(null);
  const suppressCanvasClickRef = useRef(false);
  const statusTimerRef = useRef(null);
  const [statusMessage, setStatusMessage] = useState(null);

  // ── Undo/redo managed editable state ──────────────────────────────────────
  const {
    state: editable,
    setState: setEditable,
    undo, redo, canUndo, canRedo,
    resetHistory,
  } = useUndoRedo(INITIAL_EDITABLE);

  const { colorMap, controls, textEdits, globalFont, globalFontSize, gradientEdits, canvasPadding, canvasPaddingColor } = editable;
  const lastPalettePreset = editable.lastPalettePreset || null;
  const hasPanels = panels.length > 0;
  const activePanelIndex = panels.findIndex(panel => panel.id === activePanelId);
  const activePanel = activePanelIndex >= 0 ? panels[activePanelIndex] : null;
  const layoutOptions = useMemo(() => ({
    layoutMode: layoutSettings.mode,
    alignMode: layoutSettings.alignMode,
    columns: layoutSettings.columns,
    gap: layoutSettings.gap,
    padding: layoutSettings.padding,
    cellWidth: layoutSettings.cellWidth,
    cellHeight: layoutSettings.cellHeight,
    canvasWidth: layoutSettings.canvasWidth,
    canvasHeight: layoutSettings.canvasHeight,
    manualFrames: Object.fromEntries(panels.map(panel => [panel.id, panel.manualFrame]).filter(([, frame]) => frame)),
    labelSettings: {
      format: layoutSettings.labelFormat,
      position: layoutSettings.labelPosition,
      distance: layoutSettings.labelDistance,
      fontSize: layoutSettings.labelFontSize,
    },
  }), [layoutSettings, panels]);

  const syncedPanels = useMemo(() => panels.map(panel => (
    panel.id === activePanelId
      ? { ...panel, previewSvg: previewSvg || panel.previewSvg, svgText: svgText || panel.svgText }
      : panel
  )), [activePanelId, panels, previewSvg, svgText]);

  const layoutMeta = useMemo(() => getPanelLayoutCells(syncedPanels, layoutOptions), [layoutOptions, syncedPanels]);

  const exportSvg = useMemo(() => {
    return composePanelSvg(syncedPanels, layoutOptions);
  }, [layoutOptions, syncedPanels]);

  const exportDiagnostics = useMemo(() => analyzeExportSvg(exportSvg), [exportSvg]);

  const canvasSvg = useMemo(() => {
    return composePanelSvg(syncedPanels, {
      ...layoutOptions,
      selectedPanelId: paletteScope === "selected" ? activePanelId : null,
      showSelection: paletteScope === "selected",
      includeEditorChrome: true,
    });
  }, [activePanelId, layoutOptions, paletteScope, syncedPanels]);

  const exportName = `${projectName || "figure"}.svg`;

  const getCurrentPanelsForProject = useCallback(() => (
    panels.map(panel => {
      if (panel.id !== activePanelId) return panel;
      return {
        ...panel,
        fileName,
        svgText: svgText || panel.svgText,
        parsed: parsed || panel.parsed,
        patch: patch || panel.patch,
        previewSvg: previewSvg || panel.previewSvg,
        editable,
      };
    })
  ), [activePanelId, editable, fileName, panels, parsed, patch, previewSvg, svgText]);

  const showStatus = useCallback((message, tone = "ok") => {
    setStatusMessage({ message, tone });
    if (statusTimerRef.current) window.clearTimeout(statusTimerRef.current);
    statusTimerRef.current = window.setTimeout(() => setStatusMessage(null), 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (statusTimerRef.current) window.clearTimeout(statusTimerRef.current);
    };
  }, []);

  const downloadProjectJson = useCallback(() => {
    if (!panels.length) return;
    const currentPanels = getCurrentPanelsForProject().map(panel => ({
      ...panel,
      editable: panel.editable || INITIAL_EDITABLE,
    }));
    const activeProjectPanel = currentPanels.find(panel => panel.id === activePanelId);
    const project = buildProjectDocument({
      projectName,
      activePanelId,
      layoutSettings,
      paletteScope,
      visualTextSize,
      exportSummary: {
        width: exportDiagnostics.width,
        height: exportDiagnostics.height,
        textElementCount: exportDiagnostics.textElementCount,
        panelCount: currentPanels.length,
        isClean: exportDiagnostics.isClean,
      },
      currentPalettePreset: activeProjectPanel?.editable?.lastPalettePreset || null,
      panels: currentPanels,
    });

    const blob = new Blob([JSON.stringify(project, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = getProjectDownloadName(project.projectName);
    a.click();
    URL.revokeObjectURL(url);
    showStatus("Project JSON exported.");
  }, [activePanelId, exportDiagnostics.height, exportDiagnostics.isClean, exportDiagnostics.textElementCount, exportDiagnostics.width, getCurrentPanelsForProject, layoutSettings, paletteScope, panels.length, projectName, showStatus, visualTextSize]);

  const syncEditorFromPanel = useCallback((panel) => {
    setActivePanelId(panel.id);
    setSvgText(panel.svgText);
    setParsed(panel.parsed);
    setPatch(panel.patch);
    setPreviewSvg(panel.previewSvg || panel.parsed?.svgText || panel.svgText);
    setFileName(panel.fileName);
    setSelectedTextId(null);
    resetHistory(panel.editable || INITIAL_EDITABLE);
  }, [resetHistory]);

  const importProjectJson = useCallback(async (file) => {
    if (!file) return;
    setLoading(true);
    try {
      const text = await file.text();
      const data = normalizeProjectDocument(JSON.parse(text));

      const importedPanels = [];
      for (const savedPanel of data.panels) {
        if (!savedPanel.svgText || typeof savedPanel.svgText !== "string") {
          throw new Error(`Panel ${savedPanel.fileName || savedPanel.id || ""} is missing embedded SVG text.`);
        }
        const result = parseSVG(savedPanel.svgText);
        const p = await loadPatch(result?.chartType || "unknown");
        const initEditable = buildInitialEditable(result, p);
        const nextEditable = {
          ...initEditable,
          ...(savedPanel.editable || {}),
          colorMap: { ...initEditable.colorMap, ...(savedPanel.editable?.colorMap || {}) },
          controls: { ...initEditable.controls, ...(savedPanel.editable?.controls || {}) },
          textEdits: savedPanel.editable?.textEdits || initEditable.textEdits,
          gradientEdits: savedPanel.editable?.gradientEdits || initEditable.gradientEdits,
          canvasPadding: savedPanel.editable?.canvasPadding || initEditable.canvasPadding,
          canvasPaddingColor: savedPanel.editable?.canvasPaddingColor || initEditable.canvasPaddingColor,
          lastPalettePreset: savedPanel.editable?.lastPalettePreset || data.currentPalettePreset || initEditable.lastPalettePreset,
        };
        const panel = {
          id: savedPanel.id || createPanelId(),
          fileName: savedPanel.fileName || "imported.svg",
          svgText: savedPanel.svgText,
          parsed: result,
          patch: p,
          fitMetrics: savedPanel.fitMetrics || measureSvgFitMetrics(result.svgText),
          editable: nextEditable,
          manualFrame: savedPanel.manualFrame || null,
          labelHidden: Boolean(savedPanel.labelHidden),
          customLabel: savedPanel.customLabel || "",
        };
        panel.previewSvg = themedSvgFromPanel(panel, nextEditable);
        importedPanels.push(panel);
      }

      const activeId = importedPanels.some(panel => panel.id === data.activePanelId)
        ? data.activePanelId
        : importedPanels[0].id;
      const activeImportedPanel = importedPanels.find(panel => panel.id === activeId) || importedPanels[0];

      setProjectName(data.projectName || "Untitled Figure");
      setPanels(importedPanels);
      setLayoutSettings({ ...DEFAULT_LAYOUT, ...(data.layoutSettings || {}) });
      setPaletteScope(data.paletteScope === "global" ? "global" : "selected");
      setVisualTextSize(Number(data.visualTextSize) || 10);
      setZoomLevel(1);
      setSnapGuides([]);
      syncEditorFromPanel(activeImportedPanel);
      showStatus(`Imported ${importedPanels.length} panel${importedPanels.length === 1 ? "" : "s"} from Project JSON.`);
    } catch (err) {
      console.error(err);
      showStatus("Project import failed.", "error");
      alert("Project import failed: " + err.message);
    } finally {
      setLoading(false);
    }
  }, [showStatus, syncEditorFromPanel]);

  const updateLayoutSetting = useCallback((key, value) => {
    setLayoutSettings(prev => ({ ...prev, [key]: value }));
  }, []);

  const updatePanel = useCallback((id, patchData) => {
    setPanels(prev => prev.map(panel => panel.id === id ? { ...panel, ...patchData } : panel));
  }, []);

  const updateManualFrame = useCallback((id, patchData) => {
    setPanels(prev => prev.map(panel => {
      if (panel.id !== id) return panel;
      return {
        ...panel,
        manualFrame: {
          x: panel.manualFrame?.x ?? layoutSettings.padding,
          y: panel.manualFrame?.y ?? layoutSettings.padding,
          width: panel.manualFrame?.width ?? layoutSettings.cellWidth,
          height: panel.manualFrame?.height ?? layoutSettings.cellHeight,
          ...patchData,
        },
      };
    }));
  }, [layoutSettings.cellHeight, layoutSettings.cellWidth, layoutSettings.padding]);

  const freezeAutoLayoutToManual = useCallback(() => {
    const autoMode = layoutSettings.mode === "manual" ? "grid" : layoutSettings.mode;
    const autoLayout = getPanelLayoutCells(syncedPanels, {
      ...layoutOptions,
      layoutMode: autoMode,
      manualFrames: {},
    });
    const framesById = new Map(autoLayout.cells.map(cell => [
      cell.panel.id,
      {
        x: Math.round(cell.x),
        y: Math.round(cell.y),
        width: Math.round(cell.frameWidth || autoLayout.cellWidth || layoutSettings.cellWidth),
        height: Math.round(cell.frameHeight || autoLayout.cellHeight || layoutSettings.cellHeight),
      },
    ]));

    setPanels(prev => prev.map(panel => ({
      ...panel,
      manualFrame: framesById.get(panel.id) || panel.manualFrame,
    })));
    setLayoutSettings(prev => ({
      ...prev,
      mode: "manual",
      canvasWidth: Math.max(prev.canvasWidth, Math.ceil(autoLayout.totalWidth)),
      canvasHeight: Math.max(prev.canvasHeight, Math.ceil(autoLayout.totalHeight)),
    }));
  }, [layoutOptions, layoutSettings.cellHeight, layoutSettings.cellWidth, layoutSettings.mode, syncedPanels]);

  const changeLayoutMode = useCallback((mode) => {
    if (mode === "manual") {
      freezeAutoLayoutToManual();
      return;
    }
    setLayoutSettings(prev => ({ ...prev, mode }));
  }, [freezeAutoLayoutToManual]);

  // ── Keyboard shortcuts (Cmd+Z / Cmd+Shift+Z) ─────────────────────────────
  useEffect(() => {
    const handler = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'z') {
        e.preventDefault();
        if (e.shiftKey) { redo(); } else { undo(); }
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [undo, redo]);

  useEffect(() => {
    const handler = (e) => {
      if (layoutSettings.mode !== "manual" || !activePanel) return;
      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
      const target = e.target;
      if (target?.closest?.("input, textarea, select, [contenteditable='true']")) return;
      e.preventDefault();

      const cell = layoutMeta.cells.find(item => item.panel.id === activePanel.id);
      const frame = activePanel.manualFrame || {
        x: cell?.x || layoutSettings.padding,
        y: cell?.y || layoutSettings.padding,
        width: cell?.frameWidth || layoutSettings.cellWidth,
        height: cell?.frameHeight || layoutSettings.cellHeight,
      };
      const step = e.shiftKey ? (layoutSettings.snapToGrid ? Math.max(1, layoutSettings.gridSize || 1) : 10) : 1;
      const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
      const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
      updateManualFrame(activePanel.id, {
        x: Math.max(0, Math.round(frame.x + dx)),
        y: Math.max(0, Math.round(frame.y + dy)),
      });
      setSnapGuides([]);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [activePanel, layoutMeta.cells, layoutSettings.cellHeight, layoutSettings.cellWidth, layoutSettings.gridSize, layoutSettings.mode, layoutSettings.padding, layoutSettings.snapToGrid, updateManualFrame]);

  // ── Preview zoom (Ctrl/Cmd + scroll) ────────────────────────────────────────
  useEffect(() => {
    const container = previewRef.current;
    if (!container) return;
    const handler = (e) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      setZoomLevel(prev => {
        const delta = e.deltaY > 0 ? -0.1 : 0.1;
        return Math.min(4, Math.max(0.25, +(prev + delta).toFixed(2)));
      });
    };
    container.addEventListener('wheel', handler, { passive: false });
    return () => container.removeEventListener('wheel', handler);
  }, [hasPanels]);

  // ── Load file ───────────────────────────────────────────────────────────────
  const loadFiles = useCallback(async (files) => {
    const incomingFiles = Array.from(files || []);
    const projectFiles = incomingFiles.filter(file => /\.json$/i.test(file?.name || ""));
    if (projectFiles.length > 0) {
      if (incomingFiles.length > 1) {
        alert("Please import one Project JSON file at a time.");
        return;
      }
      await importProjectJson(projectFiles[0]);
      return;
    }

    const svgFiles = incomingFiles.filter(file => /\.svg$/i.test(file?.name || ""));
    if (!svgFiles.length) {
      alert("Please upload SVG files or a Panel Studio Project JSON file.");
      return;
    }

    setLoading(true);
    try {
      const importedPanels = [];
      for (const file of svgFiles) {
        const text = await file.text();
        const result = parseSVG(text);
        const p = await loadPatch(result?.chartType || "unknown");
        const initEditable = buildInitialEditable(result, p);
        const fitMetrics = measureSvgFitMetrics(result.svgText);
        importedPanels.push({
          id: createPanelId(),
          fileName: file.name,
          svgText: text,
          parsed: result,
          patch: p,
          fitMetrics,
          previewSvg: result.svgText,
          editable: initEditable,
        });
      }

      setPanels(prev => [...prev, ...importedPanels]);
      syncEditorFromPanel(importedPanels[importedPanels.length - 1]);
      showStatus(`Added ${importedPanels.length} SVG panel${importedPanels.length === 1 ? "" : "s"}.`);
    } catch (err) {
      console.error(err);
      showStatus("SVG import failed.", "error");
      alert("Error loading SVG: " + err.message);
    } finally {
      setLoading(false);
    }
  }, [importProjectJson, showStatus, syncEditorFromPanel]);

  useEffect(() => {
    if (!activePanelId || !parsed) return;
    setPanels(prev => prev.map(panel => (
      panel.id === activePanelId
        ? { ...panel, fileName, svgText, parsed, patch, previewSvg, editable }
        : panel
    )));
  }, [activePanelId, editable, fileName, parsed, patch, previewSvg, svgText]);

  const resetProject = useCallback(() => {
    setProjectName("Untitled Figure");
    setPanels([]);
    setActivePanelId(null);
    setSvgText(null);
    setParsed(null);
    setPatch(null);
    setPreviewSvg(null);
    setFileName("");
    setSelectedTextId(null);
    setLayoutSettings(DEFAULT_LAYOUT);
    setPaletteScope("selected");
    setVisualTextSize(10);
    setZoomLevel(1);
    setSnapGuides([]);
    resetHistory(INITIAL_EDITABLE);
  }, [resetHistory]);

  const resetLayoutWorkspace = useCallback(() => {
    setLayoutSettings({ ...DEFAULT_LAYOUT });
    setPanels(prev => prev.map(panel => ({
      ...panel,
      manualFrame: null,
      labelHidden: false,
      customLabel: "",
    })));
    setZoomLevel(1);
    setSnapGuides([]);
    showStatus("Layout and labels reset.");
  }, [showStatus]);

  const resetActiveFrame = useCallback(() => {
    if (!activePanelId) return;
    setPanels(prev => prev.map(panel => (
      panel.id === activePanelId ? { ...panel, manualFrame: null } : panel
    )));
    setSnapGuides([]);
    showStatus("Selected frame reset.");
  }, [activePanelId, showStatus]);

  const selectPanel = useCallback((id) => {
    const panel = panels.find(item => item.id === id);
    if (panel) syncEditorFromPanel(panel);
  }, [panels, syncEditorFromPanel]);

  const deletePanel = useCallback((id) => {
    const index = panels.findIndex(panel => panel.id === id);
    if (index < 0) return;
    const nextPanels = panels.filter(panel => panel.id !== id);
    setPanels(nextPanels);

    if (id !== activePanelId) return;
    const nextActive = nextPanels[Math.min(index, nextPanels.length - 1)];
    if (nextActive) {
      syncEditorFromPanel(nextActive);
    } else {
      resetProject();
    }
  }, [activePanelId, panels, resetProject, syncEditorFromPanel]);

  const movePanel = useCallback((id, direction) => {
    setPanels(prev => {
      const index = prev.findIndex(panel => panel.id === id);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [panel] = next.splice(index, 1);
      next.splice(target, 0, panel);
      return next;
    });
  }, []);

  // ── Re-apply theme on any change ────────────────────────────────────────────
  useEffect(() => {
    if (!svgText || !parsed) return;

    // Build textEdits array for applyTheme (id-based, no fullTag/offset)
    const textEditsList = Object.entries(textEdits).map(([id, edit]) => {
      return { id, ...edit };
    });

    // Build gradientStops map for applyTheme
    const gradientStopsMap = {};
    for (const [gradId, colorArr] of Object.entries(gradientEdits)) {
      gradientStopsMap[gradId] = colorArr;
    }

    const theme = {
      colorMap,
      fontFamily:    globalFont || null,
      fontSizeScale: globalFontSize !== 1 ? globalFontSize : null,
      textEdits:     textEditsList,
      gradientStops: gradientStopsMap,
      canvasPadding: canvasPadding || { top: 0, bottom: 0, left: 0, right: 0 },
      canvasPaddingColor: canvasPaddingColor || "#ffffff",
      controls,
      controlDefs: patch?.controls,
    };

    setPreviewSvg(applyTheme(svgText, theme));
  }, [svgText, parsed, colorMap, controls, textEdits, globalFont, globalFontSize, gradientEdits, canvasPadding, canvasPaddingColor, patch]);

  // ── Handlers ─────────────────────────────────────────────────────────────────
  const onDrop = useCallback(e => {
    e.preventDefault(); setDragOver(false);
    if (e.dataTransfer.files?.length) loadFiles(e.dataTransfer.files);
  }, [loadFiles]);

  const onColorChange = useCallback((old, nw) => {
    if (paletteScope === "global") {
      setPanels(prev => prev.map(panel => {
        if (!panel.parsed?.colorGroups?.[old]) return panel;
        const baseEditable = panel.id === activePanelId ? editable : (panel.editable || INITIAL_EDITABLE);
        const nextEditable = {
          ...baseEditable,
          colorMap: { ...(baseEditable.colorMap || {}), [old]: nw },
        };
        const nextPanel = {
          ...panel,
          editable: nextEditable,
          previewSvg: themedSvgFromPanel(panel, nextEditable),
        };
        if (panel.id === activePanelId) {
          setEditable(nextEditable);
          setPreviewSvg(nextPanel.previewSvg);
        }
        return nextPanel;
      }));
      showStatus(`Mapped ${old} globally where present.`);
      return;
    }

    setEditable(prev => ({ ...prev, colorMap: { ...prev.colorMap, [old]: nw } }));
    showStatus(`Mapped ${old} in selected panel.`);
  }, [activePanelId, editable, paletteScope, setEditable, showStatus]);

  const onControlChange = useCallback((k, v) =>
    setEditable(prev => ({ ...prev, controls: { ...prev.controls, [k]: v } })), [setEditable]);

  const onTextEdit = useCallback((id, field, val) => {
    setEditable(prev => ({
      ...prev,
      textEdits: {
        ...prev.textEdits,
        [id]: { ...(prev.textEdits[id] || {}), [field]: val },
      },
    }));
  }, [setEditable]);

  const onBatchTextEdit = useCallback((nodeIds, field, value) => {
    setEditable(prev => {
      const nextEdits = { ...prev.textEdits };
      for (const id of nodeIds) {
        nextEdits[id] = {
          ...(nextEdits[id] || {}),
          [field]: value,
        };
      }
      return { ...prev, textEdits: nextEdits };
    });
  }, [setEditable]);

  const onGradientChange = useCallback((gradId, stopIdx, newColor) => {
    setEditable(prev => {
      const grad = parsed.gradientStops.find(g => g.id === gradId);
      const current = prev.gradientEdits[gradId] || grad.stops.map(s => s.color);
      const updated = [...current];
      updated[stopIdx] = newColor;
      return { ...prev, gradientEdits: { ...prev.gradientEdits, [gradId]: updated } };
    });
  }, [parsed, setEditable]);

  const onGlobalFont = useCallback((v) =>
    setEditable(prev => ({ ...prev, globalFont: v })), [setEditable]);

  const onGlobalFontSize = useCallback((v) =>
    setEditable(prev => ({ ...prev, globalFontSize: v })), [setEditable]);

  const onTextEditMulti = useCallback((id, edits) => {
    setEditable(prev => ({
      ...prev,
      textEdits: {
        ...prev.textEdits,
        [id]: { ...(prev.textEdits[id] || {}), ...edits },
      },
    }));
  }, [setEditable]);

  const onCanvasPadding = useCallback((v) =>
    setEditable(prev => ({ ...prev, canvasPadding: v })), [setEditable]);

  const onCanvasPaddingColor = useCallback((v) =>
    setEditable(prev => ({ ...prev, canvasPaddingColor: v })), [setEditable]);

  const onLoadTheme = useCallback((data) => {
    setEditable(prev => ({
      ...prev,
      colorMap: data.colorMap || prev.colorMap,
      controls: data.controls || prev.controls,
      textEdits: data.textEdits || prev.textEdits,
      globalFont: data.globalFont ?? prev.globalFont,
      globalFontSize: data.globalFontSize ?? prev.globalFontSize,
      gradientEdits: data.gradientEdits || prev.gradientEdits,
      canvasPadding: data.canvasPadding ?? prev.canvasPadding,
      canvasPaddingColor: data.canvasPaddingColor ?? prev.canvasPaddingColor,
    }));
  }, [setEditable]);

  const resetThemeScope = useCallback(() => {
    if (!activePanel) return;

    if (paletteScope === "global") {
      let nextActiveEditable = null;
      let nextActivePreview = null;
      const nextPanels = panels.map(panel => {
        const nextEditable = buildInitialEditable(panel.parsed, panel.patch);
        const nextPanel = {
          ...panel,
          editable: nextEditable,
          previewSvg: themedSvgFromPanel(panel, nextEditable),
        };
        if (panel.id === activePanelId) {
          nextActiveEditable = nextEditable;
          nextActivePreview = nextPanel.previewSvg;
        }
        return nextPanel;
      });
      setPanels(nextPanels);
      if (nextActiveEditable) setEditable(nextActiveEditable);
      if (nextActivePreview) setPreviewSvg(nextActivePreview);
      setSelectedTextId(null);
      showStatus("Theme reset for all panels.");
      return;
    }

    const nextEditable = buildInitialEditable(activePanel.parsed, activePanel.patch);
    setEditable(nextEditable);
    setPreviewSvg(themedSvgFromPanel(activePanel, nextEditable));
    setSelectedTextId(null);
    showStatus("Theme reset for selected panel.");
  }, [activePanel, activePanelId, paletteScope, panels, setEditable, showStatus]);

  const normalizeVisualTextSize = useCallback(() => {
    const scaleByPanelId = new Map(layoutMeta.cells.map(cell => [cell.panel.id, cell.scale || 1]));
    let nextActiveEditable = null;
    let nextActivePreview = null;

    const nextPanels = panels.map(panel => {
      const scale = Math.max(0.01, scaleByPanelId.get(panel.id) || 1);
      const normalizedFontSize = Math.round((visualTextSize / scale) * 100) / 100;
      const nextTextEdits = { ...(panel.editable?.textEdits || {}) };
      for (const node of (panel.parsed?.textNodes || [])) {
        nextTextEdits[node.id] = {
          ...(nextTextEdits[node.id] || {}),
          newFontSize: normalizedFontSize,
        };
      }
      const nextEditable = {
        ...panel.editable,
        textEdits: nextTextEdits,
      };
      const nextPanel = {
        ...panel,
        editable: nextEditable,
        previewSvg: themedSvgFromPanel(panel, nextEditable),
      };

      if (panel.id === activePanelId) {
        nextActiveEditable = nextEditable;
        nextActivePreview = nextPanel.previewSvg;
      }
      return nextPanel;
    });

    setPanels(nextPanels);
    if (nextActiveEditable) setEditable(nextActiveEditable);
    if (nextActivePreview) setPreviewSvg(nextActivePreview);
  }, [activePanelId, layoutMeta.cells, panels, setEditable, visualTextSize]);

  const snapValue = useCallback((value) => {
    if (!layoutSettings.snapToGrid) return Math.round(value);
    const grid = Math.max(1, layoutSettings.gridSize || 1);
    return Math.round(value / grid) * grid;
  }, [layoutSettings.gridSize, layoutSettings.snapToGrid]);

  const getAspectLockedFrame = useCallback((frame, dx, dy) => {
    const minWidth = 40;
    const minHeight = 40;
    if (!layoutSettings.lockAspectRatio) {
      return {
        ...frame,
        width: Math.max(minWidth, snapValue(frame.width + dx)),
        height: Math.max(minHeight, snapValue(frame.height + dy)),
      };
    }
    const scaleFromWidth = (frame.width + dx) / frame.width;
    const scaleFromHeight = (frame.height + dy) / frame.height;
    const widthChange = Math.abs(scaleFromWidth - 1);
    const heightChange = Math.abs(scaleFromHeight - 1);
    const rawScale = widthChange >= heightChange ? scaleFromWidth : scaleFromHeight;
    const minScale = Math.max(minWidth / frame.width, minHeight / frame.height);
    const scale = Math.max(minScale, rawScale);
    const width = snapValue(frame.width * scale);
    const lockedScale = Math.max(minScale, width / frame.width);
    return {
      ...frame,
      width: Math.max(minWidth, Math.round(frame.width * lockedScale)),
      height: Math.max(minHeight, Math.round(frame.height * lockedScale)),
    };
  }, [layoutSettings.lockAspectRatio, snapValue]);

  const snapToPanelGuides = useCallback((panelId, frame, nextFrame, mode) => {
    if (!layoutSettings.snapToGrid) return { frame: nextFrame, guides: [] };
    const threshold = Math.max(10, Math.min(18, (layoutSettings.gridSize || 20) * 0.75));
    const otherCells = layoutMeta.cells.filter(cell => cell.panel.id !== panelId);
    const verticalGuides = [];
    const horizontalGuides = [];
    otherCells.forEach(cell => {
      const w = cell.frameWidth || layoutSettings.cellWidth;
      const h = cell.frameHeight || layoutSettings.cellHeight;
      verticalGuides.push(cell.x, cell.x + w / 2, cell.x + w);
      horizontalGuides.push(cell.y, cell.y + h / 2, cell.y + h);
    });

    const snapAxis = (candidates, guides) => {
      let best = null;
      candidates.forEach(candidate => {
        guides.forEach(guide => {
          const delta = guide - candidate.value;
          if (Math.abs(delta) <= threshold && (!best || Math.abs(delta) < Math.abs(best.delta))) {
            best = { delta, guide };
          }
        });
      });
      return best || { delta: 0, guide: null };
    };

    if (mode === "resize") {
      const currentRight = nextFrame.x + nextFrame.width;
      const currentBottom = nextFrame.y + nextFrame.height;
      const candidates = [];
      verticalGuides.forEach(guide => {
        const delta = guide - currentRight;
        if (Math.abs(delta) <= threshold) {
          if (layoutSettings.lockAspectRatio) {
            const scale = (guide - frame.x) / frame.width;
            if (scale > 0) candidates.push({ scale, guide, axis: "vertical", distance: Math.abs(delta) });
          } else {
            candidates.push({ width: guide - frame.x, guide, axis: "vertical", distance: Math.abs(delta) });
          }
        }
      });
      horizontalGuides.forEach(guide => {
        const delta = guide - currentBottom;
        if (Math.abs(delta) <= threshold) {
          if (layoutSettings.lockAspectRatio) {
            const scale = (guide - frame.y) / frame.height;
            if (scale > 0) candidates.push({ scale, guide, axis: "horizontal", distance: Math.abs(delta) });
          } else {
            candidates.push({ height: guide - frame.y, guide, axis: "horizontal", distance: Math.abs(delta) });
          }
        }
      });
      const best = candidates.sort((a, b) => a.distance - b.distance)[0];
      if (!best) return { frame: nextFrame, guides: [] };
      const snappedFrame = layoutSettings.lockAspectRatio
        ? {
          ...nextFrame,
          width: Math.max(40, Math.round(frame.width * best.scale)),
          height: Math.max(40, Math.round(frame.height * best.scale)),
        }
        : {
          ...nextFrame,
          width: Math.max(40, Math.round(best.width ?? nextFrame.width)),
          height: Math.max(40, Math.round(best.height ?? nextFrame.height)),
        };
      return {
        frame: snappedFrame,
        guides: [best.axis === "vertical"
          ? { orientation: "vertical", x: best.guide }
          : { orientation: "horizontal", y: best.guide }],
      };
    }

    const xSnap = snapAxis([
      { value: nextFrame.x },
      { value: nextFrame.x + frame.width / 2 },
      { value: nextFrame.x + frame.width },
    ], verticalGuides);
    const ySnap = snapAxis([
      { value: nextFrame.y },
      { value: nextFrame.y + frame.height / 2 },
      { value: nextFrame.y + frame.height },
    ], horizontalGuides);
    const guides = [];
    if (xSnap.guide !== null) guides.push({ orientation: "vertical", x: xSnap.guide });
    if (ySnap.guide !== null) guides.push({ orientation: "horizontal", y: ySnap.guide });
    return {
      frame: {
        ...nextFrame,
        x: Math.max(0, Math.round(nextFrame.x + xSnap.delta)),
        y: Math.max(0, Math.round(nextFrame.y + ySnap.delta)),
      },
      guides,
    };
  }, [layoutMeta.cells, layoutSettings.cellHeight, layoutSettings.cellWidth, layoutSettings.gridSize, layoutSettings.lockAspectRatio, layoutSettings.snapToGrid]);

  const screenToCanvasPoint = useCallback((clientX, clientY) => {
    const svgEl = previewRef.current?.querySelector('[data-preview="true"] > svg');
    if (!svgEl) return { x: clientX, y: clientY };
    try {
      const ctm = svgEl.getScreenCTM();
      if (!ctm) return { x: clientX, y: clientY };
      return {
        x: (clientX - ctm.e) / ctm.a,
        y: (clientY - ctm.f) / ctm.d,
      };
    } catch {
      return { x: clientX, y: clientY };
    }
  }, []);

  const handleCanvasMouseDown = useCallback((e) => {
    if (layoutSettings.mode !== "manual") return;
    if (e.button !== 0) return;
    if (e.target.closest?.("text")) return;
    const resizeHandle = e.target.closest?.("[data-panel-resize-handle]");
    const panelEl = e.target.closest?.("[data-panel-id]");
    if (!panelEl) return;

    const panelId = panelEl.getAttribute("data-panel-id");
    const panel = panels.find(item => item.id === panelId);
    if (!panel) return;
    const cell = layoutMeta.cells.find(item => item.panel.id === panelId);
    const frame = panel.manualFrame || {
      x: cell?.x || layoutSettings.padding,
      y: cell?.y || layoutSettings.padding,
      width: cell?.frameWidth || layoutSettings.cellWidth,
      height: cell?.frameHeight || layoutSettings.cellHeight,
    };
    const start = screenToCanvasPoint(e.clientX, e.clientY);

    panelDragRef.current = {
      panelId,
      mode: resizeHandle ? "resize" : "move",
      start,
      frame,
      moved: false,
    };
    selectPanel(panelId);
    setPaletteScope("selected");
    setSelectedTextId(null);
    e.preventDefault();

    const onMove = (ev) => {
      if (!panelDragRef.current) return;
      const point = screenToCanvasPoint(ev.clientX, ev.clientY);
      const dx = point.x - panelDragRef.current.start.x;
      const dy = point.y - panelDragRef.current.start.y;
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) panelDragRef.current.moved = true;
      if (panelDragRef.current.mode === "resize") {
        const lockedFrame = getAspectLockedFrame(panelDragRef.current.frame, dx, dy);
        const snapped = snapToPanelGuides(
          panelDragRef.current.panelId,
          panelDragRef.current.frame,
          lockedFrame,
          "resize"
        );
        setSnapGuides(snapped.guides);
        updateManualFrame(panelDragRef.current.panelId, {
          width: snapped.frame.width,
          height: snapped.frame.height,
        });
      } else {
        const snapped = snapToPanelGuides(
          panelDragRef.current.panelId,
          panelDragRef.current.frame,
          {
            ...panelDragRef.current.frame,
            x: Math.max(0, snapValue(panelDragRef.current.frame.x + dx)),
            y: Math.max(0, snapValue(panelDragRef.current.frame.y + dy)),
          },
          "move"
        );
        setSnapGuides(snapped.guides);
        updateManualFrame(panelDragRef.current.panelId, {
          x: snapped.frame.x,
          y: snapped.frame.y,
        });
      }
    };

    const onUp = () => {
      if (panelDragRef.current?.moved) suppressCanvasClickRef.current = true;
      panelDragRef.current = null;
      setSnapGuides([]);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      window.setTimeout(() => { suppressCanvasClickRef.current = false; }, 0);
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }, [getAspectLockedFrame, layoutMeta.cells, layoutSettings.cellHeight, layoutSettings.cellWidth, layoutSettings.mode, layoutSettings.padding, panels, screenToCanvasPoint, selectPanel, snapToPanelGuides, snapValue, updateManualFrame]);

  // ── Canvas click-to-select panel/text ───────────────────────────────────────
  const handleCanvasClick = useCallback((e) => {
    if (suppressCanvasClickRef.current) return;
    const panelEl = e.target.closest?.("[data-panel-id]");
    if (!panelEl) {
      setPaletteScope("global");
      setSelectedTextId(null);
      return;
    }

    const panelId = panelEl.getAttribute("data-panel-id");
    if (panelId && panelId !== activePanelId) selectPanel(panelId);
    setPaletteScope("selected");

    const textEl = e.target.closest?.("text");
    const textId = textEl?.getAttribute("data-panel-text-id");
    if (!textId) {
      setSelectedTextId(null);
      return;
    }

    const panel = panels.find(item => item.id === panelId);
    const match = panel?.parsed?.textNodes?.find(node => node.id === textId);
    if (match) {
      setSelectedTextId(match.id);
      setActiveTab("text");
    }
  }, [activePanelId, panels, selectPanel]);

  // Add hover cursor style for text elements in preview
  useEffect(() => {
    const container = previewRef.current;
    if (!container) return;
    const svgEl = container.querySelector('svg');
    if (!svgEl) return;
    const textEls = svgEl.querySelectorAll('[data-panel-id], text');
    textEls.forEach(el => { el.style.cursor = 'pointer'; });
    return () => { textEls.forEach(el => { el.style.cursor = ''; }); };
  }, [canvasSvg]);

  const [expandedPresetCat, setExpandedPresetCat] = useState("Colorblind-safe");
  const applyPreset = useCallback((preset) => {
    const paletteRecord = buildPaletteRecord(preset, paletteScope);
    if (paletteScope === "global") {
      setPanels(prev => prev.map(panel => {
        const nextEditable = {
          ...panel.editable,
          colorMap: buildPresetColorMap(panel.parsed?.colorGroups, preset),
          lastPalettePreset: paletteRecord,
        };
        const nextPanel = {
          ...panel,
          editable: nextEditable,
          previewSvg: themedSvgFromPanel(panel, nextEditable),
        };
        if (panel.id === activePanelId) {
          setEditable(nextEditable);
          setPreviewSvg(nextPanel.previewSvg);
        }
        return nextPanel;
      }));
      showStatus(`Applied ${preset.label} to all panels.`);
      return;
    }

    setEditable(prev => {
      return {
        ...prev,
        colorMap: buildPresetColorMap(parsed?.colorGroups, preset),
        lastPalettePreset: paletteRecord,
      };
    });
    showStatus(`Applied ${preset.label} to selected panel.`);
  }, [activePanelId, paletteScope, parsed, setEditable, showStatus]);

  // ── Example SVG (built-in scatter plot) ──────────────────────────────────────
  const EXAMPLE_SVG = useMemo(() => `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360">
  <rect width="480" height="360" fill="#ffffff"/>
  <!-- Grid lines -->
  <line x1="60" y1="40" x2="60" y2="300" stroke="#e0e0e0" stroke-width="1"/>
  <line x1="60" y1="300" x2="440" y2="300" stroke="#e0e0e0" stroke-width="1"/>
  <line x1="60" y1="220" x2="440" y2="220" stroke="#e0e0e0" stroke-width="0.5" stroke-dasharray="4,4"/>
  <line x1="60" y1="140" x2="440" y2="140" stroke="#e0e0e0" stroke-width="0.5" stroke-dasharray="4,4"/>
  <line x1="155" y1="40" x2="155" y2="300" stroke="#e0e0e0" stroke-width="0.5" stroke-dasharray="4,4"/>
  <line x1="250" y1="40" x2="250" y2="300" stroke="#e0e0e0" stroke-width="0.5" stroke-dasharray="4,4"/>
  <line x1="345" y1="40" x2="345" y2="300" stroke="#e0e0e0" stroke-width="0.5" stroke-dasharray="4,4"/>
  <!-- Series A (blue) -->
  <circle cx="80"  cy="260" r="6" fill="#4285F4" opacity="0.85"/>
  <circle cx="105" cy="230" r="6" fill="#4285F4" opacity="0.85"/>
  <circle cx="130" cy="200" r="6" fill="#4285F4" opacity="0.85"/>
  <circle cx="160" cy="175" r="6" fill="#4285F4" opacity="0.85"/>
  <circle cx="190" cy="155" r="6" fill="#4285F4" opacity="0.85"/>
  <circle cx="220" cy="135" r="6" fill="#4285F4" opacity="0.85"/>
  <circle cx="255" cy="115" r="6" fill="#4285F4" opacity="0.85"/>
  <circle cx="290" cy="100" r="6" fill="#4285F4" opacity="0.85"/>
  <circle cx="330" cy="88"  r="6" fill="#4285F4" opacity="0.85"/>
  <circle cx="375" cy="78"  r="6" fill="#4285F4" opacity="0.85"/>
  <!-- Series B (orange) -->
  <circle cx="90"  cy="285" r="6" fill="#EA4335" opacity="0.85"/>
  <circle cx="120" cy="268" r="6" fill="#EA4335" opacity="0.85"/>
  <circle cx="148" cy="252" r="6" fill="#EA4335" opacity="0.85"/>
  <circle cx="178" cy="238" r="6" fill="#EA4335" opacity="0.85"/>
  <circle cx="210" cy="220" r="6" fill="#EA4335" opacity="0.85"/>
  <circle cx="245" cy="198" r="6" fill="#EA4335" opacity="0.85"/>
  <circle cx="280" cy="175" r="6" fill="#EA4335" opacity="0.85"/>
  <circle cx="320" cy="155" r="6" fill="#EA4335" opacity="0.85"/>
  <circle cx="360" cy="138" r="6" fill="#EA4335" opacity="0.85"/>
  <circle cx="405" cy="122" r="6" fill="#EA4335" opacity="0.85"/>
  <!-- Series C (green) -->
  <circle cx="75"  cy="295" r="6" fill="#34A853" opacity="0.85"/>
  <circle cx="110" cy="282" r="6" fill="#34A853" opacity="0.85"/>
  <circle cx="145" cy="272" r="6" fill="#34A853" opacity="0.85"/>
  <circle cx="180" cy="258" r="6" fill="#34A853" opacity="0.85"/>
  <circle cx="218" cy="242" r="6" fill="#34A853" opacity="0.85"/>
  <circle cx="258" cy="228" r="6" fill="#34A853" opacity="0.85"/>
  <circle cx="298" cy="210" r="6" fill="#34A853" opacity="0.85"/>
  <circle cx="338" cy="190" r="6" fill="#34A853" opacity="0.85"/>
  <circle cx="378" cy="172" r="6" fill="#34A853" opacity="0.85"/>
  <circle cx="418" cy="155" r="6" fill="#34A853" opacity="0.85"/>
  <!-- Axis labels -->
  <text x="240" y="335" font-family="Arial" font-size="13" fill="#333333" text-anchor="middle">X Axis</text>
  <text x="18"  y="170" font-family="Arial" font-size="13" fill="#333333" text-anchor="middle" transform="rotate(-90,18,170)">Y Axis</text>
  <!-- Title -->
  <text x="240" y="22" font-family="Arial" font-size="15" fill="#111111" font-weight="bold" text-anchor="middle">Sample Scatter Plot</text>
  <!-- Tick labels -->
  <text x="60"  y="316" font-family="Arial" font-size="10" fill="#666666" text-anchor="middle">0</text>
  <text x="155" y="316" font-family="Arial" font-size="10" fill="#666666" text-anchor="middle">25</text>
  <text x="250" y="316" font-family="Arial" font-size="10" fill="#666666" text-anchor="middle">50</text>
  <text x="345" y="316" font-family="Arial" font-size="10" fill="#666666" text-anchor="middle">75</text>
  <text x="440" y="316" font-family="Arial" font-size="10" fill="#666666" text-anchor="middle">100</text>
  <text x="52" y="304" font-family="Arial" font-size="10" fill="#666666" text-anchor="end">0</text>
  <text x="52" y="224" font-family="Arial" font-size="10" fill="#666666" text-anchor="end">25</text>
  <text x="52" y="144" font-family="Arial" font-size="10" fill="#666666" text-anchor="end">50</text>
  <text x="52" y="64"  font-family="Arial" font-size="10" fill="#666666" text-anchor="end">75</text>
  <!-- Legend -->
  <circle cx="310" cy="55" r="5" fill="#4285F4"/>
  <text x="320" y="59" font-family="Arial" font-size="11" fill="#333333">Group A</text>
  <circle cx="310" cy="72" r="5" fill="#EA4335"/>
  <text x="320" y="76" font-family="Arial" font-size="11" fill="#333333">Group B</text>
  <circle cx="310" cy="89" r="5" fill="#34A853"/>
  <text x="320" y="93" font-family="Arial" font-size="11" fill="#333333">Group C</text>
</svg>`, []);

  const loadExample = useCallback(async () => {
    setLoading(true);
    setFileName("example_scatter.svg");
    try {
      const result = parseSVG(EXAMPLE_SVG);
      const p = await loadPatch(result?.chartType || "unknown");
      const initEditable = buildInitialEditable(result, p);
      const fitMetrics = measureSvgFitMetrics(result.svgText);
      const panel = {
        id: createPanelId(),
        fileName: "example_scatter.svg",
        svgText: EXAMPLE_SVG,
        parsed: result,
        patch: p,
        fitMetrics,
        previewSvg: result.svgText,
        editable: initEditable,
      };
      setPanels(prev => [...prev, panel]);
      syncEditorFromPanel(panel);
    } catch(err) { console.error(err); }
    finally { setLoading(false); }
  }, [EXAMPLE_SVG, syncEditorFromPanel]);

  return (
    <>
      <Head>
        <title>Panel Studio</title>
      </Head>

      <div style={S.root}>
        <header style={S.header}>
          <div style={S.headerInner}>
            <div style={S.logo}>
              <span style={S.logoMark}>◈</span>
              <span style={S.logoText}>Panel Studio</span>
            </div>

            {/* Undo / Redo buttons */}
            {hasPanels && (
              <div style={{ display:"flex", gap:4, marginLeft:16 }}>
                <button onClick={undo} disabled={!canUndo} title="Undo (Cmd+Z)"
                  style={{ ...S.undoBtn, opacity: canUndo ? 1 : 0.3 }}>↶</button>
                <button onClick={redo} disabled={!canRedo} title="Redo (Cmd+Shift+Z)"
                  style={{ ...S.undoBtn, opacity: canRedo ? 1 : 0.3 }}>↷</button>
              </div>
            )}

            <div style={S.headerSub}>Assemble · Restyle · Export · developed by Frida</div>
            {statusMessage && (
              <div style={{
                ...S.statusPill,
                ...(statusMessage.tone === "error" ? S.statusPillError : S.statusPillOk),
              }}>
                {statusMessage.message}
              </div>
            )}
          </div>
        </header>

        <main style={S.main}>
          {!hasPanels ? (
            <div style={S.uploadWrapper}>
              <div
                style={{...S.dropzone, ...(dragOver ? S.dropzoneActive : {})}}
                onDragOver={e => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={onDrop}
                onClick={() => fileInputRef.current?.click()}
              >
                <input ref={fileInputRef} type="file" multiple
                  style={{ display:"none" }} onChange={e => { loadFiles(e.target.files); e.target.value = ""; }} />
                <input ref={projectInputRef} type="file"
                  style={{ display:"none" }} onChange={e => { importProjectJson(e.target.files?.[0]); e.target.value = ""; }} />
                {loading
                  ? <div style={S.uploadMsg}>⟳ Parsing SVG…</div>
                  : <>
                      <div style={S.uploadIcon}>⬆</div>
                      <div style={S.uploadMsg}>Drop SVG or Project JSON here, or click to browse</div>
                      <div style={S.uploadSub}>matplotlib · ggplot2 · seaborn · plotly · .panelstudio.json</div>
                    </>}
              </div>
              <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                <div style={{ height:1, width:60, background:BORDER }} />
                <span style={{ fontSize:11, color:MUTED }}>or</span>
                <div style={{ height:1, width:60, background:BORDER }} />
              </div>
              <button onClick={loadExample} style={S.exampleBtn}>
                ✦ Try with a sample chart
              </button>
              <button onClick={() => projectInputRef.current?.click()} style={{ ...S.exampleBtn, background:"#1A1A24", border:`1.5px solid ${BORDER}`, color:TEXT }}>
                Import Project JSON
              </button>
              <div style={S.badgeRow}>
                {["line","bar","scatter","heatmap","violin","boxplot"].map(t =>
                  <span key={t} style={S.badge}>{t}</span>)}
              </div>
            </div>
          ) : (
            <div className="editor-layout" style={S.editorLayout}>
              {/* ── SIDEBAR ── */}
              <aside className="editor-sidebar" style={S.sidebar}>
                {/* File info + tabs */}
                <div style={S.sideTop}>
                  <div style={S.sectionTitle}>
                    <span style={S.chartBadge}>{patch?.label || parsed.chartType}</span>
                    <button style={S.resetBtn}
                      onClick={resetProject}>
                      New project
                    </button>
                  </div>
                  <div style={S.fileName}>{fileName}</div>

                  <input ref={fileInputRef} type="file" multiple
                    style={{ display:"none" }} onChange={e => { loadFiles(e.target.files); e.target.value = ""; }} />
                  <input ref={projectInputRef} type="file"
                    style={{ display:"none" }} onChange={e => { importProjectJson(e.target.files?.[0]); e.target.value = ""; }} />

                  <div style={S.projectRow}>
                    <input
                      value={projectName}
                      onChange={e => setProjectName(e.target.value)}
                      style={S.projectInput}
                      aria-label="Project name"
                    />
                    <div style={S.projectActions}>
                      <button onClick={() => projectInputRef.current?.click()} style={S.addPanelBtn}>
                        Import project
                      </button>
                      <button onClick={() => fileInputRef.current?.click()} style={S.addPanelBtn}>
                        Add SVG
                      </button>
                      <button onClick={loadExample} style={S.addPanelBtn}>
                        Sample
                      </button>
                    </div>
                  </div>

                  <div style={S.panelStrip}>
                    {panels.map((panel, index) => (
                      <div key={panel.id}
                        style={{ ...S.panelItem, ...(panel.id === activePanelId ? S.panelItemActive : {}) }}
                        onClick={() => selectPanel(panel.id)}
                      >
                        <span style={S.panelLabel}>
                          {resolvePanelLabel(panel, index, { format: layoutSettings.labelFormat }) || "—"}
                        </span>
                        <span style={S.panelName}>{panel.fileName}</span>
                        <button
                          title="Move panel left"
                          disabled={index === 0}
                          onClick={e => { e.stopPropagation(); movePanel(panel.id, -1); }}
                          style={S.panelIconBtn}
                        >
                          ↑
                        </button>
                        <button
                          title="Move panel right"
                          disabled={index === panels.length - 1}
                          onClick={e => { e.stopPropagation(); movePanel(panel.id, 1); }}
                          style={S.panelIconBtn}
                        >
                          ↓
                        </button>
                        <button
                          title="Delete panel"
                          onClick={e => { e.stopPropagation(); deletePanel(panel.id); }}
                          style={S.panelIconBtn}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>

                  <div style={S.layoutControls}>
                    <div style={S.sectionTitle}>
                      <div style={{ ...S.sectionLabel, marginBottom:0 }}>LAYOUT</div>
                      <button onClick={resetLayoutWorkspace} style={S.resetBtn}>
                        Reset layout
                      </button>
                    </div>
                    <label style={S.miniField}>
                      <span style={S.rowLabel}>Mode</span>
                      <select value={layoutSettings.mode}
                        onChange={e => changeLayoutMode(e.target.value)}
                        style={S.selectInput}>
                        <option value="auto">Auto wrap</option>
                        <option value="grid">Grid</option>
                        <option value="row">Force row</option>
                        <option value="column">Force column</option>
                        <option value="manual">Manual</option>
                      </select>
                    </label>
                    <button onClick={freezeAutoLayoutToManual} style={{ ...S.applyBtn, width:"100%", marginBottom:8 }}>
                      Freeze to manual layout
                    </button>
                    <label style={{ ...S.miniField, marginTop:6, marginBottom:8 }}>
                      <span style={S.rowLabel}>Row alignment</span>
                      <select value={layoutSettings.alignMode}
                        onChange={e => updateLayoutSetting("alignMode", e.target.value)}
                        style={S.selectInput}>
                        <option value="top">Top</option>
                        <option value="center">Center</option>
                        <option value="bottom">Bottom</option>
                      </select>
                    </label>
                    <div style={S.controlGrid}>
                      <label style={S.miniField}>
                        <span style={S.rowLabel}>Columns</span>
                        <input type="number" min={1} max={6} value={layoutSettings.columns}
                          onChange={e => updateLayoutSetting("columns", Math.max(1, Math.min(6, parseInt(e.target.value, 10) || 1)))}
                          style={S.numInput} />
                      </label>
                      <label style={S.miniField}>
                        <span style={S.rowLabel}>Gap</span>
                        <input type="number" min={0} max={120} value={layoutSettings.gap}
                          onChange={e => updateLayoutSetting("gap", Math.max(0, parseInt(e.target.value, 10) || 0))}
                          style={S.numInput} />
                      </label>
                      <label style={S.miniField}>
                        <span style={S.rowLabel}>Margin</span>
                        <input type="number" min={0} max={160} value={layoutSettings.padding}
                          onChange={e => updateLayoutSetting("padding", Math.max(0, parseInt(e.target.value, 10) || 0))}
                          style={S.numInput} />
                      </label>
                      <label style={S.miniField}>
                        <span style={S.rowLabel}>Label size</span>
                        <input type="number" min={8} max={48} value={layoutSettings.labelFontSize}
                          onChange={e => updateLayoutSetting("labelFontSize", Math.max(8, parseInt(e.target.value, 10) || 8))}
                          style={S.numInput} />
                      </label>
                      <label style={S.miniField}>
                        <span style={S.rowLabel}>Cell W</span>
                        <input type="number" min={160} max={1200} value={layoutSettings.cellWidth}
                          onChange={e => updateLayoutSetting("cellWidth", Math.max(160, parseInt(e.target.value, 10) || 160))}
                          style={S.numInput} />
                      </label>
                      <label style={S.miniField}>
                        <span style={S.rowLabel}>Cell H</span>
                        <input type="number" min={120} max={1000} value={layoutSettings.cellHeight}
                          onChange={e => updateLayoutSetting("cellHeight", Math.max(120, parseInt(e.target.value, 10) || 120))}
                          style={S.numInput} />
                      </label>
                      <label style={S.miniField}>
                        <span style={S.rowLabel}>Canvas W</span>
                        <input type="number" min={300} max={4000} value={layoutSettings.canvasWidth}
                          onChange={e => updateLayoutSetting("canvasWidth", Math.max(300, parseInt(e.target.value, 10) || 300))}
                          style={S.numInput} />
                      </label>
                      <label style={S.miniField}>
                        <span style={S.rowLabel}>Canvas H</span>
                        <input type="number" min={240} max={4000} value={layoutSettings.canvasHeight}
                          onChange={e => updateLayoutSetting("canvasHeight", Math.max(240, parseInt(e.target.value, 10) || 240))}
                          style={S.numInput} />
                      </label>
                    </div>
                    <label style={S.miniField}>
                      <span style={S.rowLabel}>Label format</span>
                      <select value={layoutSettings.labelFormat}
                        onChange={e => updateLayoutSetting("labelFormat", e.target.value)}
                        style={S.selectInput}>
                        <option value="letter-dot">A.</option>
                        <option value="letter">A</option>
                        <option value="number-dot">1.</option>
                        <option value="number">1</option>
                        <option value="hidden">Hide all</option>
                      </select>
                    </label>
                    <div style={S.controlGrid}>
                      <label style={S.miniField}>
                        <span style={S.rowLabel}>Label position</span>
                        <select value={layoutSettings.labelPosition}
                          onChange={e => updateLayoutSetting("labelPosition", e.target.value)}
                          style={S.selectInput}>
                          <option value="top">Above</option>
                          <option value="left">Left</option>
                          <option value="right">Right</option>
                          <option value="bottom">Below</option>
                        </select>
                      </label>
                      <label style={S.miniField}>
                        <span style={S.rowLabel}>Label distance</span>
                        <input type="number" min={0} max={80} value={layoutSettings.labelDistance}
                          onChange={e => updateLayoutSetting("labelDistance", Math.max(0, parseInt(e.target.value, 10) || 0))}
                          style={S.numInput} />
                      </label>
                    </div>
                    <div style={S.gridOptions}>
                      <label style={S.checkboxRow}>
                        <input type="checkbox" checked={layoutSettings.showGrid}
                          onChange={e => updateLayoutSetting("showGrid", e.target.checked)} />
                        <span>Show grid</span>
                      </label>
                      <label style={S.checkboxRow}>
                        <input type="checkbox" checked={layoutSettings.snapToGrid}
                          onChange={e => updateLayoutSetting("snapToGrid", e.target.checked)} />
                        <span>Snap</span>
                      </label>
                      <label style={S.checkboxRow}>
                        <input type="checkbox" checked={layoutSettings.lockAspectRatio}
                          onChange={e => updateLayoutSetting("lockAspectRatio", e.target.checked)} />
                        <span>Lock ratio</span>
                      </label>
                      <label style={S.miniField}>
                        <span style={S.rowLabel}>Grid</span>
                        <input type="number" min={10} max={80} value={layoutSettings.gridSize}
                          onChange={e => updateLayoutSetting("gridSize", Math.max(10, parseInt(e.target.value, 10) || 10))}
                          style={S.numInput} />
                      </label>
                    </div>
                    {activePanel && (
                      <div style={S.activeLabelBox}>
                        <label style={S.checkboxRow}>
                          <input type="checkbox" checked={Boolean(activePanel.labelHidden)}
                            onChange={e => updatePanel(activePanel.id, { labelHidden: e.target.checked })} />
                          <span>Hide active label</span>
                        </label>
                        <input
                          value={activePanel.customLabel || ""}
                          onChange={e => updatePanel(activePanel.id, { customLabel: e.target.value })}
                          placeholder="Custom active label"
                          style={S.projectInput}
                        />
                      </div>
                    )}
                    {activePanel && layoutSettings.mode === "manual" && (
                      <div style={S.manualFrameBox}>
                        <div style={S.sectionTitle}>
                          <div style={{ ...S.sectionLabel, marginBottom:0 }}>SELECTED FRAME</div>
                          <button onClick={resetActiveFrame} style={S.resetBtn}>
                            Reset frame
                          </button>
                        </div>
                        <div style={S.controlGrid}>
                          {[
                            ["x", "X", 0, 4000],
                            ["y", "Y", 0, 4000],
                            ["width", "W", 40, 4000],
                            ["height", "H", 40, 4000],
                          ].map(([key, label, min, max]) => (
                            <label key={key} style={S.miniField}>
                              <span style={S.rowLabel}>{label}</span>
                              <input type="number" min={min} max={max}
                                value={Math.round(activePanel.manualFrame?.[key] ?? (key === "width" ? layoutSettings.cellWidth : key === "height" ? layoutSettings.cellHeight : layoutSettings.padding))}
                                onChange={e => updateManualFrame(activePanel.id, { [key]: Math.max(min, parseInt(e.target.value, 10) || min) })}
                                style={S.numInput} />
                            </label>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                </div>
              </aside>

              {/* ── CANVAS ── */}
              <div className="preview-pane" style={S.previewPane} ref={previewRef}>
                <div data-preview-frame="true" style={{ position:"relative", width:"100%", height:"100%" }}>
                  <div style={S.canvasToolbar}>
                    <span>{layoutMeta.totalWidth || 0} × {layoutMeta.totalHeight || 0}</span>
                    <button onClick={() => setZoomLevel(prev => Math.max(0.25, +(prev - 0.1).toFixed(2)))} style={S.zoomFitBtn}>−</button>
                    <span>{Math.round(zoomLevel * 100)}%</span>
                    <button onClick={() => setZoomLevel(prev => Math.min(4, +(prev + 0.1).toFixed(2)))} style={S.zoomFitBtn}>+</button>
                    <button onClick={() => setZoomLevel(1)} style={S.zoomFitBtn}>Fit</button>
                  </div>

                  <div style={{ ...S.canvasScaleWrap, transform: `scale(${zoomLevel})`, transformOrigin: "top left" }}>
                    <div data-preview="true"
                      style={S.previewInner}
                      onMouseDown={handleCanvasMouseDown}
                      onClick={handleCanvasClick}
                      dangerouslySetInnerHTML={{ __html: canvasSvg }}
                    />
                    {layoutSettings.mode === "manual" && snapGuides.length > 0 && (
                      <svg
                        data-snap-guides="true"
                        width={layoutMeta.totalWidth || 0}
                        height={layoutMeta.totalHeight || 0}
                        viewBox={`0 0 ${layoutMeta.totalWidth || 0} ${layoutMeta.totalHeight || 0}`}
                        style={S.snapGuideSvg}
                      >
                        {snapGuides.map((guide, index) => guide.orientation === "vertical" ? (
                          <line key={`${guide.orientation}-${guide.x}-${index}`} x1={guide.x} y1="0" x2={guide.x} y2={layoutMeta.totalHeight || 0} style={S.snapGuideLine} />
                        ) : (
                          <line key={`${guide.orientation}-${guide.y}-${index}`} x1="0" y1={guide.y} x2={layoutMeta.totalWidth || 0} y2={guide.y} style={S.snapGuideLine} />
                        ))}
                      </svg>
                    )}
                  </div>
                  {layoutSettings.showGrid && (
                    <div
                      data-layout-grid="true"
                      style={{
                        ...S.gridOverlay,
                        backgroundSize:`${layoutSettings.gridSize}px ${layoutSettings.gridSize}px`,
                      }}
                    />
                  )}
                  {selectedTextId && parsed?.textNodes?.length > 0 && paletteScope === "selected" && (
                    <PreviewOverlay
                      previewRef={previewRef}
                      textNodes={parsed.textNodes}
                      textEdits={textEdits}
                      selectedTextId={selectedTextId}
                      selectedPanelId={activePanelId}
                      onTextEditMulti={onTextEditMulti}
                      previewSvg={canvasSvg}
                    />
                  )}
                </div>
              </div>

              {/* ── INSPECTOR ── */}
              <aside className="editor-inspector" style={S.inspector}>
                <div style={S.sideTop}>
                  <div style={S.sectionTitle}>
                    <div style={{ ...S.sectionLabel, marginBottom:0 }}>INSPECTOR SCOPE</div>
                    <button onClick={resetThemeScope} style={S.resetBtn}>
                      Reset theme
                    </button>
                  </div>
                  <div style={S.scopeToggle}>
                    <button style={{ ...S.scopeBtn, ...(paletteScope === "global" ? S.scopeBtnActive : {}) }}
                      onClick={() => { setPaletteScope("global"); setSelectedTextId(null); }}>
                      Global
                    </button>
                    <button style={{ ...S.scopeBtn, ...(paletteScope === "selected" ? S.scopeBtnActive : {}) }}
                      onClick={() => setPaletteScope("selected")}>
                      Selected panel
                    </button>
                  </div>
                  <div style={S.scopeHint}>
                    {paletteScope === "selected" && activePanel
                      ? `Editing ${resolvePanelLabel(activePanel, activePanelIndex, { format: layoutSettings.labelFormat }) || activePanel.fileName}`
                      : "Editing all panels where the control supports global scope"}
                  </div>
                  <div style={S.tabs}>
                    {[["colors","Colors"],["text","Text"],["themes","Themes"],["export","Export"]].map(([id, label]) => (
                      <button key={id} style={{...S.tab, ...(activeTab===id ? S.tabActive : {})}}
                        onClick={() => setActiveTab(id)}>{label}</button>
                    ))}
                  </div>
                </div>

                {activeTab === "colors" && (
                  <>
                    <div style={S.sideSection}>
                      <div style={S.sectionLabel}>PALETTE PRESETS</div>
                      {lastPalettePreset && (
                        <div style={S.currentPreset}>
                          Current: {lastPalettePreset.label}
                          {lastPalettePreset.scope ? ` · ${lastPalettePreset.scope}` : ""}
                        </div>
                      )}
                      {PRESET_CATEGORIES.map(cat => (
                        <div key={cat.label} style={S.presetCategory}>
                          <div
                            style={S.presetCategoryHeader}
                            onClick={() => setExpandedPresetCat(expandedPresetCat === cat.label ? null : cat.label)}
                          >
                            <div style={{ minWidth:0 }}>
                              <div style={{ fontSize:10, color: expandedPresetCat === cat.label ? TEXT : MUTED, fontWeight:600 }}>
                                {cat.label}
                              </div>
                              {cat.description && <div style={S.presetCategoryDesc}>{cat.description}</div>}
                            </div>
                            <span style={S.presetCategoryCount}>
                              {cat.palettes.length} {expandedPresetCat === cat.label ? "▲" : "▼"}
                            </span>
                          </div>
                          {expandedPresetCat === cat.label && (
                            <div style={S.presetRow}>
                              {cat.palettes.map(p => (
                                <button key={p.label} style={S.presetBtn} onClick={() => applyPreset(p)}>
                                  <div style={S.presetSwatches}>
                                    {p.colors.slice(0,8).map((c,i) =>
                                      <div key={i} style={{...S.presetSwatch, background:c}} />)}
                                  </div>
                                  <div style={S.presetTextBlock}>
                                    <div style={S.presetTitleRow}>
                                      <span style={S.presetLabel}>{p.label}</span>
                                      {p.type && <span style={S.presetType}>{p.type}</span>}
                                    </div>
                                    {p.note && <span style={S.presetNote}>{p.note}</span>}
                                  </div>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                    <div style={S.sideSection}>
                      <div style={S.sectionLabel}>COLORS</div>
                      <ColorMapper colorGroups={parsed.colorGroups} colorMap={colorMap} onChange={onColorChange} scope={paletteScope} />
                    </div>
                    {patch?.controls?.length > 0 && (
                      <div style={S.sideSection}>
                        <div style={S.sectionLabel}>STYLE CONTROLS</div>
                        <ControlPanel controls={patch.controls} values={controls} onChange={onControlChange} />
                      </div>
                    )}
                  </>
                )}

                {activeTab === "text" && (
                  <>
                    <div style={S.sideSection}>
                      <div style={S.sectionLabel}>VISUAL TEXT NORMALIZE</div>
                      <div style={S.visualTextRow}>
                        <label style={S.miniField}>
                          <span style={S.rowLabel}>Final visual size</span>
                          <input type="number" min={4} max={36} step={0.5}
                            value={visualTextSize}
                            onChange={e => setVisualTextSize(Math.max(4, parseFloat(e.target.value) || 4))}
                            style={S.numInput} />
                        </label>
                        <button onClick={normalizeVisualTextSize} style={S.applyBtn}>
                          Apply all
                        </button>
                      </div>
                      <div style={S.scopeHint}>
                        Uses each panel scale in the current layout, so text stays editable while matching final visual size.
                      </div>
                    </div>
                    <TextEditor
                      textNodes={parsed.textNodes}
                      gradientStops={parsed.gradientStops}
                      textEdits={textEdits}
                      globalFont={globalFont}
                      globalFontSize={globalFontSize}
                      selectedTextId={selectedTextId}
                      canvasPadding={canvasPadding}
                      canvasPaddingColor={canvasPaddingColor}
                      onTextEdit={onTextEdit}
                      onBatchTextEdit={onBatchTextEdit}
                      onGlobalFont={onGlobalFont}
                      onGlobalFontSize={onGlobalFontSize}
                      onGradientChange={onGradientChange}
                      onSelectText={setSelectedTextId}
                      onCanvasPadding={onCanvasPadding}
                      onCanvasPaddingColor={onCanvasPaddingColor}
                    />
                  </>
                )}

                {activeTab === "themes" && (
                  <ThemeManager
                    editable={editable}
                    currentColors={colorMap}
                    onLoadTheme={onLoadTheme}
                  />
                )}

                {activeTab === "export" && (
                  <div style={S.sideSection}>
                    <ExportBar
                      svgText={exportSvg}
                      fileName={exportName}
                      onDownloadProject={downloadProjectJson}
                      canDownloadProject={hasPanels}
                      exportIsClean={Boolean(exportDiagnostics.isClean)}
                      exportDiagnostics={exportDiagnostics}
                    />
                  </div>
                )}
              </aside>
            </div>
          )}
        </main>
      </div>
    </>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const ACCENT  = "#6C63FF";
const BG      = "#0E0E12";
const SURFACE = "#16161D";
const BORDER  = "#2A2A36";
const TEXT    = "#E8E8F0";
const MUTED   = "#888899";
const MONO    = "'DM Mono', monospace";
const DISPLAY = "'Syne', sans-serif";

const S = {
  root:        { minHeight:"100vh", background:BG, color:TEXT, fontFamily:MONO, display:"flex", flexDirection:"column" },
  header:      { borderBottom:`1px solid ${BORDER}`, background:`linear-gradient(135deg,#0E0E12,#16161D)`, padding:"16px 28px" },
  headerInner: { maxWidth:1680, margin:"0 auto", display:"flex", alignItems:"center", gap:20 },
  logo:        { display:"flex", alignItems:"center", gap:10 },
  logoMark:    { fontSize:22, color:ACCENT },
  logoText:    { fontFamily:DISPLAY, fontSize:20, fontWeight:800, letterSpacing:"-0.03em", color:TEXT },
  headerSub:   { fontSize:11, color:MUTED, marginLeft:"auto" },
  statusPill:  { maxWidth:320, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap",
                 fontSize:10, padding:"4px 9px", borderRadius:999, border:`1px solid ${BORDER}`,
                 background:"#111119", flexShrink:1 },
  statusPillOk:{ color:ACCENT, border:`1px solid ${ACCENT}55`, background:`${ACCENT}16` },
  statusPillError:{ color:"#ff8a9a", border:"1px solid #ff8a9a66", background:"#32141d" },
  main:        { flex:1, padding:"20px 28px", maxWidth:1680, margin:"0 auto", width:"100%" },

  undoBtn:     { fontSize:16, background:"none", border:`1px solid ${BORDER}`, color:TEXT,
                 borderRadius:6, padding:"2px 8px", cursor:"pointer", fontFamily:MONO, lineHeight:1 },

  uploadWrapper: { display:"flex", flexDirection:"column", alignItems:"center", paddingTop:80, gap:24 },
  dropzone:    { width:"100%", maxWidth:580, border:`2px dashed ${BORDER}`, borderRadius:18,
                 padding:"64px 36px", display:"flex", flexDirection:"column", alignItems:"center",
                 gap:12, cursor:"pointer", transition:"all 0.2s", background:SURFACE },
  dropzoneActive: { border:`2px dashed ${ACCENT}`, background:"#1a1a28", transform:"scale(1.01)" },
  uploadIcon:  { fontSize:32, opacity:0.4 },
  uploadMsg:   { fontSize:15, color:TEXT, textAlign:"center" },
  uploadSub:   { fontSize:11, color:MUTED, textAlign:"center" },
  badgeRow:    { display:"flex", gap:7, flexWrap:"wrap", justifyContent:"center" },
  badge:       { padding:"3px 11px", borderRadius:20, background:"#1e1e2a", border:`1px solid ${BORDER}`, fontSize:11, color:MUTED },
  exampleBtn:  { padding:"10px 28px", borderRadius:12, background:`${ACCENT}18`, border:`1.5px solid ${ACCENT}55`, color:ACCENT, fontSize:13, fontFamily:MONO, cursor:"pointer", transition:"all 0.2s", letterSpacing:"0.02em" },

  editorLayout: { display:"grid", gridTemplateColumns:"minmax(236px,292px) minmax(320px,1fr) minmax(276px,336px)", gap:16, alignItems:"start", height:"calc(100vh - 110px)" },
  sidebar:      { background:SURFACE, borderRadius:8, border:`1px solid ${BORDER}`, overflowY:"auto", height:"100%", display:"flex", flexDirection:"column" },
  inspector:    { background:SURFACE, borderRadius:8, border:`1px solid ${BORDER}`, overflowY:"auto", height:"100%", display:"flex", flexDirection:"column" },
  sideTop:      { padding:"14px 16px", borderBottom:`1px solid ${BORDER}` },
  sideSection:  { padding:"14px 16px", borderBottom:`1px solid ${BORDER}` },
  sectionTitle: { display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:5 },
  sectionLabel: { fontSize:10, fontWeight:500, letterSpacing:"0.12em", color:MUTED, marginBottom:8 },
  chartBadge:   { fontSize:11, padding:"2px 9px", background:`${ACCENT}22`, color:ACCENT, borderRadius:20, border:`1px solid ${ACCENT}44`, fontFamily:DISPLAY, fontWeight:700 },
  resetBtn:     { fontSize:11, background:"none", border:`1px solid ${BORDER}`, color:MUTED, borderRadius:7, padding:"2px 9px", cursor:"pointer" },
  fileName:     { fontSize:10, color:MUTED, wordBreak:"break-all", marginBottom:10 },
  projectRow:   { display:"flex", flexDirection:"column", gap:7, marginBottom:10 },
  projectActions:{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:6 },
  projectInput: { width:"100%", minWidth:0, padding:"6px 8px", borderRadius:6, border:`1px solid ${BORDER}`,
                  background:"#101018", color:TEXT, fontFamily:MONO, fontSize:11 },
  addPanelBtn:  { minWidth:0, padding:"6px 7px", borderRadius:6, border:`1px solid ${ACCENT}55`,
                  background:`${ACCENT}18`, color:ACCENT, fontFamily:MONO, fontSize:10, cursor:"pointer" },
  panelStrip:   { display:"flex", flexDirection:"column", gap:5, marginBottom:10 },
  panelItem:    { display:"grid", gridTemplateColumns:"24px minmax(0,1fr) 22px 22px 22px", alignItems:"center",
                  gap:4, padding:"5px 6px", border:`1px solid ${BORDER}`, borderRadius:7,
                  background:"#111119", cursor:"pointer" },
  panelItemActive: { border:`1px solid ${ACCENT}66`, background:`${ACCENT}16` },
  panelLabel:   { color:ACCENT, fontWeight:700, fontSize:11 },
  panelName:    { color:MUTED, fontSize:10, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" },
  panelIconBtn: { width:22, height:22, borderRadius:5, border:`1px solid ${BORDER}`, background:"none",
                  color:MUTED, fontSize:12, lineHeight:1, cursor:"pointer" },
  viewToggle:   { display:"grid", gridTemplateColumns:"1fr 1fr", gap:4, marginBottom:10 },
  viewToggleBtn:{ padding:"6px 0", borderRadius:7, border:`1px solid ${BORDER}`, background:"none",
                  color:MUTED, fontFamily:MONO, fontSize:10, cursor:"pointer" },
  viewToggleBtnActive: { border:`1px solid ${ACCENT}66`, background:`${ACCENT}22`, color:ACCENT },
  layoutControls: { borderTop:`1px solid ${BORDER}`, paddingTop:10 },
  controlGrid:  { display:"grid", gridTemplateColumns:"1fr 1fr", gap:6, marginBottom:8 },
  miniField:    { display:"flex", flexDirection:"column", gap:4, minWidth:0 },
  rowLabel:     { fontSize:9, color:MUTED },
  numInput:     { width:"100%", minWidth:0, padding:"5px 6px", borderRadius:6, border:`1px solid ${BORDER}`,
                  background:"#101018", color:TEXT, fontFamily:MONO, fontSize:10 },
  selectInput:  { width:"100%", padding:"6px 7px", borderRadius:6, border:`1px solid ${BORDER}`,
                  background:"#101018", color:TEXT, fontFamily:MONO, fontSize:10 },
  activeLabelBox: { display:"flex", flexDirection:"column", gap:6, marginTop:8 },
  checkboxRow:  { display:"flex", alignItems:"center", gap:6, color:MUTED, fontSize:10 },
  gridOptions:  { display:"grid", gridTemplateColumns:"1fr 1fr 1fr 74px", gap:8, alignItems:"end", marginTop:8 },
  manualFrameBox:{ borderTop:`1px solid ${BORDER}`, marginTop:10, paddingTop:10 },
  visualTextRow:{ display:"grid", gridTemplateColumns:"1fr 92px", gap:8, alignItems:"end", marginBottom:8 },
  applyBtn:     { height:30, padding:"0 10px", borderRadius:6, border:`1px solid ${ACCENT}55`,
                  background:`${ACCENT}18`, color:ACCENT, fontFamily:MONO, fontSize:10, cursor:"pointer" },
  scopeToggle:  { display:"grid", gridTemplateColumns:"1fr 1fr", gap:4, marginBottom:10 },
  scopeBtn:     { padding:"6px 0", borderRadius:7, border:`1px solid ${BORDER}`, background:"none",
                  color:MUTED, fontFamily:MONO, fontSize:10, cursor:"pointer" },
  scopeBtnActive: { border:`1px solid ${ACCENT}66`, background:`${ACCENT}22`, color:ACCENT },
  scopeHint:    { minHeight:28, fontSize:10, color:MUTED, lineHeight:1.4, marginBottom:8 },

  tabs:        { display:"flex", gap:4, marginTop:8 },
  tab:         { flex:1, padding:"6px 0", background:"none", border:`1px solid ${BORDER}`, borderRadius:8, color:MUTED, fontSize:10, cursor:"pointer", fontFamily:MONO, transition:"all 0.15s" },
  tabActive:   { background:`${ACCENT}22`, border:`1px solid ${ACCENT}66`, color:ACCENT },

  presetCategory:{ marginBottom:4, borderBottom:`1px solid ${BORDER}66`, paddingBottom:2 },
  currentPreset: { margin:"-2px 0 8px", padding:"5px 7px", borderRadius:6, border:`1px solid ${ACCENT}33`,
                  background:`${ACCENT}10`, color:MUTED, fontSize:9, lineHeight:1.35 },
  presetCategoryHeader:{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:8,
                  padding:"6px 0", cursor:"pointer", userSelect:"none" },
  presetCategoryDesc:{ marginTop:2, fontSize:9, color:MUTED, lineHeight:1.35 },
  presetCategoryCount:{ flexShrink:0, fontSize:9, color:MUTED },
  presetRow:     { display:"flex", flexDirection:"column", gap:6, paddingBottom:6 },
  presetBtn:     { display:"grid", gridTemplateColumns:"62px minmax(0,1fr)", alignItems:"center", gap:9,
                  background:"#111119", border:`1px solid ${BORDER}`, borderRadius:7, padding:"7px 8px",
                  cursor:"pointer", color:TEXT, textAlign:"left" },
  presetSwatches:{ display:"grid", gridTemplateColumns:"repeat(4, 1fr)", gap:3 },
  presetSwatch:  { width:"100%", height:12, borderRadius:3 },
  presetTextBlock:{ minWidth:0, display:"flex", flexDirection:"column", gap:3 },
  presetTitleRow:{ display:"flex", alignItems:"center", gap:6, minWidth:0 },
  presetLabel:   { fontSize:11, color:TEXT, fontFamily:MONO, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" },
  presetType:    { flexShrink:0, padding:"1px 5px", borderRadius:999, border:`1px solid ${ACCENT}44`,
                  color:ACCENT, background:`${ACCENT}14`, fontSize:8, lineHeight:1.4, textTransform:"uppercase" },
  presetNote:    { fontSize:9, color:MUTED, lineHeight:1.35 },

  previewPane:  { background:"#101018", borderRadius:8, border:`1px solid ${BORDER}`, height:"calc(100vh - 110px)", overflow:"auto", padding:28, position:"relative" },
  canvasScaleWrap:{ position:"relative", display:"inline-block", minWidth:1, minHeight:1, transition:"transform 0.15s ease" },
  previewInner: { display:"inline-block", minWidth:1, minHeight:1, boxShadow:"0 18px 70px rgba(0,0,0,0.32)" },
  snapGuideSvg:{ position:"absolute", inset:0, pointerEvents:"none", zIndex:8, overflow:"visible" },
  snapGuideLine:{ stroke:ACCENT, strokeWidth:1.5, strokeDasharray:"7 5", vectorEffect:"non-scaling-stroke" },
  gridOverlay:  { position:"absolute", inset:0, pointerEvents:"none", zIndex:6,
                  backgroundImage:"linear-gradient(rgba(108,99,255,0.24) 1px, transparent 1px), linear-gradient(90deg, rgba(108,99,255,0.24) 1px, transparent 1px)" },

  compareBtn: {
    position:"absolute", top:10, left:10, zIndex:10,
    fontSize:10, padding:"4px 10px", borderRadius:6, cursor:"pointer",
    fontFamily:MONO, border:`1px solid ${BORDER}`, background:`${SURFACE}cc`,
    color:MUTED, userSelect:"none",
  },
  zoomIndicator: {
    position:"absolute", bottom:10, right:10, zIndex:10,
    display:"flex", alignItems:"center", gap:6,
    fontSize:10, color:MUTED, fontFamily:MONO,
    background:`${SURFACE}cc`, padding:"4px 10px", borderRadius:6,
    border:`1px solid ${BORDER}`,
  },
  zoomFitBtn: {
    fontSize:9, padding:"2px 6px", borderRadius:4, cursor:"pointer",
    fontFamily:MONO, border:`1px solid ${BORDER}`, background:"none",
    color:ACCENT,
  },
  canvasToolbar: {
    position:"sticky", top:0, left:0, zIndex:12, width:"max-content",
    display:"flex", alignItems:"center", gap:6, marginBottom:12,
    fontSize:10, color:MUTED, fontFamily:MONO,
    background:`${SURFACE}ee`, padding:"5px 8px", borderRadius:6,
    border:`1px solid ${BORDER}`,
  },
};
