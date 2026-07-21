# Known Bugs And Risks

## Active

### P0: Uploaded SVG Is Rendered Without Sanitization

- Area: preview, SVG import
- Risk: XSS or external resource loading from untrusted SVG files.
- Evidence: preview uses `dangerouslySetInnerHTML`.
- Fix direction: add SVG sanitization before parsing, previewing, theming, and exporting.

### P1: Text Selection Can Pick The Wrong Duplicate Text

- Area: text editing
- Risk: repeated tick labels or legend text may select the wrong node.
- Evidence: preview click maps by `textContent`.
- Fix direction: assign stable `data-svgthemer-text-id` attributes during render and use those ids for selection.

### P1: Undo/Redo Button State Can Lag

- Area: undo/redo
- Risk: buttons may remain disabled or stale because capability flags are computed from refs.
- Evidence: `canUndo` and `canRedo` are derived from refs without guaranteed re-render.
- Fix direction: store history pointer in React state or trigger a version update when history changes.

### P1: Mobile And Narrow Layouts Are Not Supported

- Area: editor layout
- Risk: sidebar and preview become cramped on split-screen or narrow devices.
- Evidence: fixed `300px 1fr` grid and fixed viewport-height panels.
- Fix direction: add breakpoints and/or collapsible inspector panels.

### P1: PNG Export Has Fragile Dimension Handling

- Area: export
- Risk: viewBox-only SVGs, unit-based dimensions, external images, large canvases, or tainted canvases may fail.
- Fix direction: normalize SVG dimensions, set canvas pixel limits, handle null blobs, and improve errors.

### P2: README Mentions Firebase Storage Even Though Uploads Are Client-Side

- Area: docs
- Risk: setup confusion and unsafe public storage rules.
- Fix direction: rewrite README after product direction is settled.

## Resolved

- None yet.
