# Changelog

## 2026-07-21

- Created an isolated local product workspace at `scientific-figure-studio/`.
- Seeded the project from the existing `svgtheme` codebase.
- Added initial SVG fixtures for wide, square, and tall panels.
- Added project memory docs: product brief, roadmap, technical decisions, known bugs, QA checklist, collaboration protocol, and data model draft.
- Recorded user product preferences: `Panel Studio`, public free tool, English-first bilingual UI, professional purple-accented scientific design, SVG-only input, SVG/high-resolution PNG/project JSON MVP exports, editable text preservation, and review-boundary commits.
- Recorded PNG export preference: default 3x with 1x/2x/3x/4x options.
- Added a reproducible baseline verification record in `docs/baseline.md`.
- Added explicit Next.js ESLint configuration and fixed lint/build blockers.
- Verified lint passes with no warnings and production build passes.
- Ran desktop and narrow browser smoke tests against the built-in sample SVG.
- Recorded baseline UI/display risks: old `SVG Themer` branding, narrow-preview invisibility, dependency hardening, and network-fragile Google Fonts optimization.
- Renamed the visible app shell and browser title to `Panel Studio`.
- Added the first project/panel workspace model with alphabetical panel labels.
- Added active-panel and layout-preview modes.
- Added panel strip controls for selecting, deleting, and reordering panels.
- Added a first-pass composed master SVG that preserves nested SVG text nodes.
- Added a responsive breakpoint that fixes the confirmed 390px preview collapse.
- Added layout controls for columns, gap, margin, cell size, label format, and label size.
- Added per-panel label hiding and custom active-panel labels.
- Changed default panel labels to derive from current order so reorder operations keep labels sequential.
- Normalized layout composition with fixed cells and aspect-ratio fitting.
- Added active-panel vs all-panels palette preset scope.
- Changed palette presets to preserve neutral/text/axis colors while mapping data colors by series order.
- Injected stable text ids and changed the text selection overlay to pixel-aligned rendered bounds.
- Added multi-file SVG upload for file picker and drag-and-drop.
- Added layout mode controls: auto wrap, grid, force row, and force column.
- Added row alignment controls: top, center, and bottom.
- Added label position and label distance controls.
- Added a preview-only grid overlay.
- Refactored the active/layout split into a three-column fused workspace: assembly controls, WYSIWYG canvas, and inspector.
- Split canvas-only selection rendering from export SVG output.
- Added panel layout metadata with per-panel scale values for future drag/snap and scale-aware text tooling.
- Added a first global visual text-size normalizer that preserves SVG text elements while compensating for panel scale.
- Changed PNG export default to 3x.
- Added rendered-content fit metrics during SVG import so complex SVGs with large blank viewBoxes are fitted by visible content when possible.
- Changed the preview grid overlay to visible purple grid lines above the white canvas.
