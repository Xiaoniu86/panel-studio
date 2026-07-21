export function createPanelId() {
  return `panel_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function labelForIndex(index) {
  let value = index;
  let label = "";
  do {
    label = String.fromCharCode(65 + (value % 26)) + label;
    value = Math.floor(value / 26) - 1;
  } while (value >= 0);
  return label;
}

function attrValue(svgText, name) {
  return svgText.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']+)["']`, "i"))?.[1] || "";
}

function parseLength(value) {
  const parsed = parseFloat(String(value || "").replace(/,/g, ""));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function getSvgMetrics(svgText) {
  const viewBox = attrValue(svgText, "viewBox");
  const viewBoxParts = viewBox.trim().split(/[\s,]+/).map(Number);
  const width = parseLength(attrValue(svgText, "width"));
  const height = parseLength(attrValue(svgText, "height"));

  if (viewBoxParts.length === 4 && viewBoxParts.every(Number.isFinite)) {
    return {
      viewBox: viewBoxParts.join(" "),
      width: width || viewBoxParts[2] || 480,
      height: height || viewBoxParts[3] || 360,
    };
  }

  return {
    viewBox: `0 0 ${width || 480} ${height || 360}`,
    width: width || 480,
    height: height || 360,
  };
}

function innerSvg(svgText) {
  const open = svgText.match(/<svg\b[^>]*>/i);
  const closeIndex = svgText.toLowerCase().lastIndexOf("</svg>");
  if (!open || closeIndex < 0) return svgText;
  return svgText.slice(open.index + open[0].length, closeIndex);
}

function escapeText(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function composePanelSvg(panels, options = {}) {
  const visiblePanels = panels.filter(panel => panel?.previewSvg || panel?.svgText);
  if (!visiblePanels.length) return "";

  const columns = Math.max(1, options.columns || Math.ceil(Math.sqrt(visiblePanels.length)));
  const gap = options.gap ?? 32;
  const padding = options.padding ?? 48;
  const labelSpace = options.labelSpace ?? 26;
  const maxPanelWidth = options.maxPanelWidth ?? 520;

  const cells = visiblePanels.map((panel, index) => {
    const svgText = panel.previewSvg || panel.svgText;
    const metrics = getSvgMetrics(svgText);
    const scale = Math.min(1, maxPanelWidth / metrics.width);
    return {
      panel,
      index,
      svgText,
      metrics,
      width: metrics.width * scale,
      height: metrics.height * scale,
    };
  });

  const rowCount = Math.ceil(cells.length / columns);
  const columnWidths = Array.from({ length: columns }, (_, col) =>
    Math.max(...cells.filter((_, idx) => idx % columns === col).map(cell => cell.width), 0)
  );
  const rowHeights = Array.from({ length: rowCount }, (_, row) =>
    Math.max(...cells.slice(row * columns, row * columns + columns).map(cell => cell.height), 0)
  );

  const totalWidth = padding * 2 + columnWidths.reduce((sum, width) => sum + width, 0) + gap * (columns - 1);
  const totalHeight = padding * 2 + rowHeights.reduce((sum, height) => sum + height + labelSpace, 0) + gap * (rowCount - 1);

  let content = "";
  cells.forEach((cell, index) => {
    const row = Math.floor(index / columns);
    const col = index % columns;
    const x = padding + columnWidths.slice(0, col).reduce((sum, width) => sum + width, 0) + gap * col;
    const y = padding + rowHeights.slice(0, row).reduce((sum, height) => sum + height + labelSpace, 0) + gap * row;
    const label = cell.panel.label || labelForIndex(index);

    content += `
  <g data-panel-id="${escapeText(cell.panel.id)}" transform="translate(${x}, ${y})">
    <text x="0" y="0" font-family="Arial, Helvetica, sans-serif" font-size="18" font-weight="700" fill="#1f1f29">${escapeText(label)}</text>
    <svg x="0" y="${labelSpace}" width="${cell.width}" height="${cell.height}" viewBox="${cell.metrics.viewBox}">
      ${innerSvg(cell.svgText)}
    </svg>
  </g>`;
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="${totalHeight}" viewBox="0 0 ${totalWidth} ${totalHeight}">
  <rect width="100%" height="100%" fill="#ffffff"/>
${content}
</svg>`;
}

export function relabelPanels(panels) {
  return panels.map((panel, index) => ({ ...panel, label: panel.label || labelForIndex(index) }));
}
