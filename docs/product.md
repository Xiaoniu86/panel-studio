# Scientific Figure Studio Product Brief

## One-Sentence Product

Scientific Figure Studio is a browser-based tool for turning multiple scientific SVG plots into a coherent, publication-ready multi-panel figure while preserving editable vector output.

## Target Users

- Researchers preparing figures for papers, theses, grants, talks, and posters.
- Scientists exporting SVGs from matplotlib, ggplot2, seaborn, plotly, GraphPad, BioRender, or similar tools.
- Users who want publication-quality consistency without opening Illustrator for every small adjustment.

## Core Workflow

1. Upload one or more SVG figures.
2. Inspect and restyle each panel: colors, text, fonts, line widths, and padding.
3. Apply a shared theme across panels when needed.
4. Arrange panels into a figure canvas with labels such as A, B, C.
5. Export a combined master SVG first, then PNG/PDF as secondary formats.
6. Save or import the project as JSON for later editing.

## Product Principles

- Preserve vector editability whenever possible.
- Make the common paper-figure workflow fast before adding broad SVG-editor features.
- Keep visual changes explainable and reversible.
- Treat SVG parsing, theming, layout, and export as separate testable domains.
- Prefer local-first operation; cloud sync and accounts are optional future work.

## Non-Goals For MVP

- Full Illustrator/Inkscape replacement.
- Pixel-perfect editing of arbitrary SVG internals.
- Real-time collaboration.
- Server-side rendering, storage, or authentication.
- Automatic biological/statistical interpretation of plots.

## Success Criteria For MVP

- A user can upload at least three SVG files and see them as separate panels.
- A user can apply a shared palette/font/line-width theme.
- A user can arrange panels in an editable grid with A/B/C labels.
- A user can export one combined SVG that remains vector-editable.
- The project has fixtures and QA checks that prevent regressions in parsing, theming, layout, and export.
