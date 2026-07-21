# Baseline Verification

Date: 2026-07-21

## Environment

- Local repository: `/Users/frida/Documents/fridaniu-site/scientific-figure-studio`
- Remote repository: `git@github.com:Xiaoniu86/panel-studio.git`
- Node used for verification: `/Users/frida/.nvm/versions/node/v25.7.0/bin/node`
- npm used for verification: `/Users/frida/.nvm/versions/node/v25.7.0/bin/npm`
- Command prefix used in this Codex environment:
  - `PATH=/Users/frida/.nvm/versions/node/v25.7.0/bin:$PATH`

## Dependency Install

Command:

```bash
PATH=/Users/frida/.nvm/versions/node/v25.7.0/bin:$PATH npm install
```

Result:

- Completed successfully after running with local-machine permission because npm needed access to the user npm cache.
- `package-lock.json` was updated to match the current `package.json` package version (`0.2.1`).
- npm reported deprecated transitive dependencies and 26 dependency audit findings.
- npm also reported that `next@14.2.3` has a security warning. Treat dependency upgrade as a planned hardening task, not as part of this baseline unless it blocks development.

## Static Gates

Commands:

```bash
PATH=/Users/frida/.nvm/versions/node/v25.7.0/bin:$PATH npm run lint
PATH=/Users/frida/.nvm/versions/node/v25.7.0/bin:$PATH npm run build
```

Results:

- `npm run lint`: passed with no ESLint warnings or errors.
- `npm run build`: passed.
- Build warning: Google Fonts stylesheet could not be downloaded in the restricted network environment, so Next.js skipped font optimization.

Baseline fixes made:

- Added `.eslintrc.json` with `next/core-web-vitals`, so lint no longer launches an interactive setup prompt.
- Moved custom font links into `pages/_document.js`.
- Memoized text-node role grouping in `components/TextEditor.js`.
- Escaped JSX text in the no-text-node SVG guidance.

## Browser Smoke Test

URL:

```text
http://localhost:3000
```

Desktop viewport checked: 1280 x 720

- Home page loads.
- Built-in sample button loads the example chart.
- After loading the sample chart, the page contains 1 preview SVG and 15 SVG `<text>` nodes.
- No app console errors or warnings were observed during the desktop smoke test.
- No horizontal overflow was observed on desktop.

Narrow viewport checked: 390 x 844

- Home page loads without horizontal overflow before a chart is loaded.
- After loading the sample chart, the SVG DOM still exists and text nodes are still present.
- The preview SVG measured as `0 x 0` in the narrow layout, so the chart is effectively invisible. This is a confirmed responsive display bug.

## Baseline Interpretation

The current codebase is good enough to serve as the starting foundation for Panel Studio because installation, lint, build, and desktop sample loading now pass reproducibly.

The foundation is not yet product-ready. The next structural work should focus on replacing the single-SVG editor shell with a panel-workspace model, while separately tracking UI/branding, responsive layout, export robustness, SVG sanitization, and dependency hardening.
