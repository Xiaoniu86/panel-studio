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
- Risk: split-screen and mobile workflows still need deeper design review as multi-panel controls grow.
- Evidence: the confirmed 390 x 844 preview collapse was fixed with a breakpoint, but the inspector is still dense on narrow screens.
- Fix direction: add a mature collapsible inspector and denser panel controls.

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

### 2026-07-21: Product Branding Still Used SVG Themer

- Area: visible UI, browser title
- Fix: renamed visible product shell and browser title to `Panel Studio`.

### 2026-07-21: Narrow Preview Could Collapse To 0 x 0

- Area: editor layout
- Fix: added a responsive breakpoint for the editor shell and verified the sample preview at 390 x 844.
