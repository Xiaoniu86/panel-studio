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
