# Panel Studio Product Brief

## One-Sentence Product

Panel Studio is a browser-based tool for turning R/Python-generated scientific SVG plots into coherent, publication-ready multi-panel figures while preserving editable vector text and vector graphics.

## Product Positioning

- Public, free web tool for researchers.
- English-first interface with a Chinese language toggle.
- Professional scientific style: restrained, precise, and purple-accented.
- New public GitHub repository when ready, rather than reusing the old `svgtheme` repository.

## Target Users

- Researchers preparing figures for papers, theses, grants, talks, and posters.
- Scientists exporting SVGs from R or Python, especially matplotlib, seaborn, ggplot2, and related plotting stacks.
- Users who want publication-quality consistency without opening Illustrator for every small adjustment.

## Core Workflow

1. Upload one or more SVG figures.
2. Arrange panels quickly with automatic alignment, configurable labels, reordering, deletion, and undo.
3. Restyle one panel or multiple panels: colors, text, fonts, line widths, and padding.
4. Edit individual text nodes or apply global text/font changes.
5. Export a combined master SVG and high-resolution PNG.
6. Save or import the project as JSON for later editing.

## Product Principles

- Preserve vector editability whenever possible, especially editable/searchable `<text>` in SVG exports.
- Do not rasterize text or convert text to paths by default.
- Make the common paper-figure workflow fast before adding broad SVG-editor features.
- The first version must balance panel assembly and SVG theming; neither half is optional.
- Keep visual changes explainable and reversible.
- Treat SVG parsing, theming, layout, and export as separate testable domains.
- Prefer local-first operation; cloud sync and accounts are optional future work.

## MVP Scope

- Input: SVG only.
- Primary outputs: combined SVG, high-resolution PNG, and project JSON.
- PNG export defaults to 3x, with 1x/2x/3x/4x options.
- PDF export is a later milestone after SVG/PNG/project JSON are reliable.
- Default label format: `A.`, configurable to letters, numbers, and custom text.
- Layout behavior: start with automatic arrangement and alignment, then allow manual refinement.
- Theming behavior: support both single-panel and multi-panel theming.
- Text behavior: support global text/font controls and individual text-node editing.
- History behavior: support undo, panel deletion, and panel reordering.

## Non-Goals For MVP

- Full Illustrator/Inkscape replacement.
- Pixel-perfect editing of arbitrary SVG internals.
- Real-time collaboration.
- Server-side rendering, storage, or authentication.
- Automatic biological/statistical interpretation of plots.
- PDF as a blocker for the first fused MVP.

## Success Criteria For MVP

- A user can upload at least three SVG files and see them as separate panels.
- A user can arrange panels with automatic alignment and configurable `A.`-style labels.
- A user can reorder and delete panels.
- A user can apply a shared palette/font/line-width theme across panels.
- A user can adjust one panel's theme independently.
- A user can adjust global text/font settings and edit an individual text node.
- A user can export one combined SVG that remains vector-editable and keeps text as text.
- A user can export a high-resolution PNG that is suitable for slides and draft manuscripts.
- A user can save and restore the work as project JSON.
- The project has fixtures and QA checks that prevent regressions in parsing, theming, layout, and export.
