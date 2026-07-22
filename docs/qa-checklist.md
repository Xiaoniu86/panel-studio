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
- Confirm Export shows a clean-output indicator and final SVG does not contain selection rectangles, resize handles, or snap guide overlays.
- Confirm Export reports final SVG size and a nonzero SVG text-node count for figures with text.
- Export Project JSON and confirm the downloaded file contains `schemaVersion: 1` and embedded panel SVG text.
- Export Project JSON after applying a preset and confirm it contains `currentPalettePreset` plus panel `lastPalettePreset` metadata.
- Import Project JSON and confirm it replaces the current project while restoring the active panel, labels, layout, colors, and text edits.

## Multi-Panel Checks

These apply after the fused MVP exists.

- Upload at least three SVGs.
- Upload multiple SVGs in one selection or drag-and-drop action.
- Confirm each upload becomes a panel.
- Confirm the app uses the fused three-column layout: assembly left, canvas center, inspector right.
- Confirm the center canvas is the export composition, not a separate preview-only mode.
- Confirm panel selection changes inspector state.
- Click blank canvas space and confirm the inspector returns to global scope.
- Delete one panel and confirm the canvas updates.
- Reorder panels and confirm labels update predictably.
- Hide one panel label and confirm other labels keep their current order.
- Change label format between `A.`, `A`, `1.`, `1`, and hidden.
- Change label position between above, left, right, and below.
- Change label distance and confirm labels do not collide with panels.
- Click Reset layout and confirm layout settings, manual frames, hidden labels, and custom labels return to defaults without deleting panels.
- Change layout mode between auto wrap, grid, force row, and force column.
- Change row alignment between top, center, and bottom.
- Toggle preview grid on and off.
- Confirm all panels stay readable when three or more panels are composed.
- Apply shared theme across all panels.
- Apply a selected-panel theme override.
- Confirm palette presets are grouped into Colorblind-safe, Sequential, Journal, and General.
- Confirm each palette preset shows a visible swatch preview, type tag, and short usage note.
- Apply at least one colorblind-safe palette and one single-hue sequential palette.
- Confirm applying a palette shows a short status message and the preset section displays the current preset.
- Confirm applying a palette to all panels maps each panel's first data series to the same first theme color.
- In Global scope, manually remap one color and confirm matching original colors update across panels.
- In Selected panel scope, manually remap one color and confirm only the active panel updates.
- Click Reset theme in Selected panel scope and confirm only the active panel's colors/text/theme edits return to original.
- Click Reset theme in Global scope and confirm all panels' colors/text/theme edits return to original.
- Confirm neutral text, axes, and grid colors are not unexpectedly remapped by palette presets.
- Edit one text node in a selected panel.
- Click a text node and confirm the selection frame tightly surrounds the rendered text.
- Apply visual text normalization and confirm all selected source text nodes receive scale-aware font-size edits.
- Inspect composed SVG panel groups and confirm `data-panel-scale` is present.
- Auto-layout panels in a grid.
- Freeze the current auto layout to Manual mode.
- Drag a selected panel in Manual mode and confirm its SVG transform and X/Y controls update.
- Drag the selected panel's bottom-right resize handle and confirm W/H controls update.
- Confirm drag-resizing preserves the selected panel frame aspect ratio.
- Toggle Lock ratio off and confirm drag-resizing can change W/H independently.
- Click Reset frame in Manual mode and confirm only the selected panel frame returns to automatic placement.
- Change selected-panel W/H numeric controls and confirm the panel frame resizes in the canvas.
- Toggle Snap and confirm dragged panels snap to the grid only when enabled.
- With Snap enabled, drag one panel near another panel's frame edge/center and confirm it magnetically aligns.
- Confirm visible snap guide lines appear during magnetic alignment and disappear after mouse release.
- Use Arrow keys to nudge the selected Manual panel by 1 px, then Shift+Arrow to nudge by the larger step.
- Resize a panel and confirm its label position remains fixed relative to the selected frame.
- Confirm Manual mode export uses the same panel positions visible in the canvas.
- Export combined master SVG.
- Export high-resolution PNG.
- Confirm high-resolution PNG defaults to 3x.
- Export project JSON and import it again.
- Confirm Project JSON import restores manual panel frames and custom/hidden labels.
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
