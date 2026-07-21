// pages/index.js
import { useState, useCallback, useEffect, useMemo, useRef } from "react";
import Head from "next/head";
import { parseSVG, applyTheme } from "../lib/svgParser";
import { loadPatch } from "../lib/patches";
import { composePanelSvg, createPanelId, labelForIndex } from "../lib/panelProject";
import useUndoRedo from "../lib/useUndoRedo";
import ControlPanel from "../components/ControlPanel";
import ColorMapper  from "../components/ColorMapper";
import ExportBar    from "../components/ExportBar";
import TextEditor   from "../components/TextEditor";
import PreviewOverlay from "../components/PreviewOverlay";
import ThemeManager from "../components/ThemeManager";
import { PRESET_CATEGORIES } from "../lib/colorPresets";

const INITIAL_EDITABLE = {
  colorMap: {},
  controls: {},
  textEdits: {},
  globalFont: "",
  globalFontSize: 1,
  gradientEdits: {},
  canvasPadding: { top: 0, bottom: 0, left: 0, right: 0 },
  canvasPaddingColor: "#ffffff",
};

const NEUTRAL = new Set(['#ffffff', '#000000']);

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
  };
}

export default function Home() {
  const [projectName, setProjectName] = useState("Untitled Figure");
  const [panels,      setPanels]      = useState([]);
  const [activePanelId, setActivePanelId] = useState(null);
  const [viewMode,    setViewMode]    = useState("panel"); // panel | layout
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
  const [showOriginal, setShowOriginal] = useState(false);
  const fileInputRef = useRef();
  const previewRef = useRef();

  // ── Undo/redo managed editable state ──────────────────────────────────────
  const {
    state: editable,
    setState: setEditable,
    undo, redo, canUndo, canRedo,
    resetHistory,
  } = useUndoRedo(INITIAL_EDITABLE);

  const { colorMap, controls, textEdits, globalFont, globalFontSize, gradientEdits, canvasPadding, canvasPaddingColor } = editable;
  const hasPanels = panels.length > 0;
  const composedSvg = useMemo(() => {
    const syncedPanels = panels.map(panel => (
      panel.id === activePanelId
        ? { ...panel, previewSvg: previewSvg || panel.previewSvg, svgText: svgText || panel.svgText }
        : panel
    ));
    return composePanelSvg(syncedPanels);
  }, [activePanelId, panels, previewSvg, svgText]);

  const displaySvg = viewMode === "layout" && composedSvg
    ? composedSvg
    : showOriginal
      ? (parsed?.svgText || "")
      : (previewSvg || "");

  const exportSvg = viewMode === "layout" && composedSvg ? composedSvg : previewSvg;
  const exportName = viewMode === "layout" ? `${projectName}.svg` : fileName;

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
  }, [parsed]);

  // ── Load file ───────────────────────────────────────────────────────────────
  const loadFile = useCallback(async (file) => {
    if (!file || !file.name.endsWith(".svg")) {
      alert("Please upload an SVG file.");
      return;
    }
    setFileName(file.name);
    setLoading(true);
    try {
      const text = await file.text();
      const result = parseSVG(text);
      const p = await loadPatch(result?.chartType || "unknown");
      const initEditable = buildInitialEditable(result, p);
      const panel = {
        id: createPanelId(),
        label: labelForIndex(panels.length),
        fileName: file.name,
        svgText: text,
        parsed: result,
        patch: p,
        previewSvg: result.svgText,
        editable: initEditable,
      };

      setPanels(prev => [...prev, panel]);
      syncEditorFromPanel(panel);
      setViewMode("panel");
    } catch (err) {
      console.error(err);
      alert("Error loading SVG: " + err.message);
    } finally {
      setLoading(false);
    }
  }, [panels.length, syncEditorFromPanel]);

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
    setViewMode("panel");
    resetHistory(INITIAL_EDITABLE);
  }, [resetHistory]);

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
    const file = e.dataTransfer.files[0];
    if (file) loadFile(file);
  }, [loadFile]);

  const onColorChange = useCallback((old, nw) =>
    setEditable(prev => ({ ...prev, colorMap: { ...prev.colorMap, [old]: nw } })), [setEditable]);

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

  // ── Color palette presets ─────────────────────────────────────────────────
  // ── Preview click-to-select text ────────────────────────────────────────────
  const handlePreviewClick = useCallback((e) => {
    if (!parsed?.textNodes?.length) return;
    // Walk up from click target to find a <text> element
    let el = e.target;
    while (el && el.tagName !== 'text' && el.tagName !== 'TEXT') {
      if (el === e.currentTarget) { setSelectedTextId(null); return; }
      el = el.parentElement;
    }
    if (!el || (el.tagName !== 'text' && el.tagName !== 'TEXT')) { setSelectedTextId(null); return; }

    // Get the text content from the clicked element
    const clickedText = el.textContent.trim();
    if (!clickedText) return;

    // Find matching text node — try exact match first, then substring
    let match = parsed.textNodes.find(n => n.content === clickedText);
    if (!match) {
      match = parsed.textNodes.find(n =>
        clickedText.includes(n.content) || n.content.includes(clickedText)
      );
    }
    if (match) {
      setSelectedTextId(match.id);
      setActiveTab("text");
    }
  }, [parsed]);

  // Add hover cursor style for text elements in preview
  useEffect(() => {
    const container = previewRef.current;
    if (!container || !parsed?.textNodes?.length) return;
    const svgEl = container.querySelector('svg');
    if (!svgEl) return;
    const textEls = svgEl.querySelectorAll('text');
    textEls.forEach(el => { el.style.cursor = 'pointer'; });
    return () => { textEls.forEach(el => { el.style.cursor = ''; }); };
  }, [previewSvg, parsed]);

  const [expandedPresetCat, setExpandedPresetCat] = useState("Journals");
  const applyPreset = useCallback((preset) => {
    setEditable(prev => {
      const newMap = {};
      let ci = 0;
      Object.keys(prev.colorMap).forEach(k => {
        if (NEUTRAL.has(k)) { newMap[k] = k; }              // keep neutral as-is
        else { newMap[k] = preset.colors[ci++ % preset.colors.length]; }
      });
      return { ...prev, colorMap: newMap };
    });
  }, [setEditable]);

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
      const panel = {
        id: createPanelId(),
        label: labelForIndex(panels.length),
        fileName: "example_scatter.svg",
        svgText: EXAMPLE_SVG,
        parsed: result,
        patch: p,
        previewSvg: result.svgText,
        editable: initEditable,
      };
      setPanels(prev => [...prev, panel]);
      syncEditorFromPanel(panel);
      setViewMode("panel");
    } catch(err) { console.error(err); }
    finally { setLoading(false); }
  }, [EXAMPLE_SVG, panels.length, syncEditorFromPanel]);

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
                <input ref={fileInputRef} type="file" accept=".svg"
                  style={{ display:"none" }} onChange={e => { loadFile(e.target.files[0]); e.target.value = ""; }} />
                {loading
                  ? <div style={S.uploadMsg}>⟳ Parsing SVG…</div>
                  : <>
                      <div style={S.uploadIcon}>⬆</div>
                      <div style={S.uploadMsg}>Drop SVG here, or click to browse</div>
                      <div style={S.uploadSub}>matplotlib · ggplot2 · seaborn · plotly · any SVG</div>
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

                  <input ref={fileInputRef} type="file" accept=".svg"
                    style={{ display:"none" }} onChange={e => { loadFile(e.target.files[0]); e.target.value = ""; }} />

                  <div style={S.projectRow}>
                    <input
                      value={projectName}
                      onChange={e => setProjectName(e.target.value)}
                      style={S.projectInput}
                      aria-label="Project name"
                    />
                    <button onClick={() => fileInputRef.current?.click()} style={S.addPanelBtn}>
                      Add SVG
                    </button>
                    <button onClick={loadExample} style={S.addPanelBtn}>
                      Sample
                    </button>
                  </div>

                  <div style={S.panelStrip}>
                    {panels.map((panel, index) => (
                      <div key={panel.id}
                        style={{ ...S.panelItem, ...(panel.id === activePanelId ? S.panelItemActive : {}) }}
                        onClick={() => selectPanel(panel.id)}
                      >
                        <span style={S.panelLabel}>{panel.label || labelForIndex(index)}</span>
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

                  <div style={S.viewToggle}>
                    <button style={{ ...S.viewToggleBtn, ...(viewMode === "panel" ? S.viewToggleBtnActive : {}) }}
                      onClick={() => setViewMode("panel")}>
                      Active
                    </button>
                    <button style={{ ...S.viewToggleBtn, ...(viewMode === "layout" ? S.viewToggleBtnActive : {}) }}
                      onClick={() => setViewMode("layout")}>
                      Layout
                    </button>
                  </div>

                  {/* Tabs */}
                  <div style={S.tabs}>
                    {[["colors","🎨 Colors"],["text","✏️ Text"],["themes","💾 Themes"],["export","↓ Export"]].map(([id, label]) => (
                      <button key={id} style={{...S.tab, ...(activeTab===id ? S.tabActive : {})}}
                        onClick={() => setActiveTab(id)}>{label}</button>
                    ))}
                  </div>
                </div>

                {/* ── COLORS TAB ── */}
                {activeTab === "colors" && (
                  <>
                    <div style={S.sideSection}>
                      <div style={S.sectionLabel}>PALETTE PRESETS</div>
                      {PRESET_CATEGORIES.map(cat => (
                        <div key={cat.label} style={{ marginBottom:2 }}>
                          <div
                            style={{
                              display:"flex", justifyContent:"space-between", alignItems:"center",
                              padding:"5px 0", cursor:"pointer", userSelect:"none",
                            }}
                            onClick={() => setExpandedPresetCat(expandedPresetCat === cat.label ? null : cat.label)}
                          >
                            <span style={{ fontSize:10, color: expandedPresetCat === cat.label ? TEXT : MUTED, fontWeight:500 }}>
                              {cat.label}
                            </span>
                            <span style={{ fontSize:9, color:MUTED }}>
                              {cat.palettes.length}  {expandedPresetCat === cat.label ? "▲" : "▼"}
                            </span>
                          </div>
                          {expandedPresetCat === cat.label && (
                            <div style={S.presetRow}>
                              {cat.palettes.map(p => (
                                <button key={p.label} style={S.presetBtn} onClick={() => applyPreset(p)}>
                                  <div style={S.presetSwatches}>
                                    {p.colors.slice(0,6).map((c,i) =>
                                      <div key={i} style={{...S.presetSwatch, background:c}} />)}
                                  </div>
                                  <span style={S.presetLabel}>{p.label}</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                    <div style={S.sideSection}>
                      <div style={S.sectionLabel}>COLORS</div>
                      <ColorMapper colorGroups={parsed.colorGroups} colorMap={colorMap} onChange={onColorChange} />
                    </div>
                    {patch?.controls?.length > 0 && (
                      <div style={S.sideSection}>
                        <div style={S.sectionLabel}>STYLE CONTROLS</div>
                        <ControlPanel controls={patch.controls} values={controls} onChange={onControlChange} />
                      </div>
                    )}
                  </>
                )}

                {/* ── TEXT TAB ── */}
                {activeTab === "text" && (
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
                )}

                {/* ── THEMES TAB ── */}
                {activeTab === "themes" && (
                  <ThemeManager
                    editable={editable}
                    currentColors={colorMap}
                    onLoadTheme={onLoadTheme}
                  />
                )}

                {/* ── EXPORT TAB ── */}
                {activeTab === "export" && (
                  <div style={S.sideSection}>
                    <ExportBar svgText={exportSvg} fileName={exportName} />
                  </div>
                )}
              </aside>

              {/* ── PREVIEW ── */}
              <div className="preview-pane" style={S.previewPane} ref={previewRef}>
                <div style={{ position:"relative", width:"100%", height:"100%" }}>
                  {/* Compare button */}
                  {viewMode === "panel" && (
                    <button
                      onMouseDown={() => setShowOriginal(true)}
                      onMouseUp={() => setShowOriginal(false)}
                      onMouseLeave={() => setShowOriginal(false)}
                      style={S.compareBtn}
                    >
                      {showOriginal ? "Original" : "Compare"}
                    </button>
                  )}

                  {/* Zoom indicator */}
                  <div style={S.zoomIndicator}>
                    <span>{Math.round(zoomLevel * 100)}%</span>
                    {zoomLevel !== 1 && (
                      <button onClick={() => setZoomLevel(1)} style={S.zoomFitBtn}>Fit</button>
                    )}
                  </div>

                  <div data-preview="true"
                    style={{ ...S.previewInner, transform: `scale(${zoomLevel})`, transformOrigin: "center" }}
                    onClick={viewMode === "panel" ? handlePreviewClick : undefined}
                    dangerouslySetInnerHTML={{ __html: displaySvg }}
                  />
                  {viewMode === "panel" && selectedTextId && parsed?.textNodes?.length > 0 && !showOriginal && (
                    <PreviewOverlay
                      previewRef={previewRef}
                      textNodes={parsed.textNodes}
                      textEdits={textEdits}
                      selectedTextId={selectedTextId}
                      onTextEditMulti={onTextEditMulti}
                      previewSvg={previewSvg}
                    />
                  )}
                </div>
              </div>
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
  headerInner: { maxWidth:1400, margin:"0 auto", display:"flex", alignItems:"center", gap:20 },
  logo:        { display:"flex", alignItems:"center", gap:10 },
  logoMark:    { fontSize:22, color:ACCENT },
  logoText:    { fontFamily:DISPLAY, fontSize:20, fontWeight:800, letterSpacing:"-0.03em", color:TEXT },
  headerSub:   { fontSize:11, color:MUTED, marginLeft:"auto" },
  main:        { flex:1, padding:"20px 28px", maxWidth:1400, margin:"0 auto", width:"100%" },

  undoBtn:     { fontSize:16, background:"none", border:`1px solid ${BORDER}`, color:TEXT,
                 borderRadius:6, padding:"2px 8px", cursor:"pointer", fontFamily:MONO, lineHeight:1 },

  uploadWrapper: { display:"flex", flexDirection:"column", alignItems:"center", paddingTop:80, gap:24 },
  dropzone:    { width:"100%", maxWidth:580, border:`2px dashed ${BORDER}`, borderRadius:18,
                 padding:"64px 36px", display:"flex", flexDirection:"column", alignItems:"center",
                 gap:12, cursor:"pointer", transition:"all 0.2s", background:SURFACE },
  dropzoneActive: { borderColor:ACCENT, background:"#1a1a28", transform:"scale(1.01)" },
  uploadIcon:  { fontSize:32, opacity:0.4 },
  uploadMsg:   { fontSize:15, color:TEXT, textAlign:"center" },
  uploadSub:   { fontSize:11, color:MUTED, textAlign:"center" },
  badgeRow:    { display:"flex", gap:7, flexWrap:"wrap", justifyContent:"center" },
  badge:       { padding:"3px 11px", borderRadius:20, background:"#1e1e2a", border:`1px solid ${BORDER}`, fontSize:11, color:MUTED },
  exampleBtn:  { padding:"10px 28px", borderRadius:12, background:`${ACCENT}18`, border:`1.5px solid ${ACCENT}55`, color:ACCENT, fontSize:13, fontFamily:MONO, cursor:"pointer", transition:"all 0.2s", letterSpacing:"0.02em" },

  editorLayout: { display:"grid", gridTemplateColumns:"300px 1fr", gap:20, alignItems:"start", height:"calc(100vh - 110px)" },
  sidebar:      { background:SURFACE, borderRadius:14, border:`1px solid ${BORDER}`, overflowY:"auto", height:"100%", display:"flex", flexDirection:"column" },
  sideTop:      { padding:"14px 16px", borderBottom:`1px solid ${BORDER}` },
  sideSection:  { padding:"14px 16px", borderBottom:`1px solid ${BORDER}` },
  sectionTitle: { display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:5 },
  sectionLabel: { fontSize:10, fontWeight:500, letterSpacing:"0.12em", color:MUTED, marginBottom:8 },
  chartBadge:   { fontSize:11, padding:"2px 9px", background:`${ACCENT}22`, color:ACCENT, borderRadius:20, border:`1px solid ${ACCENT}44`, fontFamily:DISPLAY, fontWeight:700 },
  resetBtn:     { fontSize:11, background:"none", border:`1px solid ${BORDER}`, color:MUTED, borderRadius:7, padding:"2px 9px", cursor:"pointer" },
  fileName:     { fontSize:10, color:MUTED, wordBreak:"break-all", marginBottom:10 },
  projectRow:   { display:"flex", gap:6, marginBottom:10 },
  projectInput: { flex:1, minWidth:0, padding:"6px 8px", borderRadius:6, border:`1px solid ${BORDER}`,
                  background:"#101018", color:TEXT, fontFamily:MONO, fontSize:11 },
  addPanelBtn:  { flexShrink:0, padding:"6px 9px", borderRadius:6, border:`1px solid ${ACCENT}55`,
                  background:`${ACCENT}18`, color:ACCENT, fontFamily:MONO, fontSize:10, cursor:"pointer" },
  panelStrip:   { display:"flex", flexDirection:"column", gap:5, marginBottom:10 },
  panelItem:    { display:"grid", gridTemplateColumns:"24px minmax(0,1fr) 22px 22px 22px", alignItems:"center",
                  gap:4, padding:"5px 6px", border:`1px solid ${BORDER}`, borderRadius:7,
                  background:"#111119", cursor:"pointer" },
  panelItemActive: { borderColor:`${ACCENT}66`, background:`${ACCENT}16` },
  panelLabel:   { color:ACCENT, fontWeight:700, fontSize:11 },
  panelName:    { color:MUTED, fontSize:10, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" },
  panelIconBtn: { width:22, height:22, borderRadius:5, border:`1px solid ${BORDER}`, background:"none",
                  color:MUTED, fontSize:12, lineHeight:1, cursor:"pointer" },
  viewToggle:   { display:"grid", gridTemplateColumns:"1fr 1fr", gap:4, marginBottom:10 },
  viewToggleBtn:{ padding:"6px 0", borderRadius:7, border:`1px solid ${BORDER}`, background:"none",
                  color:MUTED, fontFamily:MONO, fontSize:10, cursor:"pointer" },
  viewToggleBtnActive: { borderColor:`${ACCENT}66`, background:`${ACCENT}22`, color:ACCENT },

  tabs:        { display:"flex", gap:4, marginTop:8 },
  tab:         { flex:1, padding:"6px 0", background:"none", border:`1px solid ${BORDER}`, borderRadius:8, color:MUTED, fontSize:10, cursor:"pointer", fontFamily:MONO, transition:"all 0.15s" },
  tabActive:   { background:`${ACCENT}22`, borderColor:`${ACCENT}66`, color:ACCENT },

  presetRow:     { display:"flex", flexDirection:"column", gap:5 },
  presetBtn:     { display:"flex", alignItems:"center", gap:9, background:"none", border:`1px solid ${BORDER}`, borderRadius:7, padding:"5px 9px", cursor:"pointer", color:TEXT, textAlign:"left" },
  presetSwatches:{ display:"flex", gap:3 },
  presetSwatch:  { width:13, height:13, borderRadius:3 },
  presetLabel:   { fontSize:11, color:MUTED, fontFamily:MONO },

  previewPane:  { background:SURFACE, borderRadius:14, border:`1px solid ${BORDER}`, height:"calc(100vh - 110px)", display:"flex", alignItems:"center", justifyContent:"center", overflow:"auto", padding:20, position:"relative" },
  previewInner: { width:"100%", height:"100%", transition:"transform 0.15s ease" },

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
};
