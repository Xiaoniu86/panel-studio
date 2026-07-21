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

export function formatPanelLabel(index, format = "letter-dot") {
  const letter = labelForIndex(index);
  const number = String(index + 1);
  if (format === "hidden") return "";
  if (format === "letter") return letter;
  if (format === "number-dot") return `${number}.`;
  if (format === "number") return number;
  return `${letter}.`;
}

export function resolvePanelLabel(panel, index, labelSettings = {}) {
  if (labelSettings.format === "hidden") return "";
  if (panel?.labelHidden) return "";
  if (panel?.customLabel) return panel.customLabel;
  return formatPanelLabel(index, labelSettings.format);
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

function getColumnsForMode(cells, mode, requestedColumns) {
  if (mode === "row") return Math.max(1, cells.length);
  if (mode === "column") return 1;
  if (mode === "grid") return Math.max(1, requestedColumns || Math.ceil(Math.sqrt(cells.length)));

  const ratios = cells.map(cell => cell.metrics.width / cell.metrics.height);
  const hasVeryWide = ratios.some(ratio => ratio > 2);
  const hasTall = ratios.some(ratio => ratio < 0.7);
  if (hasVeryWide || hasTall) return 1;
  return Math.min(2, Math.max(1, cells.length));
}

function getLabelReserves(labelSettings, labelSpace) {
  if (labelSettings.format === "hidden") {
    return { top: 0, right: 0, bottom: 0, left: 0 };
  }

  const position = labelSettings.position || "top";
  const reserve = labelSpace + (labelSettings.distance ?? 10);
  return {
    top: position === "top" ? reserve : 0,
    right: position === "right" ? reserve : 0,
    bottom: position === "bottom" ? reserve : 0,
    left: position === "left" ? reserve : 0,
  };
}

function getLabelAttrs(labelSettings, plot, reserves) {
  const fontSize = labelSettings.fontSize ?? 20;
  const distance = labelSettings.distance ?? 10;
  const position = labelSettings.position || "top";
  const yMid = plot.y + Math.min(plot.height, fontSize + 6);

  if (position === "left") {
    return `x="${Math.max(0, reserves.left - distance - fontSize * 1.2)}" y="${yMid}"`;
  }
  if (position === "right") {
    return `x="${plot.x + plot.width + distance}" y="${yMid}"`;
  }
  if (position === "bottom") {
    return `x="${plot.x}" y="${plot.y + plot.height + distance + fontSize}"`;
  }
  return `x="${plot.x}" y="${fontSize}"`;
}

export function getPanelLayoutCells(panels, options = {}) {
  const visiblePanels = panels.filter(panel => panel?.previewSvg || panel?.svgText);
  if (!visiblePanels.length) {
    return { cells: [], totalWidth: 0, totalHeight: 0, columns: 0, rowCount: 0 };
  }

  const gap = options.gap ?? 32;
  const padding = options.padding ?? 48;
  const labelSettings = options.labelSettings || {};
  const labelFontSize = labelSettings.fontSize ?? 20;
  const labelSpace = labelSettings.format === "hidden" ? 0 : Math.max(labelFontSize + 4, options.labelSpace ?? 30);
  const cellWidth = Math.max(160, options.cellWidth ?? 420);
  const cellHeight = Math.max(120, options.cellHeight ?? 320);
  const rawCells = visiblePanels.map((panel, index) => {
    const svgText = panel.previewSvg || panel.svgText;
    return { panel, index, svgText, metrics: panel.fitMetrics || getSvgMetrics(svgText) };
  });
  const columns = getColumnsForMode(rawCells, options.layoutMode || "grid", options.columns);
  const reserves = getLabelReserves(labelSettings, labelSpace);
  const plotAreaWidth = Math.max(1, cellWidth - reserves.left - reserves.right);
  const plotAreaHeight = Math.max(1, cellHeight - reserves.top - reserves.bottom);

  const cells = rawCells.map(cell => {
    const scale = Math.min(plotAreaWidth / cell.metrics.width, plotAreaHeight / cell.metrics.height);
    return {
      ...cell,
      scale,
      width: Math.max(1, cell.metrics.width * scale),
      height: Math.max(1, cell.metrics.height * scale),
    };
  });

  const rowCount = Math.ceil(cells.length / columns);
  const totalWidth = padding * 2 + cellWidth * columns + gap * Math.max(0, columns - 1);
  const totalHeight = padding * 2 + cellHeight * rowCount + gap * Math.max(0, rowCount - 1);
  const positionedCells = cells.map((cell, index) => {
    const row = Math.floor(index / columns);
    const col = index % columns;
    const x = padding + (cellWidth + gap) * col;
    const y = padding + (cellHeight + gap) * row;
    const rowCells = cells.slice(row * columns, row * columns + columns);
    const maxPlotHeight = Math.max(...rowCells.map(item => item.height), cell.height);
    let alignedY = (plotAreaHeight - cell.height) / 2;
    if (options.alignMode === "top") alignedY = 0;
    if (options.alignMode === "bottom") alignedY = maxPlotHeight - cell.height;
    if (options.alignMode === "center") alignedY = (maxPlotHeight - cell.height) / 2;

    const plot = {
      x: reserves.left + (plotAreaWidth - cell.width) / 2,
      y: reserves.top + Math.max(0, alignedY),
      width: cell.width,
      height: cell.height,
    };

    return { ...cell, row, col, x, y, plot };
  });

  return {
    cells: positionedCells,
    totalWidth,
    totalHeight,
    columns,
    rowCount,
    cellWidth,
    cellHeight,
    plotAreaWidth,
    plotAreaHeight,
    reserves,
  };
}

export function composePanelSvg(panels, options = {}) {
  const layout = getPanelLayoutCells(panels, options);
  if (!layout.cells.length) return "";

  const labelSettings = options.labelSettings || {};
  const labelFontSize = labelSettings.fontSize ?? 20;
  let content = "";

  layout.cells.forEach((cell, index) => {
    const label = resolvePanelLabel(cell.panel, index, labelSettings);
    const labelText = label
      ? `<text ${getLabelAttrs(labelSettings, cell.plot, layout.reserves)} font-family="Arial, Helvetica, sans-serif" font-size="${labelFontSize}" font-weight="700" fill="${labelSettings.color || "#1f1f29"}">${escapeText(label)}</text>`
      : "";
    const selection = options.showSelection && options.selectedPanelId === cell.panel.id
      ? `<rect x="0.5" y="0.5" width="${layout.cellWidth - 1}" height="${layout.cellHeight - 1}" fill="none" stroke="${options.selectionColor || "#6C63FF"}" stroke-width="1.5" stroke-dasharray="6 5"/>`
      : "";

    content += `
  <g data-panel-id="${escapeText(cell.panel.id)}" data-panel-scale="${cell.scale}" transform="translate(${cell.x}, ${cell.y})">
    ${selection}
    ${labelText}
    <svg data-panel-content="true" data-panel-scale="${cell.scale}" x="${cell.plot.x}" y="${cell.plot.y}" width="${cell.plot.width}" height="${cell.plot.height}" viewBox="${cell.metrics.viewBox}" preserveAspectRatio="xMidYMid meet">
      ${innerSvg(cell.svgText)}
    </svg>
  </g>`;
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${layout.totalWidth}" height="${layout.totalHeight}" viewBox="0 0 ${layout.totalWidth} ${layout.totalHeight}">
  <rect width="100%" height="100%" fill="#ffffff"/>
${content}
</svg>`;
}
