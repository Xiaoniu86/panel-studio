# Roadmap

## Phase 0: Project Foundation

Status: in progress

- Create an isolated local product repo.
- Use `svgtheme` as the initial codebase.
- Record product scope, roadmap, decisions, bugs, QA, and collaboration rules in `docs/`.
- Add fixture SVG files for repeatable manual and automated testing.
- Define core data model for projects, panels, themes, layout, and exports.
- Record user product preferences: public free tool, `Panel Studio` name, English-first bilingual UI, professional purple-accented scientific design, SVG-only input, SVG/PNG/project JSON first exports.

## Phase 1: Fused MVP

Goal: make the first usable version balance panel assembly and SVG theming.

- Support multiple SVG upload.
- Represent each uploaded SVG as a panel in project state.
- Show a panel list with selection, reordering, and deletion.
- Add automatic grid layout.
- Add automatic alignment behavior.
- Add configurable panel labels, defaulting to `A.`.
- Apply a shared global theme across panels.
- Allow one selected panel to override theme settings.
- Preserve text as editable/searchable SVG `<text>` where possible.
- Support global font/text controls and individual text-node editing.
- Compose panels into one master SVG.
- Export combined SVG.
- Export high-resolution PNG.
- Add basic project JSON save/import.

## Phase 2: Interactive Layout

Goal: make arrangement feel like a real figure editor.

- Drag panels on the canvas.
- Resize panels while preserving aspect ratio.
- Refine labels with configurable format, size, position, and offset.
- Add alignment guides and grid snapping.
- Add undo/redo at project level.
- Add responsive editor layout for laptop and tablet widths.
- Add clear controls for returning to previous state without making the UI feel heavy.

## Phase 3: Publication Export

Goal: make outputs dependable for manuscripts and slides.

- Harden high-resolution PNG export with size limits and clear error states.
- Add PDF export after SVG/PNG/project JSON are stable.
- Preserve panel vector content in SVG export.
- Preserve text as text in SVG and PDF whenever possible.
- Add export presets for common paper, slide, and thesis figure sizes.
- Add optional background, canvas padding, and transparent export.

## Phase 4: Quality And Templates

Goal: make the tool feel purpose-built for scientific publishing.

- Add journal-style palette presets.
- Keep the visual system professional, restrained, and purple-accented.
- Add colorblind-safe palette checks.
- Add contrast checks for text and labels.
- Add manual chart-type override.
- Add crop/padding controls per panel.
- Add fixture coverage for matplotlib, seaborn, ggplot2, and other R/Python SVGs first.

## Phase 5: Polish And Distribution

Goal: prepare for external users.

- Improve onboarding and empty states.
- Harden SVG sanitization and import limits.
- Add browser-based regression tests with screenshots.
- Clean README and deployment docs.
- Add English-first UI with Chinese language toggle.
- Prepare a new public GitHub repository.
- Decide whether Firebase/Firestore patches remain part of the product.
