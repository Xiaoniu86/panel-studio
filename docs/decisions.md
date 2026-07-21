# Technical Decisions

## 2026-07-21: Product Name Is `Panel Studio`

Decision: Use `Panel Studio` as the product name.

Reason: The name centers the core user outcome: building clear scientific panel figures.

## 2026-07-21: Product Will Target A Public Free Web Release

Decision: Build toward a new public GitHub repository and public researcher-facing web tool.

Reason: The intended audience is broad scientific users, not only private/internal use. A new repository is cleaner than renaming or overloading the legacy `svgtheme` repository.

## 2026-07-21: English-First Bilingual UI

Decision: Product UI is English-first with an option to switch to Chinese.

Reason: English is the natural default for a public research tool, while Chinese support keeps the tool comfortable for bilingual development and users.

## 2026-07-21: Professional Purple-Accented Visual Direction

Decision: Use a professional, restrained scientific UI with purple accents.

Reason: The tool should feel precise and publication-oriented rather than decorative or playful, while retaining enough identity to be memorable.

## 2026-07-21: Use `svgtheme` As The Base

Decision: The fused product starts from `svgtheme`, not `panel-figure-maker`.

Reason: `svgtheme` already has a Next.js app structure, component boundaries, SVG parsing/theme code, local theme storage, and export UI. `panel-figure-maker` is valuable as product reference and layout behavior, but its single-file architecture should not be carried forward.

## 2026-07-21: Preserve Master SVG As The Primary Export

Decision: The first-class export is a combined master SVG, not a canvas-rasterized image.

Reason: Researchers need editable vector output for Illustrator, Inkscape, journal production, and later corrections. PNG/PDF exports are useful, but they should be derived from the same project state rather than become the canonical model.

## 2026-07-21: Preserve Text As Text

Decision: Exported SVG should keep text as editable/searchable `<text>` whenever possible. Text should not be rasterized or converted to paths by default.

Reason: Users need exported figures to remain editable and accessible after export. This favors editability over perfect font-shape freezing.

## 2026-07-21: MVP Exports Are SVG, High-Resolution PNG, And Project JSON

Decision: The fused MVP exports combined SVG, high-resolution PNG, and project JSON. PDF is deferred until the SVG and PNG path is reliable.

Reason: Vector SVG and project JSON protect editability and iteration. High-resolution PNG covers slides and quick manuscript drafts. PDF with preserved vector text is important but should not block the first usable version.

## 2026-07-21: Default PNG Export Scale Is 3x

Decision: PNG export should default to 3x, while offering 1x, 2x, 3x, and 4x options.

Reason: 3x is a practical default for clear figures without making browser canvas memory failures too likely. 4x remains available for users who need extra resolution.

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

## 2026-07-21: Commit Only At Reviewable Boundaries

Decision: Do not auto-commit every small change. Commit at major milestones or after user confirmation.

Reason: The user wants clear tracking without noisy history. Work-in-progress diffs should be reviewable before they become permanent commits.
