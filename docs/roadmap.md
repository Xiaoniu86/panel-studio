# Roadmap

## Phase 0: Project Foundation

Status: in progress

- Create an isolated local product repo.
- Use `svgtheme` as the initial codebase.
- Record product scope, roadmap, decisions, bugs, QA, and collaboration rules in `docs/`.
- Add fixture SVG files for repeatable manual and automated testing.
- Define core data model for projects, panels, themes, layout, and exports.

## Phase 1: Multi-Panel MVP

Goal: make the main fused workflow real.

- Support multiple SVG upload.
- Represent each uploaded SVG as a panel in project state.
- Show a panel list with selection.
- Apply a shared global theme across panels.
- Add automatic grid layout.
- Compose panels into one master SVG.
- Export combined SVG.
- Add basic project JSON save/import.

## Phase 2: Interactive Layout

Goal: make arrangement feel like a real figure editor.

- Drag panels on the canvas.
- Resize panels while preserving aspect ratio.
- Add A/B/C labels with configurable format, size, position, and offset.
- Add alignment guides and grid snapping.
- Add undo/redo at project level.
- Add responsive editor layout for laptop and tablet widths.

## Phase 3: Publication Export

Goal: make outputs dependable for manuscripts and slides.

- Add high-resolution PNG export with size limits and clear error states.
- Add PDF export.
- Preserve panel vector content in SVG export.
- Add export presets for common paper, slide, and thesis figure sizes.
- Add optional background, canvas padding, and transparent export.

## Phase 4: Quality And Templates

Goal: make the tool feel purpose-built for scientific publishing.

- Add journal-style palette presets.
- Add colorblind-safe palette checks.
- Add contrast checks for text and labels.
- Add manual chart-type override.
- Add crop/padding controls per panel.
- Add fixture coverage for matplotlib, ggplot2, seaborn, plotly, GraphPad, and BioRender SVGs.

## Phase 5: Polish And Distribution

Goal: prepare for external users.

- Improve onboarding and empty states.
- Harden SVG sanitization and import limits.
- Add browser-based regression tests with screenshots.
- Clean README and deployment docs.
- Decide whether Firebase/Firestore patches remain part of the product.
