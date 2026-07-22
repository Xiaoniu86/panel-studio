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
- Evidence: preview click previously mapped by `textContent`.
- Fix direction: continue hardening text editing for transformed and nested text nodes.

### P1: Undo/Redo Button State Can Lag

- Area: undo/redo
- Risk: buttons may remain disabled or stale because capability flags are computed from refs.
- Evidence: `canUndo` and `canRedo` are derived from refs without guaranteed re-render.
- Fix direction: store history pointer in React state or trigger a version update when history changes.

### P1: Mobile And Narrow Layouts Are Not Supported

- Area: editor layout
- Risk: split-screen and mobile workflows still need deeper design review as multi-panel controls grow.
- Evidence: the confirmed 390 x 844 preview collapse was fixed with a breakpoint, but the inspector is still dense on narrow screens.
- Fix direction: add a mature collapsible inspector and denser panel controls.

### P1: Global Inspector Scope Is Not Yet Complete

- Area: theming
- Risk: palette presets, manual color edits, theme reset, and visual text normalization can apply globally, but individual text-node edits still operate on the selected panel.
- Fix direction: add explicit global/selected scope handling for every inspector control.

### P1: Visual Text Normalization Is Font-Size Based Only

- Area: text editing
- Risk: `Apply all` normalizes SVG `font-size` by panel scale, but rendered bounding boxes can still differ for rotated text, mixed fonts, superscripts, or very different glyph content.
- Fix direction: add role-aware normalization and optional rendered-bbox calibration after the core drag/layout model is stable.

### P2: Selected Panel Outline Covers The Whole Layout Cell

- Area: canvas editing
- Risk: the selected panel outline currently highlights the fixed panel cell, not just the plot content, which can feel visually broad.
- Fix direction: keep the cell outline for drag/snap work, then add a secondary plot-content outline when manual layout editing is introduced.

### P1: PNG Export Has Fragile Dimension Handling

- Area: export
- Risk: viewBox-only SVGs, unit-based dimensions, external images, large canvases, or tainted canvases may fail.
- Fix direction: normalize SVG dimensions, set canvas pixel limits, handle null blobs, and improve errors.

### P2: README Mentions Firebase Storage Even Though Uploads Are Client-Side

- Area: docs
- Risk: setup confusion and unsafe public storage rules.
- Fix direction: rewrite README after product direction is settled.

### P2: Dependency Baseline Needs Hardening

- Area: dependencies
- Risk: npm install reported deprecated transitive packages, 26 audit findings, and a `next@14.2.3` security warning.
- Fix direction: upgrade Next.js and related dependencies in a dedicated dependency-hardening pass with lint/build/browser regression checks.

### P2: Google Fonts Optimization Is Network-Fragile

- Area: build, typography
- Risk: restricted or offline builds skip Google Fonts optimization.
- Evidence: `npm run build` passed but warned that the Google Fonts stylesheet could not be downloaded.
- Fix direction: self-host fonts or switch to a system-font stack for the core scientific UI.

## Resolved

### 2026-07-21: Text Selection Overlay Could Drift Away From Text

- Area: text editing
- Fix: injected stable `data-panel-text-id` attributes into rendered SVG text nodes and switched the overlay to rendered pixel coordinates.

### 2026-07-21: Panel Labels Did Not Follow Reordered Panels

- Area: panel layout
- Fix: labels are now generated from current panel position unless an active panel override is set.

### 2026-07-21: Some Panels Could Render Extremely Small In Layout

- Area: panel layout
- Fix: composed layout now uses fixed cells with per-panel aspect-ratio fitting instead of only max-width scaling.

### 2026-07-21: Product Branding Still Used SVG Themer

- Area: visible UI, browser title
- Fix: renamed visible product shell and browser title to `Panel Studio`.

### 2026-07-21: Narrow Preview Could Collapse To 0 x 0

- Area: editor layout
- Fix: added a responsive breakpoint for the editor shell and verified the sample preview at 390 x 844.
