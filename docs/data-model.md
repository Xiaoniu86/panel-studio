# Data Model Draft

This is a working draft. Keep it stable enough for tests, but expect revisions during MVP.

## Project

```ts
type FigureProject = {
  id: string;
  name: string;
  version: number;
  locale: "en" | "zh";
  panels: FigurePanel[];
  globalTheme: FigureTheme;
  layout: FigureLayout;
  exportSettings: ExportSettings;
  createdAt: string;
  updatedAt: string;
};
```

## Panel

```ts
type FigurePanel = {
  id: string;
  name: string;
  originalSvg: string;
  themedSvg: string;
  parsed: ParsedSvgSummary;
  themeOverrides: Partial<FigureTheme>;
  frame: PanelFrame;
  label: PanelLabel;
};
```

Initial implementation note:

- `lib/panelProject.js` now provides panel ids, default alphabetical labels, SVG metric extraction, and a first-pass composed master SVG.
- Project JSON v1 uses `.panelstudio.json`, embeds each panel's original SVG text, and restores panels by reparsing those SVG sources on import.
- Importing a Project JSON file currently replaces the active project instead of merging into it.
- The editor now uses a fused three-column workspace: left assembly/layout controls, center WYSIWYG export canvas, and right global/selected-panel inspector.
- The center canvas always renders the composed master SVG; editor-only selection overlays are kept separate from the export SVG.
- The current editor edits one selected panel at a time for detailed text/color controls, while global presets can update all loaded panels.
- Per-panel editable state is stored on each panel so switching, deleting, and reordering can evolve without rewriting the project model.
- Labels are position-derived by default and can be hidden or overridden per panel.
- Layout settings currently include layout mode, row alignment, columns, gap, margin, cell width, cell height, label format, label position, label distance, label font size, and preview grid settings.
- Palette presets can be applied to the selected panel or globally; data colors are mapped by series order while neutral/text/axis colors are preserved.
- Palette presets are organized as Colorblind-safe, Sequential, Journal, and General. Each preset can carry a `type` and `note` so the UI explains whether it is categorical, sequential, journal-style, or a general fallback.
- Project JSON v1 stores the active `currentPalettePreset` summary and each panel's `lastPalettePreset` metadata so imported projects can show which preset was last applied.
- Project JSON import is normalized before use: panel order, manual frames, labels, palette metadata, and missing optional fields are coerced to safe defaults.
- Composed SVG panel groups carry `data-panel-scale`, and the layout core exposes cell metadata for scale-aware text normalization and future drag/snap layout.
- The first global visual text-size normalizer sets internal SVG font sizes to `targetVisualSize / panelScale`, preserving editable `<text>` nodes.
- Imported panels may carry `fitMetrics`, measured from rendered SVG content after removing common full-canvas white backgrounds. Layout uses `fitMetrics` before raw SVG metrics to avoid tiny panels caused by large blank viewBoxes.
- Manual layout stores per-panel `manualFrame` values `{ x, y, width, height }`. The same composition function renders both the canvas and export SVG, so manual panel placement is export-authoritative.
- Manual layout v1 supports moving panels by dragging, resizing with a selected-panel bottom-right handle, and precise numeric X/Y/W/H frame edits.
- Panel labels are anchored to the panel frame, not to the fitted plot content. If two frames align, their labels align.
- Snap mode includes both grid snapping and magnetic snapping to other panel frame edges and centers, with transient snap guide lines shown during drag/resize.
- Drag resizing preserves the frame aspect ratio by default through `lockAspectRatio`; disabling it allows freeform frame resizing.
- Selected Manual panels can be nudged with Arrow keys. Shift+Arrow uses the grid size when snapping is enabled, otherwise a 10 px step.
- Export SVG is generated separately from the editor canvas state. Selection rectangles, resize handles, and snap guides are editor-only and should not appear in final exports.
- Export diagnostics report final SVG size, retained SVG text-node count, and whether editor-only marks were detected.

## Panel Frame

```ts
type PanelFrame = {
  x: number;
  y: number;
  width: number;
  height: number;
  preserveAspectRatio: boolean;
  padding: {
    top: number;
    right: number;
    bottom: number;
    left: number;
  };
};
```

## Panel Label

```ts
type PanelLabel = {
  enabled: boolean;
  text: string;
  format: "letter-dot" | "letter" | "number-dot" | "number" | "custom";
  position: "top-left" | "left" | "right" | "top" | "bottom";
  dx: number;
  dy: number;
  fontFamily: string;
  fontSize: number;
  fontWeight: number | "normal" | "bold";
  color: string;
};
```

## Theme

```ts
type FigureTheme = {
  colorMap: Record<string, string>;
  controls: Record<string, unknown>;
  textEdits: Record<string, TextEdit>;
  globalFont: string;
  globalFontSize: number;
  gradientEdits: Record<string, string[]>;
  canvasPadding: {
    top: number;
    right: number;
    bottom: number;
    left: number;
  };
  canvasPaddingColor: string;
};
```

## Figure Layout

```ts
type FigureLayout = {
  canvasWidth: number;
  canvasHeight: number;
  background: string;
  columns: number;
  spacing: number;
  margin: number;
  autoLayoutMode: "grid" | "row" | "column" | "manual";
  snapToGrid: boolean;
  lockAspectRatio: boolean;
  gridSize: number;
  manualFrames?: Record<string, PanelFrame>;
};
```

## Export Settings

```ts
type ExportSettings = {
  primaryFormat: "svg";
  enabledFormats: Array<"svg" | "png" | "project-json" | "pdf">;
  pngScale: 1 | 2 | 3 | 4; // default: 3
  includeEditablePanelGroups: boolean;
  preserveTextAsText: boolean;
  includeMetadata: boolean;
};
```

## Core Pure Functions

These functions should become the stable core of the product.

```ts
parseSvg(svgText: string): ParsedSvgSummary
themeSvg(svgText: string, theme: FigureTheme): string
layoutPanels(panels: FigurePanel[], layout: FigureLayout): FigurePanel[]
composeFigureSvg(project: FigureProject): string
```
