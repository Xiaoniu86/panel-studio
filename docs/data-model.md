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
- The current editor edits one active panel at a time, while the layout preview composes all loaded panels.
- Per-panel editable state is stored on each panel so switching, deleting, and reordering can evolve without rewriting the project model.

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
  gridSize: number;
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
