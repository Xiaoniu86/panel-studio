# Technical Decisions

## 2026-07-21: Use `svgtheme` As The Base

Decision: The fused product starts from `svgtheme`, not `panel-figure-maker`.

Reason: `svgtheme` already has a Next.js app structure, component boundaries, SVG parsing/theme code, local theme storage, and export UI. `panel-figure-maker` is valuable as product reference and layout behavior, but its single-file architecture should not be carried forward.

## 2026-07-21: Preserve Master SVG As The Primary Export

Decision: The first-class export is a combined master SVG, not a canvas-rasterized image.

Reason: Researchers need editable vector output for Illustrator, Inkscape, journal production, and later corrections. PNG/PDF exports are useful, but they should be derived from the same project state rather than become the canonical model.

## 2026-07-21: Separate SVG Theming From Panel Layout

Decision: Treat single-panel SVG theming and multi-panel figure composition as separate domains.

Reason: This keeps the core functions testable:

- `parseSvg(svgText)`
- `themeSvg(svgText, theme)`
- `layoutPanels(panels, options)`
- `composeFigureSvg(project)`

## 2026-07-21: Local-First Before Cloud Features

Decision: MVP project save/load uses local JSON. Firebase/Firestore patch loading can remain for now but is not essential to the fused workflow.

Reason: Local-first keeps the workflow simple, private, and easier to test. Cloud sync, shared templates, and accounts can be added later only if the product needs them.

## 2026-07-21: Repository Docs Are Project Memory

Decision: Product state, roadmap, bugs, QA, and collaboration rules live in `docs/`.

Reason: AI memory should not be the source of truth. Each iteration should be resumable by reading the repository.
