# QA Checklist

Run this before calling an iteration complete.

## Static Checks

- `PATH=/Users/frida/.nvm/versions/node/v25.7.0/bin:$PATH npm run lint`
- `PATH=/Users/frida/.nvm/versions/node/v25.7.0/bin:$PATH npm run build`
- Review `git diff` for unrelated changes.

## Local Browser Smoke Test

- Start dev server: `PATH=/Users/frida/.nvm/versions/node/v25.7.0/bin:$PATH npm run dev`.
- Open `http://localhost:3000`.
- Confirm the home page loads.
- Click the built-in sample chart button.
- Confirm one preview SVG renders visibly.
- Confirm SVG text remains as `<text>` nodes.
- Confirm no app console errors are emitted.

## Fixture Checks

Use SVG files in `fixtures/svg/`.

- Upload `test-wide.svg`.
- Upload `test-square.svg`.
- Upload `test-tall.svg`.
- Confirm each file renders visibly.
- Confirm colors are detected.
- Confirm text nodes are detected when text exists.
- Confirm export buttons are disabled when no SVG is loaded and enabled after load.

## Single-Panel Checks

- Apply a palette preset.
- Change one detected color manually.
- Change global font.
- Change global font size.
- Confirm text remains SVG text after export whenever the source uses `<text>`.
- Add canvas padding.
- Export SVG.
- Export PNG at the default 3x.
- Confirm 1x/2x/3x/4x PNG options remain available once implemented.

## Multi-Panel Checks

These apply after the fused MVP exists.

- Upload at least three SVGs.
- Confirm each upload becomes a panel.
- Confirm panel selection changes inspector state.
- Delete one panel and confirm the canvas updates.
- Reorder panels and confirm labels update predictably.
- Apply shared theme across all panels.
- Apply a selected-panel theme override.
- Edit one text node in a selected panel.
- Auto-layout panels in a grid.
- Export combined master SVG.
- Export high-resolution PNG.
- Confirm high-resolution PNG defaults to 3x.
- Export project JSON and import it again.
- Reopen exported SVG in the browser and confirm panels remain visible.
- Inspect exported SVG and confirm text elements are not rasterized by default.

## Responsive Checks

- Desktop: 1280 x 720.
- Laptop: 1024 x 768.
- Narrow: 768 x 900.
- Mobile narrow: 390 x 844.
- Confirm controls remain reachable.
- Confirm preview does not cover inspector controls.
- Confirm the preview SVG has non-zero rendered width and height after loading a chart.

## Accessibility And Usability

- Buttons have clear labels or titles.
- Keyboard shortcuts do not conflict with text input unexpectedly.
- Error states explain what failed and what the user can try next.
- English UI is the default.
- Chinese UI toggle is available once localization is implemented.
