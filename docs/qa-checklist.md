# QA Checklist

Run this before calling an iteration complete.

## Static Checks

- `npm run lint`
- `npm run build`
- Review `git diff` for unrelated changes.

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
- Add canvas padding.
- Export SVG.
- Export PNG at 2x.

## Multi-Panel Checks

These apply after the fused MVP exists.

- Upload at least three SVGs.
- Confirm each upload becomes a panel.
- Confirm panel selection changes inspector state.
- Apply shared theme across all panels.
- Auto-layout panels in a grid.
- Export combined master SVG.
- Reopen exported SVG in the browser and confirm panels remain visible.

## Responsive Checks

- Desktop: 1280 x 720.
- Laptop: 1024 x 768.
- Narrow: 768 x 900.
- Confirm controls remain reachable.
- Confirm preview does not cover inspector controls.

## Accessibility And Usability

- Buttons have clear labels or titles.
- Keyboard shortcuts do not conflict with text input unexpectedly.
- Error states explain what failed and what the user can try next.
